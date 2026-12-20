## From an API call to work on the GPU

When an application calls `vkQueueSubmit()` or launches a compute kernel, the work passes through
several layers before any shader core runs. Each layer has a firmware-relevant interface:

```text
application ── Vulkan / OpenGL / CUDA / OpenCL call
     │
user-mode driver (UMD)      builds command buffers: GPU-specific packets in GPU-visible memory
     │  ioctl (Linux DRM)   or direct user-mode submission on newer designs
kernel-mode driver (KMD)    checks buffers, makes memory resident, resolves dependencies
     │  ring buffer + doorbell, or a queue handed to the firmware scheduler
scheduler firmware          chooses which context runs on which engine, handles preemption
     │
command processor (CP)      fetches and decodes packets, sets up state, launches work
     │
shader cores, copy engines, media engines
     │
fence write + interrupt  ──▶ KMD signals the fence ──▶ waiting threads and other queues continue
```

- The **UMD** does the expensive translation work in the application's process: it compiles shaders,
  encodes state and draw/dispatch commands into packets in the GPU's own format (AMD's PM4 packets are
  one documented example), and records which memory buffers the work uses.
- The **KMD** owns what must be shared or protected: GPU address spaces, residency of memory, the rings,
  interrupt handling, reset and recovery. On Linux this is a DRM driver, built on common pieces:
  `dma_fence` for completion, `drm_sched` (the GPU scheduler helper) for job queues and timeouts, and
  `drm_syncobj` and `sync_file` for passing fences between processes and APIs.
- **Firmware** increasingly does the scheduling itself. Intel's GuC, AMD's MES (Micro Engine
  Scheduler), Arm Mali's CSF (Command Stream Frontend) firmware and NVIDIA's GSP all move submission or
  scheduling decisions from the host CPU into a microcontroller on the GPU.

## Ring buffers

The classic submission channel is a **ring buffer**: a circular buffer in memory that both the CPU and
the command processor can access, with two indices:

- the **write pointer** (WPTR), advanced by the driver after it writes packets;
- the **read pointer** (RPTR), advanced by the command processor as it consumes them, and written back
  to memory so the driver can see how far it has got.

Rings are kept small. Most of the work lives in larger **indirect buffers** (IBs) built by the UMD; the
ring holds short packets that say "execute the IB at this GPU address, this long", plus fence and
synchronisation packets. The producer side looks like this (compiled and tested on the host with
wrap-around and full-ring cases):

```c
#define RING_DWORDS	1024u			/* power of two */
#define RING_MASK	(RING_DWORDS - 1)

struct ring {
	uint32_t *buf;				/* GPU-visible memory */
	uint32_t wptr;				/* next dword the CPU writes (CPU-owned) */
	volatile uint32_t *rptr;		/* written back by the command processor */
	volatile uint32_t *doorbell;		/* MMIO register */
};

/* Free space in dwords. One slot stays empty so that full and empty differ. */
static uint32_t ring_space(const struct ring *r)
{
	return (*r->rptr - r->wptr - 1) & RING_MASK;
}

static bool ring_emit(struct ring *r, const uint32_t *pkt, uint32_t ndw)
{
	uint32_t i;

	if (ring_space(r) < ndw)
		return false;			/* caller waits for the GPU to catch up */
	for (i = 0; i < ndw; i++)
		r->buf[(r->wptr + i) & RING_MASK] = pkt[i];
	r->wptr = (r->wptr + ndw) & RING_MASK;
	return true;
}

static void ring_commit(struct ring *r)
{
	/* Packets must be visible in memory before the GPU learns the new write pointer.
	 * In a kernel driver this is wmb() before writel() (writel already includes it). */
	atomic_thread_fence(memory_order_release);
	*r->doorbell = r->wptr;
}
```

Points that matter in real drivers:

- **Full versus empty.** If WPTR == RPTR means empty, the ring can never be filled completely, or full
  would look the same. One slot always stays unused.
- **Packets never straddle the end** on some hardware, so drivers pad the end of the ring with no-op
  packets and restart at 0. Others wrap within a packet, as above.
- **Ordering.** The command processor may fetch as soon as it sees the new WPTR, so every packet write
  must be visible first. That is the barrier before the doorbell write.
- **RPTR is stale by design.** The driver reads a value the GPU wrote some time ago, so free space is
  under-estimated, never over-estimated: safe.

## Doorbells

A **doorbell** is the register write that tells the hardware "this queue has new work up to here". On
older designs it is a WPTR register per ring in the GPU's MMIO space. Newer GPUs provide a doorbell
**page** (often in a PCIe BAR) with a slot per queue, so thousands of queues can each have one.

Doorbell pages can be mapped into a process, which enables **user-mode submission**: the UMD writes
packets into its own ring and rings its own doorbell with no system call at all. The kernel's job shrinks
to creating the queue, mapping memory and handling faults and fences; the firmware scheduler notices the
doorbell and decides when that queue gets hardware time. This removes microseconds of ioctl overhead
per submission, which matters for workloads that submit many small jobs, at the price of moving
scheduling and isolation guarantees into firmware.

## Fences: knowing when work is done

The GPU reports completion by writing a value to memory. At the end of a job the driver emits a packet
meaning "when everything before this has finished, write sequence number N to address A, then raise an
interrupt". The CPU compares the latest value at A with the number it is waiting for. Sequence numbers
wrap around, so the comparison must be wrap-safe:

```c
/* Has fence value 'seq' been reached, given the last value the GPU wrote? Wrap-safe. */
static bool fence_signaled(uint32_t gpu_seq, uint32_t seq)
{
	return (int32_t)(gpu_seq - seq) >= 0;
}
```

Subtracting and interpreting the result as signed is correct as long as fewer than 2^31 jobs are
outstanding, which is always true in practice. `gpu_seq >= seq` would be wrong after the wrap.

On top of this mechanism, the kernel exposes **fence objects**:

- A Linux `dma_fence` represents "this job completes". Other jobs, other drivers (display, video,
  camera) and user space can wait on it. Display uses it to flip to a new frame only once rendering
  has finished.
- **Implicit sync** attaches fences to buffers, so a consumer automatically waits for the last writer.
  **Explicit sync** passes fences around as objects (`sync_file` file descriptors, `drm_syncobj`
  handles), as Vulkan requires. Timeline semaphores carry a 64-bit counter instead of a single
  signalled bit.
- Firmware schedulers can resolve dependencies themselves: a queue waits on a memory location reaching
  a value before the next job starts, without a round trip to the host.

## Contexts and scheduling

A **context** is the GPU state of one client: its address space, its queues, and the engine state saved
when it is not running. Many contexts compete for a few hardware engines (graphics, compute, copy,
video). Scheduling, whether done by the KMD or by firmware, decides:

- **Which queues are mapped to hardware.** An engine supports a fixed number of hardware queue slots.
  When there are more active queues than slots (**oversubscription**), the scheduler rotates them
  through the slots.
- **Priority.** A compositor drawing the user interface, or a real-time video call, must not wait
  behind a long background job. Typical designs have a few priority bands and round-robin within each.
- **Time slicing.** Within a band, each context runs for a time slice, then yields to the next ready
  context, so a long compute job cannot starve the desktop.

## Preemption

Time slicing and priorities need **preemption**: stopping a running context before it finishes. The
cost depends on how fine-grained it is:

| Granularity | Where the GPU can stop | Latency | Cost |
|---|---|---|---|
| Command buffer or draw boundary | Between draws or dispatches | Can be long: one huge draw or kernel runs to completion | Little state to save |
| Primitive or pixel-tile level (graphics) | Inside a draw, at tile or primitive boundaries | Shorter | Fixed-function pipeline state saved |
| Instruction level (compute) | Any instruction: wave state saved to memory | Shortest | Registers and shared memory of every resident wave saved, which can be many megabytes |

The scheduler firmware runs the protocol: request preemption, wait for the engine to reach a
preemptible point and save the context to its **context save area** in memory, confirm, then restore
and start the next context. It must also handle the context that does not respond in time.

## Hangs, timeouts and recovery

Every submitted job carries a deadline. `drm_sched` and firmware schedulers run a **watchdog**: if a job
does not signal its fence in time (seconds, typically), the system escalates:

1. Try to preempt the context. A context that cannot be preempted is hung.
2. **Reset** the smallest unit that clears the hang: the context, the engine, or the whole GPU.
3. Mark the **guilty** context: its fences complete with an error, and repeated offenders are banned.
   Innocent contexts that were caught by an engine reset are resubmitted.
4. Record the reason (engine, context, last packet address) for debugging; the KMD and firmware usually
   provide a way to capture a GPU state dump.

Getting recovery right is a large part of GPU firmware work: without it, one faulty shader takes down
every application, or the display.

## Common failures

- **GPU sees stale packets**: missing barrier before the doorbell, or the ring mapped with the wrong
  caching attributes.
- **Hang after wrap-around**: free-space calculation off by one, or packets straddling the ring end on
  hardware that forbids it.
- **Fence never signals after 2^32 jobs**: a plain `>=` comparison instead of a wrap-safe one.
- **UI stutters under compute load**: no preemption, or compute in the same priority band as the
  compositor.
- **One hang resets everything**: recovery that resets the whole GPU and cannot tell the guilty context
  from the innocent ones.
