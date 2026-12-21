## The idea

The CPU and the GPU are two asynchronous machines sharing memory across PCIe (or an on-chip fabric).
Every GPU stack, whether a Linux DRM driver, a Windows WDDM driver or a vendor's GPU firmware, is built
from the same three mechanisms:

1. **Submission:** the CPU writes commands into a **ring buffer** in memory, advances a write pointer,
   and rings a **doorbell** (an MMIO write) so the GPU's front end fetches them.
2. **Completion:** at the end of a job the GPU writes a **sequence number** to a fence location in
   memory and raises an interrupt. The driver compares that number with what it emitted and signals
   everything up to it.
3. **Recovery:** if a sequence number stops advancing, a timeout fires. The driver identifies the guilty
   job, resets as little of the GPU as possible, and tells the affected applications.

Getting the memory ordering wrong in (1) or (2) produces the worst class of bug: rare, timing-dependent
hangs and corruptions that disappear under a debugger.

## Why it matters

NVIDIA, AMD, Intel and Qualcomm GPU kernel-driver and firmware postings ask for exactly this: command
submission, synchronisation primitives, interrupt handling, and robustness/reset. It is also the
pattern of any accelerator: NPU, DSP, crypto engine or network card. A senior candidate can explain why a
barrier sits before the doorbell, what a fence is in Linux, and what happens, step by step, when a
shader loops forever.

## PCIe ordering in one table

PCIe has **posted** requests (memory writes and messages, including MSI interrupts: fire and forget) and
**non-posted** requests (reads: the requester waits for a completion). The base ordering rules, without
the Relaxed Ordering attribute:

| Can a later … pass an earlier … ? | Posted write | Read request | Read completion |
|---|---|---|---|
| **Posted write** | **No** | Yes (must be allowed, to avoid deadlock) | Yes |
| **Read request** | **No** | – | – |
| **Read completion** | **No** | – | – |

Three consequences used every day:

- **Device → CPU:** a device DMA-writes its results, then writes a status word or sends an MSI. Both
  are posted writes in the same direction, so when the interrupt arrives the data is already visible.
  That is the PCIe *producer–consumer* guarantee, and the reason Relaxed Ordering must be enabled with
  care.
- **Read-back flushes writes:** an MMIO read cannot overtake earlier posted writes, so reading any
  register of the device guarantees that earlier writes have reached it. Drivers do this before a
  delay after a reset write, for example. Reads cost a full round trip, often around a microsecond, so
  hot paths avoid them.
- **CPU → device:** PCIe keeps posted writes in order, but only once they leave the CPU. The CPU's own
  store buffers and **write-combining** buffers can reorder or merge writes before then. That is the
  CPU's problem, which brings us to doorbells.

## Submission: why there is a barrier before the doorbell

Command buffers and rings typically live in system memory, or in VRAM mapped through a write-combining
BAR. Write-combining mappings let the CPU merge stores into full-line bursts, which is fast, but they
are weakly ordered. The doorbell is an uncached MMIO register. If the doorbell write overtakes the
command writes, the GPU fetches stale commands. amdgpu's commit function in Linux v6.17:

```c
void amdgpu_ring_commit(struct amdgpu_ring *ring)
{
	uint32_t count;
...
	/* We pad to match fetch size */
	count = ring->funcs->align_mask + 1 -
		(ring->wptr & ring->funcs->align_mask);
	count &= ring->funcs->align_mask;

	if (count != 0)
		ring->funcs->insert_nop(ring, count);

	mb();
	amdgpu_ring_set_wptr(ring);
...
}
```

The `mb()` orders every command write before the write-pointer update and doorbell inside
`amdgpu_ring_set_wptr()`. On x86 that is an `mfence`. On arm64 it is `dsb sy`, which also covers the
case where the write pointer goes out through a different path from the commands (see [Cache Coherence, MESI and Memory Barriers](/lessons/coherence-and-barriers)). The padding to the fetch size is a reminder that the front end reads the
ring in fixed-size chunks.

## Completion: sequence numbers and fences

The GPU writes the sequence number of each finished job to memory. The interrupt handler reads it and
signals every job up to that number. A model of the logic, with the wraparound handling made explicit
and tested on the host:

```c
// Wrap-safe "a is later than b" for 32-bit sequence numbers (same idea as __dma_fence_is_later).
static inline int seq_after(uint32_t a, uint32_t b) { return (int32_t)(a - b) > 0; }

#define NUM_FENCES 8                       /* power of two: slots indexed by seq & mask */
struct fence_drv {
    uint32_t last_seq;                     /* last seqno the driver processed */
    uint32_t sync_seq;                     /* last seqno emitted to the ring */
    int signalled[NUM_FENCES];             /* stands in for dma_fence pointers */
};

// Called from the interrupt: hw_seq is the value the GPU wrote to fence memory.
// Signal every fence from last_seq+1 up to hw_seq, in order, like amdgpu_fence_process().
int process(struct fence_drv *d, uint32_t hw_seq) {
    int n = 0;
    while (seq_after(hw_seq, d->last_seq)) {
        d->last_seq++;
        d->signalled[d->last_seq & (NUM_FENCES - 1)]++;
        n++;
    }
    return n;
}
```

The tests emit sequence numbers `FFFFFFFE, FFFFFFFF, 0, 1, 2` and check three things. Processing
`FFFFFFFF` signals two jobs. A repeated (spurious) interrupt signals nothing. Processing `2` signals the
remaining three across the wrap, which a plain `>` comparison gets wrong. Two properties make this
robust: one interrupt can complete several jobs (interrupts coalesce), and duplicate interrupts are
harmless. The kernel's version is `amdgpu_fence_process()`. It claims the range atomically, so that
concurrent callers (the IRQ handler and a fallback timer) never signal a fence twice:

```c
	do {
		last_seq = atomic_read(&ring->fence_drv.last_seq);
		seq = amdgpu_fence_read(ring);

	} while (atomic_cmpxchg(&drv->last_seq, last_seq, seq) != last_seq);
...
	do {
		struct dma_fence *fence, **ptr;
		struct amdgpu_fence *am_fence;

		++last_seq;
		last_seq &= drv->num_fences_mask;
		ptr = &drv->fences[last_seq];

		/* There is always exactly one thread signaling this fence slot */
		fence = rcu_dereference_protected(*ptr, 1);
		RCU_INIT_POINTER(*ptr, NULL);
...
		dma_fence_signal(fence);
		dma_fence_put(fence);
```

### dma_fence: the kernel's cross-driver completion object

A `struct dma_fence` represents "this piece of GPU (or any DMA) work will finish". It belongs to a
**context** (a timeline, typically one per ring) and has a sequence number. Anyone can wait on it, attach
a callback, or pass it to another driver: a display driver waits on the render fence before scanning out
a buffer. A minimal lifecycle, compile-checked as a module against the v6.17 headers with `W=1`:

```c
static const struct dma_fence_ops toy_fence_ops = {
	.get_driver_name = toy_driver_name,
	.get_timeline_name = toy_timeline_name,
};

/* Submit: create the fence that will signal when the "hardware" finishes the job. */
static struct dma_fence *toy_submit(struct toy_engine *e)
{
	struct dma_fence *f = kzalloc(sizeof(*f), GFP_KERNEL);

	if (!f)
		return NULL;
	dma_fence_init(f, &toy_fence_ops, &e->lock, e->context, ++e->next_seqno);
	e->pending = dma_fence_get(f);           /* reference held by the "ring" */
	schedule_delayed_work(&e->complete, msecs_to_jiffies(10));
	return f;                                /* reference returned to the caller */
}

/* Completion path: in a real driver, the IRQ handler reads the seqno the GPU wrote. */
static void toy_complete(struct work_struct *w)
{
	struct toy_engine *e = container_of(w, struct toy_engine, complete.work);
	struct dma_fence *f = e->pending;

	e->pending = NULL;
	dma_fence_signal(f);                     /* wakes waiters, runs callbacks */
	dma_fence_put(f);
}
```

The waiter uses `dma_fence_wait_timeout(f, true, msecs_to_jiffies(100))`, which returns 0 on timeout.
The rules that matter in review:

- **A fence must signal in bounded time.** Memory reclaim, the shrinker and other drivers may wait on
  it. So the signalling path must not allocate memory with `GFP_KERNEL` or take locks that reclaim can
  hold. The kernel's lockdep annotations `dma_fence_begin_signalling()` and
  `dma_fence_end_signalling()` check this. A GPU that hangs therefore *must* be reset, so that its fences
  signal (with an error).
- **Errors travel with the fence:** `dma_fence_set_error()` before signalling, so waiters see why.
- **Implicit vs explicit sync:** fences attached to a buffer's `dma_resv` give implicit sync, the
  classic X11/GL model. `sync_file` file descriptors and `drm_syncobj` handles pass fences explicitly
  between processes and APIs (Android, Vulkan). Vulkan **timeline semaphores** (core in Vulkan 1.2)
  map to `drm_syncobj` timelines: a 64-bit counter where "wait for value ≥ N" replaces one binary
  semaphore per frame.

## Detecting hangs: the scheduler timeout

The DRM GPU scheduler (`drivers/gpu/drm/scheduler/`) starts a timer for the oldest job on each ring.
amdgpu sets the timeout with its `lockup_timeout` module parameter, whose v6.17 default is 10,000 ms for
all jobs. When the timer expires, `drm_sched_job_timedout()` takes the oldest pending job and calls the
driver:

```c
static void drm_sched_job_timedout(struct work_struct *work)
{
	struct drm_gpu_scheduler *sched;
	struct drm_sched_job *job;
	enum drm_gpu_sched_stat status = DRM_GPU_SCHED_STAT_RESET;

	sched = container_of(work, struct drm_gpu_scheduler, work_tdr.work);

	/* Protects against concurrent deletion in drm_sched_get_finished_job */
	spin_lock(&sched->job_list_lock);
	job = list_first_entry_or_null(&sched->pending_list,
				       struct drm_sched_job, list);

	if (job) {
...
		list_del_init(&job->list);
		spin_unlock(&sched->job_list_lock);

		status = job->sched->ops->timedout_job(job);
...
		if (status == DRM_GPU_SCHED_STAT_NO_HANG)
			drm_sched_job_reinsert_on_false_timeout(sched, job);
	} else {
		spin_unlock(&sched->job_list_lock);
	}

	if (status != DRM_GPU_SCHED_STAT_ENODEV)
		drm_sched_start_timeout_unlocked(sched);
}
```

The driver returns `RESET` (hung and reset), `NO_HANG` (a long job that was actually progressing; it is
put back) or `ENODEV` (the device has gone, for example hot-unplugged or fallen off the bus). The
header's documentation distinguishes **firmware schedulers**, where each ring has one entity and the
firmware resets just that ring, from **hardware schedulers**, where several applications share a ring
and innocent jobs must be resubmitted after the reset.

## Recovering: escalate from the smallest reset

`amdgpu_job_timedout()` (v6.17) shows the escalation every GPU driver follows in some form:

```c
	if (!amdgpu_sriov_vf(adev))
		amdgpu_job_core_dump(adev, job);

	if (amdgpu_gpu_recovery &&
	    amdgpu_ring_is_reset_type_supported(ring, AMDGPU_RESET_TYPE_SOFT_RESET) &&
	    amdgpu_ring_soft_recovery(ring, job->vmid, s_job->s_fence->parent)) {
		dev_err(adev->dev, "ring %s timeout, but soft recovered\n",
			s_job->sched->name);
		goto exit;
	}

	dev_err(adev->dev, "ring %s timeout, signaled seq=%u, emitted seq=%u\n",
		job->base.sched->name, atomic_read(&ring->fence_drv.last_seq),
		ring->fence_drv.sync_seq);
...
		r = amdgpu_ring_reset(ring, job->vmid, &job->hw_fence);
...
	dma_fence_set_error(&s_job->s_fence->finished, -ETIME);

	if (amdgpu_device_should_recover_gpu(ring->adev)) {
...
		r = amdgpu_device_gpu_recover(ring->adev, job, &reset_context);
```

1. **Capture state first** (a core dump), before any reset destroys the evidence.
2. **Soft recovery:** kill the guilty job's waves (identified by its VMID) and let the ring continue.
3. **Per-queue (ring) reset:** reset one queue; other rings and applications are untouched.
4. **Mark the job failed** (`-ETIME` on its fence) so user space learns which context was guilty.
5. **Full GPU recovery:** stop all schedulers, reset the ASIC (an engine-level, mode-2 or mode-1 reset,
   up to a PCIe function-level reset), restore firmware and VRAM state, resubmit innocent work, restart.

User space sees the result as a lost context: `VK_ERROR_DEVICE_LOST` in Vulkan, or a "guilty" or
"innocent" reset status through GL robustness extensions. Well-written applications recreate the
device. Windows has the same structure under the name **TDR** (Timeout Detection and Recovery), with a
default timeout of 2 seconds.

## Error classes and containment

| Error | Detected by | Contained to |
|---|---|---|
| GPU page fault (bad address in a shader or copy) | GPU MMU, which reports the address, client and VMID/PASID | the faulting context, if the GPU supports per-context recovery |
| Shader hang or infinite loop | scheduler timeout | the job (soft recovery) or the queue |
| Correctable ECC (single-bit) | ECC logic in HBM and SRAM; counters | none needed; a rising rate predicts failure |
| Uncorrectable ECC | ECC logic | the processes using the page if it can be contained; otherwise the whole GPU must reset. A100 and later remap the bad DRAM row |
| PCIe link failure, "fallen off the bus" | MMIO reads return all ones, AER | the whole device; only `ENODEV`-style teardown remains |

NVIDIA's Linux driver reports these as numbered **Xid** events in the kernel log. Among the documented
ones: Xid 13 (graphics engine exception), 31 (GPU memory page fault), 43 (GPU stopped processing),
48 (double-bit ECC error), 79 (GPU has fallen off the bus), and 94/95 (contained and uncontained ECC
errors). On a fleet, the reaction depends on the class: a page fault points to an application bug, a
contained ECC error kills one job, and an uncontained ECC error or Xid 79 takes the node out for
service.

The firmware view: GPU firmware (the command-processor microcode, the scheduler firmware, the GSP on
recent NVIDIA GPUs) has its own watchdogs and must expose enough state for the driver's core dump.
Firmware itself must be restartable after reset without a cold boot.

## Debug this

*Scenario: after a driver change, a desktop under heavy load freezes for about 10 seconds every few
hours, then recovers. The log shows*
`amdgpu: ring gfx_0.0.0 timeout, signaled seq=88214, emitted seq=88215`
*followed by "Ring gfx_0.0.0 reset succeeded". The job is a trivial clear that normally takes
microseconds.*

Diagnosis: the GPU never wrote 88215, and a trivial job doesn't hang, so the command most likely never
ran. The ring reset re-ran or skipped it and everything recovered, so the hardware is fine. The 10-second
freeze matches the 10,000 ms default timeout. Check the submission path. The change had replaced
`mb()` before the write-pointer update with a compiler-only barrier. Occasionally, the doorbell reached
the GPU before the last command dwords landed in memory. The front end fetched up to the new write
pointer, read stale dwords (or NOPs), and went idle with the job never executed. Fix: restore the
hardware barrier. Prove it with a stress test that submits millions of tiny jobs and checks that
`signaled == emitted` always converges. Lesson: an off-by-one between signalled and emitted sequence
numbers that resolves with a reset points at submission, not at a shader bug.

## Interview answer

> **"Walk me through how a GPU job is submitted and completed, and what happens if it hangs."**
> "User space builds a command buffer; the kernel validates it and the scheduler queues it. To submit,
> the driver writes packets into the ring, issues a full barrier so those writes are visible, then
> updates the write pointer and rings the doorbell. The last packet tells the GPU to write the job's
> sequence number to a fence address and interrupt. PCIe keeps posted writes ordered, so when the
> interrupt arrives the results are visible. The IRQ handler reads the sequence number and signals
> every `dma_fence` up to it, with wrap-safe comparison, waking waiters and other drivers. If the oldest
> job doesn't complete within the timeout, the DRM scheduler calls the driver's `timedout_job`. The
> driver dumps state, then escalates: soft recovery killing just that VMID's waves, then a per-queue
> reset, then a full GPU reset with innocent jobs resubmitted. The guilty job's fence is signalled with
> an error, because fences must always signal, and the application sees a device-lost error."

## References

- Linux v6.17: `drivers/gpu/drm/amd/amdgpu/amdgpu_ring.c` (`amdgpu_ring_commit`),
  `amdgpu_fence.c` (`amdgpu_fence_process`), `amdgpu_job.c` (`amdgpu_job_timedout`),
  `amdgpu_drv.c` (`lockup_timeout`).
- Linux v6.17: `drivers/gpu/drm/scheduler/sched_main.c` and `include/drm/gpu_scheduler.h`
  (`drm_sched_backend_ops.timedout_job` documentation).
- Linux v6.17: `include/linux/dma-fence.h`, `drivers/dma-buf/dma-fence.c`; kernel documentation
  `Documentation/driver-api/dma-buf.rst` ("DMA Fences", "Indefinite DMA Fences").
- PCI-SIG, *PCI Express Base Specification*: "Transaction Ordering" (ordering rules table,
  producer–consumer model, Relaxed Ordering).
- Khronos, *Vulkan Specification*: "Semaphores" (timeline semaphores) and "Lost Device".
- NVIDIA, *XID Errors* documentation (Xid catalogue and recommended actions).
- Microsoft, "Timeout Detection and Recovery (TDR)", Windows driver documentation.
