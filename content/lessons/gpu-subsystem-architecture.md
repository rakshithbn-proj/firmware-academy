## The problem

Design the software architecture of a GPU subsystem. Decide what runs in **GPU firmware** (on the
GPU's embedded microcontrollers), what runs in the **kernel driver**, and what runs in the **user-space
runtime**, for work submission and scheduling, power management and error recovery. The GPU is a
discrete PCIe part used for compute and graphics. It must serve several processes at once, run
inference with latency targets alongside batch jobs, and keep working when one application hangs it.
This is a teaching design that draws on public Linux drivers (Intel's GuC submission, AMD's MES,
NVIDIA's GSP-based open kernel modules), not any vendor's product.

The components are covered elsewhere. This lesson is about the boundaries between them.

**Background:** the microcontrollers inside a GPU and the mailbox and queue interfaces to them are in [Embedded Microcontrollers in GPUs and SoCs](/lessons/gpu-microcontrollers). Rings, doorbells, fences and contexts are in [Command Submission and Scheduling](/lessons/gpu-command-submission). Hang detection and reset escalation are in [CPU–GPU Synchronisation, Error Handling and Recovery](/lessons/gpu-sync-and-recovery). The architecture method this lesson applies is in [System Architecture: From Requirements to a Defensible Design](/lessons/system-architecture-method).

## Why it matters

GPU firmware, driver and systems-architect interviews at NVIDIA, AMD, Intel, Qualcomm and Arm often
open with "where would you put the scheduler?" or "how do you version the interface between driver
and firmware?" These questions have no single right answer. A strong answer names the forces (latency,
isolation, debuggability, OS portability, security, upgradeability), makes a choice and defends it.

## Step 1: requirements and constraints

State them out loud before drawing boxes:

| Requirement | Consequence for the design |
|---|---|
| Submission latency of a few microseconds for small inference kernels | a syscall per job (5–20 µs) is too slow at high rates: allow user-mode submission to hardware queues |
| Many processes (and possibly VMs) share the GPU without seeing each other's memory | per-context GPU page tables and address-space IDs; fault attribution per context |
| Latency-critical work preempts batch work within about 1 ms | fine-grained preemption (mid-batch, ideally instruction level) and a scheduler close to the hardware |
| One hung or faulting application must not take down the others | per-context hang detection; reset at the smallest scope; ban repeat offenders |
| Power and thermal limits enforced in microseconds | the fast control loop in firmware, policy from the OS |
| The same GPU ships with Linux and Windows drivers, and firmware is updated in the field | a stable, versioned host–firmware interface; drivers and firmware released on different schedules |
| Untrusted user code runs on the GPU | firmware is signed and authenticated; nothing user space sends can reconfigure isolation |

## Step 2: partitioning

| Responsibility | Firmware (GPU microcontrollers) | Kernel driver | User-space runtime |
|---|---|---|---|
| Building command buffers, compiling shaders | | | ✔ (API, JIT/compiler, batching) |
| Memory allocation, GPU virtual address spaces | maintains TLBs on request | ✔ owns page tables, residency, eviction | requests buffers |
| Context creation and teardown | registers contexts with the scheduler | ✔ authorises, creates, maps doorbells | asks |
| Job submission | ✔ consumes queues on doorbell | sets up queues; validates jobs on the kernel-submission path | ✔ writes the ring, rings the doorbell |
| Scheduling: time slices, priorities, preemption | ✔ runs the policy at microsecond scale | ✔ sets priorities, quotas, per-process limits | |
| Completion and fences | ✔ writes sequence numbers, raises interrupts | ✔ signals `dma_fence`s, wakes waiters | waits |
| Hang detection | ✔ per-job and per-engine timeouts | ✔ watchdog over the firmware itself | |
| Reset and recovery | ✔ engine and context resets | ✔ decides escalation; full-chip reset (FLR); reloads firmware | rebuilds its contexts after a reset |
| Power and clocks | ✔ DVFS loop, power gating, thermal throttling | ✔ policy, limits, runtime PM, suspend and resume | hints |
| Security | ✔ verified firmware images; enforces isolation in hardware set-up | ✔ loads signed firmware; never trusts user pointers | none: untrusted |
| Telemetry and crash dumps | ✔ produces logs and dumps | ✔ collects, exposes (devcoredump, debugfs) | tools |

The two contested rows are scheduling and recovery.

**Scheduling in firmware.** The case for it: user-mode submission needs something on the GPU side to
notice doorbells and choose between hundreds of queues, and that must not wait for a host interrupt
round trip. Preemption decisions at 1 ms granularity, multiplexing many queues onto a few hardware
engines, and identical behaviour under Linux, Windows and a hypervisor all point the same way. This is
the direction of Intel's GuC submission, AMD's MES and NVIDIA's GSP.

**The case for the kernel:** the policy is easier to change, debug, trace and upstream, and it works
with any firmware. The usual compromise is **mechanism in firmware, policy in the kernel**. Firmware
implements priorities, time slices and preemption. The kernel decides who gets which priority and
quota, can query the firmware's state, and can always fall back to resetting it.

**Recovery is split by scope.** Firmware is best placed to reset one engine or kill one context: it
knows what is running and can act in microseconds. But firmware can hang too. So the kernel watches
the firmware with its own timeout, and it alone performs the full-device reset and the firmware reload.
The layer that recovers must never depend on the layer that failed.

## Step 3: the host–firmware interface, and how it evolves

The interface is a set of **shared-memory queues**: a command queue from host to firmware, a response
queue and an asynchronous event queue (fault reports, hang notifications, log records) back. Small
register mailboxes are kept only for boot and for emergencies when the queues are broken. The hard
part is evolution: the driver and the firmware ship on different schedules, and old firmware meets new
drivers in the field.

Rules that keep it working:

- **A version handshake at boot.** Firmware reports its ABI major and minor version and a feature
  bitmap. A different major version means incompatible: refuse, and load a matching image. Minor
  versions only add things, so both sides use the lower minor and the intersection of features.
- **Every message carries its size.** New fields are only appended. A receiver accepts any size from
  the oldest supported layout upwards, reads fields it does not know as zero and ignores bytes beyond
  its own layout. So zero must always mean "the old behaviour".
- **Validate everything.** Firmware treats the host as able to send anything (a buggy or compromised
  driver), and the driver treats firmware events the same way.

Compiled and tested on the host with ASan and UBSan. The tests cover an old 3.0 sender, a newer
sender, a firmware with a lower minor, a major mismatch and malformed sizes:

```c
#define FWIF_ABI_MAJOR 3          /* incompatible changes bump this */
#define FWIF_ABI_MINOR 2          /* additions that old peers can ignore */

enum { FWIF_SUBMIT = 1 };
#define FEAT_PREEMPT_MIDBATCH (1u << 0)
#define FEAT_DEADLINES        (1u << 1)
#define FEAT_CRASHDUMP_V2     (1u << 2)

struct fwif_hdr {
	uint16_t type;
	uint16_t size;            /* bytes in the whole message, header included */
	uint32_t seq;
};

struct fwif_submit {
	struct fwif_hdr hdr;
	uint32_t ctx_id;          /* since 3.0 */
	uint32_t ring_tail;       /* since 3.0 */
	uint32_t priority;        /* since 3.1 */
	uint32_t deadline_us;     /* since 3.2; 0 = none */
};
#define FWIF_SUBMIT_MIN_SIZE offsetof(struct fwif_submit, priority)   /* the 3.0 layout */

struct fwif_caps {               /* firmware fills this in its boot message */
	uint16_t abi_major, abi_minor;
	uint32_t features;
};

struct fwif_session {
	uint16_t minor;           /* the lower of the two peers' minors */
	uint32_t features;        /* features both sides support */
};

/* Host side, at firmware boot: agree on what both sides understand. */
int fwif_negotiate(const struct fwif_caps *fw, uint32_t host_features, struct fwif_session *s)
{
	if (fw->abi_major != FWIF_ABI_MAJOR)
		return -EPROTO;               /* refuse: load a matching firmware image */
	s->minor = fw->abi_minor < FWIF_ABI_MINOR ? fw->abi_minor : FWIF_ABI_MINOR;
	s->features = fw->features & host_features;
	return 0;
}

/* Firmware side: accept any layout from 3.0 up; fields the sender didn't know read as zero. */
int fwif_parse_submit(const void *buf, size_t len, struct fwif_submit *out)
{
	struct fwif_hdr h;

	if (len < sizeof(h))
		return -EINVAL;
	memcpy(&h, buf, sizeof(h));
	if (h.type != FWIF_SUBMIT || h.size > len || h.size < FWIF_SUBMIT_MIN_SIZE)
		return -EINVAL;               /* never trust a size the host wrote */
	memset(out, 0, sizeof(*out));
	memcpy(out, buf, h.size < sizeof(*out) ? h.size : sizeof(*out));
	return 0;
}
```

The parser copies the message out of shared memory **once** before validating it. Validating fields in
place and reading them again later is a time-of-check/time-of-use bug, because the host can change
shared memory in between.

Operationally, the driver package carries the firmware images it supports. A compatibility table
(driver release × firmware ABI) is tested in CI, and a firmware that fails the handshake is reported by
name and version instead of half-working.

## Step 4: scheduling and timing budgets

Close the budgets with numbers, as for any real-time design:

| Path | Budget | Where the time goes |
|---|---|---|
| User-mode submission | ~1–5 µs | ring write, memory barrier, doorbell MMIO write across PCIe, firmware notices the doorbell |
| Kernel submission (ioctl) | ~5–20 µs | syscall, validation, building job dependencies, then the same doorbell |
| Preemption of a batch job | ≤ 1 ms | firmware decision, engine saves context state (large for compute: registers and shared memory of every resident block), loads the new context |
| Completion signal | ~5–20 µs to a waiting thread | fence write by the GPU, MSI, interrupt handler, `dma_fence` signal, wake-up |
| Hang detection | 100s of ms (per job, in firmware) to seconds (kernel watchdog) | must exceed the longest legitimate job, or long jobs need heartbeat progress |

The preemption row decides the hardware requirement: if context save for a full compute workload takes
800 µs, a 1 ms target leaves almost no margin, so the latency class must get reserved engines or
partitions instead. Saying this out loud is what interviewers look for: it shows that budgets drive
partitioning.

## Step 5: isolation and recovery

- **Memory isolation**: each context has its own GPU page tables (an address space tagged with an
  ID). A context can only fault itself, and the fault report carries the context ID, so the kernel can
  kill the culprit instead of resetting everything.
- **Containment ladder**: kill the context → reset the engine → reset the firmware and reload it →
  full function-level reset. Each step is tried only when the previous one fails, or when the
  firmware itself is unresponsive. A context that hangs the GPU repeatedly is **banned** (its future
  submissions fail with an error), so one bad application cannot keep resetting the device for
  everyone.
- **Telling user space**: fences of lost work complete with an error, and the runtime learns that its
  context was reset, so it can rebuild state instead of rendering garbage. Innocent contexts whose
  queued work was lost are told too, so they can resubmit.
- **Evidence**: on any reset, firmware writes a crash dump (engine state, the last commands, its own
  log ring) to memory the kernel collects, for example through `devcoredump`. A reset with no dump is a
  bug you will see again.

## Step 6: verification

- **Interface**: fuzz the firmware's message parser with random sizes and contents on the host. Run the
  compatibility table (old firmware × new driver, new firmware × old driver) in CI.
- **Scheduling**: a firmware model or simulator run on the host with synthetic queue loads, checking
  priorities, starvation freedom and preemption latency against the budgets.
- **Recovery**: fault injection on real hardware. Inject a hang into each engine type, inject a page
  fault from one context, kill the firmware. Then check that only the guilty context is affected and
  that the device recovers within a stated time.
- **Pre-silicon**: run the same firmware on an emulator or FPGA model before tape-out, so the
  interface and scheduler are exercised before the first chip.

## Debug this

*After a driver update, a fleet of servers reports that latency-critical inference jobs occasionally
run behind batch jobs for tens of milliseconds. Firmware logs show both jobs submitted at the same
priority. The new driver sets the priority field; the GPUs run firmware ABI 3.0.*

Diagnosis: the priority field was added in ABI 3.1. The 3.0 firmware accepts the bigger message, which
is correct, ignores the bytes it does not know, and schedules everything at the default priority. The
driver set the field without checking the negotiated minor version. It should have noticed that the
session's minor was 0 and either reported priority scheduling as unavailable or required newer
firmware. Fix: gate every feature on `session.minor` or a feature bit, and add a compatibility test
with the oldest supported firmware. The interface rules worked as designed. The driver broke the
contract by assuming the newest firmware.

## Interview answer

> **"How would you split a GPU's software stack between firmware, kernel driver and runtime?"**
> "I start from the requirements: microsecond submission, isolation between processes, preemption for
> latency-critical work, containment of hangs, fast power control, and a driver and firmware that ship
> separately. User space builds command buffers and submits directly to hardware queues through mapped
> doorbells, because a syscall per job is too slow. The kernel owns everything to do with authority
> and memory: contexts, GPU page tables, residency, priorities and quotas, loading signed firmware, and
> the final say in recovery. Firmware owns the microsecond-scale mechanisms: watching doorbells,
> scheduling queues onto engines, preemption, the DVFS loop and engine-level resets. So it's mechanism
> in firmware, policy in the kernel. Recovery escalates from killing a context, to an engine reset, to
> a firmware reload, to a full function-level reset. The kernel watches the firmware so the recovering
> layer never depends on the one that failed. The interface between driver and firmware is
> shared-memory queues with a version handshake: a major version for incompatible changes, a minor
> version plus feature bits for additions, size-prefixed messages with append-only fields where zero
> means the old behaviour, and validation of a single copy on the firmware side. Then I'd check the
> budgets, especially whether context-save time allows the preemption target. If it doesn't, the
> latency class needs reserved engines."

## References

- Linux kernel `Documentation/gpu/drm-mm.rst` ("GPU Scheduler"), `Documentation/gpu/drm-uapi.rst` ("Device
  reset") and `Documentation/gpu/xe/xe_firmware.rst` (v6.17).
- Linux kernel `Documentation/gpu/i915.rst` (GuC-based submission) and `Documentation/gpu/amdgpu/amdgpu-glossary.rst`
  (MES, the MicroEngine Scheduler) (v6.17).
- NVIDIA, `open-gpu-kernel-modules` repository (GitHub): the kernel driver's GSP firmware interface.
- Khronos, *Vulkan Specification*, "Devices and Queues" (device loss, `VK_ERROR_DEVICE_LOST`).
