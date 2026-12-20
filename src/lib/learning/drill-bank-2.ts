// Drill bank, part 2: GPU, real-time scheduling, system design, safety reviews, debugging, behavioural.
// Every factual claim here is taught (with sources or verified code) in the lessons each drill links.
import type { Drill } from "./drills";

export const drillsPart2: Drill[] = [
  // ─── GPU ───────────────────────────────────────────────────────────────────
  {
    slug: "gpu-coalescing",
    title: "Why is this kernel slow? (memory coalescing)",
    category: "gpu",
    level: "intermediate",
    minutes: 10,
    prompt: `A CUDA kernel copies a matrix column: thread \`t\` of the grid reads \`in[t * stride]\` (float) and writes \`out[t]\`. With \`stride = 1\` it reaches near-peak bandwidth; with \`stride = 32\` it is roughly 8× slower. Explain using how global memory is accessed by a warp, and quantify the efficiency. How would you fix a transpose that needs this access pattern?`,
    rubric: [
      { id: "warp", label: "A warp's 32 loads are combined into as few 32-byte sectors (128-byte lines) as possible", critical: true },
      { id: "numbers", label: "stride 1: 32 × 4 B = 128 B = 4 sectors, 100 % used; stride 32: 32 sectors moved for 128 useful bytes = 12.5 %", critical: true },
      { id: "fix", label: "Transpose through shared memory: coalesced read of a tile, then coalesced write of the transposed tile" },
      { id: "banks", label: "Pads the shared tile (e.g. [32][33]) to avoid 32-way bank conflicts on the column access" },
      { id: "measure", label: "Verifies with a profiler metric (bytes requested vs transferred, sectors per request) rather than guessing" },
    ],
    modelAnswer: `A warp issues its 32 loads together. The memory system serves them in 32-byte **sectors** (within 128-byte cache lines), and the cost is the number of distinct sectors touched.

- **stride = 1:** 32 consecutive floats = 128 bytes = **4 sectors**. Every byte moved is used: ~100 % efficiency.
- **stride = 32:** each thread's float is 128 bytes from the next, so every thread touches a different sector: **32 sectors** (1024 bytes) moved for 128 useful bytes. That is **12.5 %** efficiency, an 8× waste of bandwidth, matching the slowdown.

**Fix for a transpose:** stage through shared memory. Each block reads a 32×32 tile with coalesced row reads, writes it into \`__shared__ float tile[32][33]\`, synchronises, then reads the tile by column and writes the output rows coalesced. The padding column (33) puts the elements of a tile column in different banks. Without it, the 32 threads reading a column hit the same bank: a 32-way conflict serialises the access.

**Verify** with Nsight Compute's memory metrics (sectors per request, global load efficiency). Look for the 4 vs 32 sectors-per-request difference rather than inferring it from time alone.`,
    pitfalls: [
      "Explaining in terms of CPU caches only, without the warp/sector model",
      "Fixing the read but making the write uncoalesced",
      "Forgetting the shared-memory bank conflict on the column read",
    ],
    followUps: [
      {
        id: "aos",
        question: "A kernel reads `struct {float x, y, z, w;} p[i]` but only uses x. What is the efficiency and the fix?",
        keyPoints: [
          "Each thread touches 16-byte strides: 4 useful bytes per 16 moved, 25 %",
          "Convert to structure-of-arrays (separate x[] array) for coalesced reads",
          "Or load the whole float4 if all fields are needed (vectorised 16-byte loads)",
        ],
      },
      {
        id: "l1",
        question: "Would the L1 cache rescue the strided case if the kernel later reads the neighbouring elements?",
        keyPoints: [
          "Possibly if the lines stay resident until reused, but L1 is small and shared by many warps",
          "Relying on cache hits is fragile; explicit shared-memory staging is predictable",
          "Profile hit rates to know",
        ],
      },
      {
        id: "roofline",
        question: "How do you know whether this kernel should be judged against memory bandwidth or compute peak?",
        keyPoints: [
          "Arithmetic intensity (FLOPs per byte) vs the machine's ridge point (peak FLOP/s ÷ bandwidth)",
          "A copy has ~0 FLOPs per byte, so it is memory bound: compare to achievable bandwidth",
          "Roofline chart places the kernel and shows headroom",
        ],
      },
    ],
    lessons: ["gpu-memory-hierarchy", "gpu-performance-analysis"],
  },
  {
    slug: "gpu-occupancy-calc",
    title: "Compute occupancy and find the limiter",
    category: "gpu",
    level: "advanced",
    minutes: 12,
    prompt: `An SM (compute capability 8.0) has 65,536 registers, up to 64 resident warps, up to 32 resident blocks, and up to 164 KB of shared memory (1 KB reserved per block). A kernel uses 256 threads per block, 64 registers per thread, and 48 KB of shared memory per block.

How many blocks fit per SM, what is the occupancy, which resource limits it, and what would you change? Is higher occupancy always better?`,
    rubric: [
      { id: "regs", label: "Registers: 64 × 256 = 16,384 per block → 4 blocks", critical: true },
      { id: "smem", label: "Shared memory: 48 + 1 = 49 KB per block → 3 blocks (164 / 49)", critical: true },
      { id: "result", label: "Warps: 8 per block → limit 8; minimum is 3 blocks = 24 warps = 37.5 % occupancy, shared-memory bound" },
      { id: "change", label: "Options: smaller tiles / less shared memory, or fewer registers (launch bounds), weighed against spills and data reuse" },
      { id: "notalways", label: "Higher occupancy is not always faster: ILP and data reuse can beat it; measure achieved occupancy and stall reasons" },
    ],
    modelAnswer: `| Resource | Per block | SM limit | Blocks |
|---|---|---|---|
| Registers | 64 × 256 = 16,384 | 65,536 | 4 |
| Shared memory | 48 KB + 1 KB reserved = 49 KB | 164 KB | 3 |
| Warps | 256 / 32 = 8 | 64 | 8 |
| Blocks | 1 | 32 | 32 |

The minimum is **3 blocks** = 24 warps out of 64 = **37.5 % theoretical occupancy**, limited by **shared memory**.

**Changes:** cutting shared memory to ≤ 40 KB per block (41 KB with the reservation; 4 × 41 = 164) would fit 4 blocks; then registers also limit to 4, giving 50 %. Going further needs fewer registers (e.g. \`__launch_bounds__\` or \`-maxrregcount\`), which risks spills to local memory.

**Higher occupancy is not automatically better.** Occupancy exists to hide latency. A kernel with plenty of instruction-level parallelism and data reuse in registers or shared memory can run at its best at low occupancy; Volkov's "Better performance at lower occupancy" makes this case. Check achieved occupancy and the warp stall reasons in Nsight Compute before trading reuse for occupancy.`,
    pitfalls: [
      "Forgetting the per-block shared memory reservation",
      "Stopping at the register limit (4 blocks) and missing that shared memory is tighter",
      "Treating occupancy as the goal rather than a means",
    ],
    followUps: [
      {
        id: "granularity",
        question: "Why might a kernel using 33 registers per thread lose occupancy compared with 32?",
        keyPoints: [
          "Registers are allocated per warp in units (256 registers on recent architectures), so 33 rounds up the warp's allocation",
          "33 × 32 = 1056 rounds to 1280 registers per warp, reducing the warps that fit",
          "Check the occupancy calculator or ptxas -v output",
        ],
      },
      {
        id: "tail",
        question: "The grid has 100 blocks on a GPU with 108 SMs. What problem is this, unrelated to occupancy?",
        keyPoints: [
          "Too few blocks to fill the GPU: some SMs idle (under one wave)",
          "Need more parallelism: smaller blocks, more blocks, or batching work",
          "Similarly, partial last waves (tail effect) waste SMs",
        ],
      },
      {
        id: "spills",
        question: "How would you detect register spills and why do they hurt?",
        keyPoints: [
          "ptxas -v reports spill stores/loads; Nsight shows local memory traffic",
          "Local memory is off-chip (cached in L1/L2), much slower than registers",
          "Spills can cancel the gain from higher occupancy",
        ],
      },
    ],
    lessons: ["gpu-simt-and-occupancy", "gpu-architecture-overview"],
  },
  {
    slug: "gpu-hang-recovery",
    title: "Design GPU hang detection and recovery",
    category: "gpu",
    level: "senior",
    minutes: 20,
    prompt: `You own the kernel driver for a GPU with several hardware rings (graphics, compute, copy). A shader occasionally hangs the graphics ring. Design detection and recovery so that: innocent applications keep running if possible, the guilty context is identified, and the system never deadlocks waiting on a fence that will not signal.`,
    rubric: [
      { id: "detect", label: "Detection: per-job timeout from submission/start (e.g. drm_sched job timeout), using fence sequence numbers to see the last completed job", critical: true },
      { id: "escalate", label: "Escalation ladder: soft recovery/kill the wave or queue → per-engine/ring reset → full GPU reset", critical: true },
      { id: "guilty", label: "Identify the guilty job (the one running at timeout), mark its context guilty, ban repeat offenders; resubmit innocent jobs" },
      { id: "fences", label: "Signal (with error) every fence of jobs that will not complete, so waiters are released; never leave fences unsignalled" },
      { id: "state", label: "Handles state loss: VRAM contents, firmware reload, re-init rings, notify user space (context lost / robustness extension)" },
      { id: "falsepos", label: "Addresses false positives: long-running compute jobs, timeouts per ring, preemption to distinguish slow from hung" },
    ],
    modelAnswer: `**Detection.** Every job carries a fence with a sequence number; the GPU writes the completed sequence number to memory and raises an interrupt. The scheduler (in Linux, \`drm_sched\`) arms a timeout when a job starts on the ring. If it expires with the ring's completed sequence number still behind the job, the job is presumed hung. amdgpu, for example, defaults to a 10 s timeout for graphics (\`lockup_timeout\`).

**Escalation ladder:**
1. **Soft recovery:** ask the hardware or firmware to kill the offending waves or queue. Cheapest, and keeps everything else alive.
2. **Per-ring/engine reset:** stop the scheduler for that ring, reset only that engine, re-init its ring and firmware state.
3. **Full GPU reset:** when engine reset fails or the hang is in shared logic (memory controller, firmware). Saves what is possible, resets, reloads firmware, re-initialises all rings, and restores VRAM state if needed.

**Guilt.** The job executing at timeout is marked guilty, and its context's guilty counter increments. Further submissions from a repeatedly guilty context are rejected (banned). Jobs from innocent contexts that were queued behind it, or lost in a full reset, are resubmitted.

**Never deadlock.** After reset, every fence of every job that will not be re-run must be **signalled with an error** (e.g. \`-ECANCELED\` or \`-ETIME\` set on the dma_fence). Otherwise waiters across drivers (display, other devices through dma-buf) block forever.

**User space.** Report context loss through the robustness query (\`GL_KHR_robustness\`, \`VK_ERROR_DEVICE_LOST\`) so applications recreate their state. Log the event (in NVIDIA's world an Xid, in amdgpu a ring timeout message) with the ring, sequence numbers and process.

**False positives.** Legitimate long compute jobs need either a longer per-ring timeout or preemption: if the hardware can preempt and save the job, it is slow, not hung.`,
    pitfalls: [
      "Going straight to a full GPU reset for every timeout",
      "Leaving fences unsignalled after reset (system-wide deadlock)",
      "One global timeout that kills legitimate long compute jobs",
    ],
    followUps: [
      {
        id: "wrap",
        question: "Fence sequence numbers are 32-bit. How do you compare them safely across wrap-around?",
        keyPoints: [
          "Use signed difference: (int32_t)(a - b) > 0 means a is newer",
          "Valid while outstanding jobs span less than 2^31 numbers",
          "Never compare raw values with < across the wrap",
        ],
      },
      {
        id: "vram",
        question: "A full reset can lose VRAM contents. What does the driver do?",
        keyPoints: [
          "Detect whether VRAM was lost (some resets preserve it)",
          "Kernel-owned buffers (page tables, firmware, rings) are restored or re-created",
          "User contexts are told their state is lost; buffers may need re-upload",
        ],
      },
      {
        id: "test",
        question: "How do you test the recovery path before a customer finds it?",
        keyPoints: [
          "Fault injection: a debugfs hook or a deliberately infinite-loop shader to force a hang",
          "Run concurrent innocent workloads and verify they survive and fences complete",
          "Loop the test thousands of times; recovery paths decay without CI coverage",
        ],
      },
    ],
    lessons: ["gpu-sync-and-recovery", "gpu-command-submission", "gpu-microcontrollers"],
  },

  // ─── Real-time scheduling ──────────────────────────────────────────────────
  {
    slug: "rm-response-time",
    title: "Is this task set schedulable under rate-monotonic?",
    category: "rt-scheduling",
    level: "intermediate",
    minutes: 10,
    prompt: `Three independent periodic tasks, deadlines equal to periods, fixed priorities by rate-monotonic assignment:

| Task | C (ms) | T (ms) |
|---|---|---|
| τ1 | 1 | 4 |
| τ2 | 2 | 6 |
| τ3 | 3 | 12 |

Is it schedulable? Show the utilisation test and, if needed, exact response-time analysis.`,
    rubric: [
      { id: "util", label: "U = 1/4 + 2/6 + 3/12 ≈ 0.833 > Liu & Layland bound 3(2^(1/3) − 1) ≈ 0.780, so the test is inconclusive", critical: true },
      { id: "rta", label: "Response-time iteration R = C + Σ ⌈R/Tj⌉ Cj over higher-priority tasks", critical: true },
      { id: "values", label: "R1 = 1, R2 = 3, R3 = 10 (iterations 6 → 7 → 9 → 10 → 10), all ≤ deadlines: schedulable" },
      { id: "sufficient", label: "States the L&L bound is sufficient, not necessary; RTA is exact for this model" },
      { id: "assumptions", label: "Lists assumptions: independent tasks, no blocking, no jitter, context switch cost ignored or folded into C" },
    ],
    modelAnswer: `**Utilisation:** U = 0.25 + 0.333 + 0.25 = **0.833**. The Liu & Layland bound for n = 3 is 3(2^(1/3) − 1) ≈ **0.780**. U exceeds it, but the bound is only sufficient, so the result is **inconclusive**.

**Response-time analysis:** R_i = C_i + Σ_{j<i} ⌈R_i / T_j⌉ · C_j, iterated to a fixed point.

- τ1: R1 = **1** ≤ 4.
- τ2: start w = 2 + 1 = 3; 2 + ⌈3/4⌉·1 = 3. **R2 = 3** ≤ 6.
- τ3: start w = 3 + 1 + 2 = 6;
  - 3 + ⌈6/4⌉·1 + ⌈6/6⌉·2 = 3 + 2 + 2 = 7
  - 3 + ⌈7/4⌉·1 + ⌈7/6⌉·2 = 3 + 2 + 4 = 9
  - 3 + ⌈9/4⌉·1 + ⌈9/6⌉·2 = 3 + 3 + 4 = 10
  - 3 + ⌈10/4⌉·1 + ⌈10/6⌉·2 = 3 + 3 + 4 = 10, fixed point. **R3 = 10** ≤ 12.

**Schedulable.** RTA is exact for independent periodic tasks with D = T under fixed priorities, with a synchronous release (critical instant) as the worst case. It assumes no blocking, no release jitter, and context-switch and interrupt overheads either negligible or added to C.`,
    pitfalls: [
      "Declaring it unschedulable because U exceeds the L&L bound",
      "Stopping the iteration before the fixed point",
      "Using floor instead of ceiling",
    ],
    followUps: [
      {
        id: "edf",
        question: "Would EDF schedule this set? What is its test?",
        keyPoints: [
          "For implicit deadlines EDF is optimal on one core: schedulable iff U ≤ 1",
          "U = 0.833 ≤ 1, so yes",
          "EDF overload behaviour is worse: deadline misses can cascade across tasks",
        ],
      },
      {
        id: "jitter",
        question: "τ1 is triggered by an interrupt with up to 1 ms release jitter. How does the analysis change?",
        keyPoints: [
          "Interference term uses ⌈(R + J_j) / T_j⌉ for higher-priority tasks with jitter J_j",
          "The task's own response time adds its jitter: R_i + J_i ≤ D_i",
          "Recompute τ2 and τ3; more preemptions may be counted",
        ],
      },
      {
        id: "overheads",
        question: "Context switches take 50 µs. How do you include them?",
        keyPoints: [
          "Each job causes up to two switches (in and out), so add 2 × 50 µs to each C",
          "Also count ISR and tick overhead as a high-priority interfering task",
          "Overheads can make a marginal set unschedulable",
        ],
      },
    ],
    lessons: ["rt-schedulability-analysis", "tasks-and-scheduling"],
  },
  {
    slug: "blocking-ceiling",
    title: "Add a shared resource: blocking and the priority ceiling",
    category: "rt-scheduling",
    level: "advanced",
    minutes: 12,
    prompt: `Same task set as the rate-monotonic drill (τ1: C=1, T=4; τ2: C=2, T=6; τ3: C=3, T=12). Now τ1 and τ3 share a buffer protected by a mutex; τ3 holds it for at most 2 ms of its execution time. τ2 does not use the buffer.

Using the immediate priority ceiling protocol, compute the blocking term for each task and the new response times. Is the set still schedulable? What happens without any protocol?`,
    rubric: [
      { id: "ceiling", label: "Ceiling of the mutex = priority of τ1 (its highest user)", critical: true },
      { id: "blocking", label: "B1 = 2 and B2 = 2 (τ3 at ceiling blocks even τ2, which does not use the lock); B3 = 0", critical: true },
      { id: "values", label: "R1 = 3, R2 = 6 (exactly the deadline), R3 = 10: schedulable with zero slack for τ2" },
      { id: "noprotocol", label: "Without a protocol, τ2 can preempt τ3 while it holds the lock, so τ1's blocking is unbounded in general" },
      { id: "sensitivity", label: "Notes the zero margin: any growth in τ3's critical section or τ2's C breaks τ2; recommends shortening the critical section" },
    ],
    modelAnswer: `**Ceiling:** the highest-priority user of the mutex is τ1, so its ceiling is τ1's priority. Under the immediate ceiling protocol, τ3 runs at that priority as soon as it locks.

**Blocking terms** (the longest critical section of a lower-priority task whose resource ceiling is at least the task's priority):
- B1 = 2 (τ3's critical section)
- B2 = 2: τ2 does not use the lock, but while τ3 runs at τ1's ceiling, τ2 cannot preempt it. This is the price of the protocol.
- B3 = 0: no lower-priority task to block it.

**Response times,** R_i = C_i + B_i + Σ_{j<i} ⌈R_i/T_j⌉ C_j:
- τ1: 1 + 2 = **3** ≤ 4.
- τ2: start w = 2 + 2 = 4; 4 + ⌈4/4⌉·1 = 5; 4 + ⌈5/4⌉·1 = 6; 4 + ⌈6/4⌉·1 = 6. **R2 = 6**, exactly its deadline.
- τ3: unchanged, **10** ≤ 12.

**Schedulable, with zero slack on τ2.** Any growth in the critical section or in τ2's execution time causes a miss, so I would shorten the critical section (copy out under the lock, process outside it) and recheck.

**Without a protocol:** τ3 locks, τ1 arrives and blocks, then τ2 preempts τ3 and runs its 2 ms. With more medium-priority tasks, τ1's wait has no bound: classic unbounded priority inversion.`,
    pitfalls: [
      "Setting B2 = 0 because τ2 does not use the lock",
      "Adding blocking to the lowest-priority task",
      "Reporting 'schedulable' without flagging zero margin",
    ],
    followUps: [
      {
        id: "pip",
        question: "With priority inheritance instead of the ceiling protocol, what is B2 here?",
        keyPoints: [
          "Under inheritance τ3 is boosted only when τ1 actually blocks on the lock",
          "τ2 can still suffer push-through blocking when τ3 inherits τ1's priority: up to 2 ms",
          "Worst case is the same here, but inheritance allows chained blocking in general and does not prevent deadlock",
        ],
      },
      {
        id: "nested",
        question: "τ3 now takes a second lock inside the first. What risk appears and how does the ceiling protocol handle it?",
        keyPoints: [
          "Nested locks with inconsistent order risk deadlock",
          "Priority ceiling prevents deadlock and bounds blocking to one critical section",
          "Still document a lock order for code clarity",
        ],
      },
      {
        id: "isr",
        question: "The buffer is shared with an ISR instead of τ1. How do you protect it and how does that enter the analysis?",
        keyPoints: [
          "Mask that interrupt (or use BASEPRI) during the task's critical section",
          "The masked time adds blocking to the ISR and to every higher-priority task",
          "Keep the section to a few instructions or use a lock-free queue",
        ],
      },
    ],
    lessons: ["rt-schedulability-analysis", "priority-inversion"],
  },
  {
    slug: "multicore-interference",
    title: "Defend a multicore schedule for mixed criticality",
    category: "rt-scheduling",
    level: "staff",
    minutes: 25,
    prompt: `An avionics platform will host a DAL A flight-control partition and a DAL C maintenance partition on a quad-core Arm SoC with a shared L2 cache and one DDR controller. The certification authority asks how you will show that the DAL A software's timing is not invalidated by the other cores. Present your approach.`,
    rubric: [
      { id: "channels", label: "Identifies interference channels: shared cache, memory controller/DDR, interconnect, shared peripherals, and coherency traffic", critical: true },
      { id: "guidance", label: "References the multicore guidance (CAST-32A, superseded by AMC 20-193 in EASA land and AC 20-193 for the FAA) and its objectives", critical: true },
      { id: "mitigate", label: "Mitigations: cache partitioning/colouring or locking, memory bandwidth regulation, core/time partitioning, disabling unused masters" },
      { id: "measure", label: "Measures WCET under worst-case interference with stressor workloads on the other cores, not in isolation" },
      { id: "robust", label: "Robust partitioning arguments plus monitoring: budgets enforced by a hypervisor/ARINC 653 OS, health monitoring on overrun" },
      { id: "honesty", label: "Acknowledges limits: no static WCET tools fully model COTS multicores; analysis + measurement with margin; may run fewer cores active" },
    ],
    modelAnswer: `**1. Characterise the interference channels.** Shared L2 (evictions by other cores), the DDR controller (bank conflicts, row-buffer thrash, queueing), the interconnect, coherency snoops, shared peripherals and DMA masters. Use the SoC documentation and the vendor, and state what is unknown.

**2. Frame it in the guidance.** CAST-32A's objectives are carried forward in EASA AMC 20-193 and FAA AC 20-193: identify interference channels, plan their mitigation, verify the effects, and include resource usage and robust partitioning in the safety and software plans.

**3. Mitigate by design:**
- Assign the DAL A partition its own core.
- Partition the L2 by cache colouring (page allocation) or way locking where the hardware allows, so the DAL C partition cannot evict DAL A lines.
- Regulate the other cores' memory bandwidth with performance-counter budgets (MemGuard-style) enforced by the hypervisor or OS.
- Time partitioning per ARINC 653 with fixed windows; optionally keep the noisy partitions idle during the DAL A window.
- Disable unused cores and masters, or prove their configuration.

**4. Verify by measurement under stress.** Measure DAL A execution times with worst-case stressors on every other core: cache thrashers, memory bandwidth hogs, DMA traffic. Compare isolation against interference: the ratio quantifies the residual interference. Add margin, and use the stressed figure as the WCET budget.

**5. Monitor at run time.** Partition budgets are enforced by the OS. Overruns go to health monitoring with a defined response.

**6. Be honest about limits.** Static WCET tools cannot fully model COTS multicore interconnects, so the argument combines analysis, measurement under stress, margin and run-time enforcement. If interference cannot be bounded, the fallback is fewer active cores during critical windows. That is a legitimate design decision, not a failure.`,
    pitfalls: [
      "Measuring WCET with the other cores idle",
      "Claiming core isolation alone removes interference (shared L2 and DDR remain)",
      "Ignoring DMA masters and coherency traffic",
    ],
    followUps: [
      {
        id: "colouring",
        question: "How does cache colouring work and what does it cost?",
        keyPoints: [
          "Physical page address bits that select the cache set define colours; give each partition disjoint colours",
          "Partitions then cannot evict each other's lines in the shared cache",
          "Cost: each partition gets only a fraction of cache and memory; large pages complicate it",
        ],
      },
      {
        id: "memguard",
        question: "How would you enforce a memory bandwidth budget on a core?",
        keyPoints: [
          "Count last-level cache misses (or bus accesses) with a PMU counter per core",
          "Overflow interrupt when the budget per regulation period is consumed; throttle that core until the next period",
          "Choose period and budget so DAL A interference is bounded; adds overhead and jitter to throttled cores",
        ],
      },
      {
        id: "evidence",
        question: "What evidence would you put in front of the authority for the interference measurements to be trusted?",
        keyPoints: [
          "Stressors justified as worst case for each channel (with counters showing they saturate it)",
          "Repeatable test configuration under configuration management, with tool qualification considerations",
          "Statistical spread, margins, and the link back to requirements and the safety assessment",
        ],
      },
    ],
    lessons: ["deterministic-scheduling-wcet", "arinc-653-partitioning", "do-178c"],
  },

  // ─── System design ─────────────────────────────────────────────────────────
  {
    slug: "battery-logger",
    title: "Design a battery-powered sensor logger",
    category: "system-design",
    level: "foundation",
    minutes: 15,
    prompt: `Design a temperature logger that samples every 10 s, stores readings locally, uploads over BLE once a day, and must run 2 years on a 1000 mAh coin-cell-class battery. Give the architecture and a power budget with numbers.`,
    rubric: [
      { id: "budget", label: "Power budget: 1000 mAh / 17,520 h ≈ 57 µA average allowed (before derating)", critical: true },
      { id: "dutycycle", label: "Duty cycling: sleep current dominates; computes average from sleep + active burst + BLE contributions", critical: true },
      { id: "storage", label: "Storage sizing (8,640 samples/day) and flash wear/erase-block handling (append-only log, wear levelling)" },
      { id: "derate", label: "Derates battery capacity for temperature, pulse load (coin cells and BLE peaks), self-discharge" },
      { id: "failure", label: "Failure handling: brown-out, data integrity (CRC per record), clock drift, failed uploads" },
    ],
    modelAnswer: `**Allowed average current:** 2 years = 17,520 h, so 1000 mAh / 17,520 h ≈ **57 µA** before derating. Coin cells lose usable capacity at high pulse currents and in the cold, so design for about **30 µA**.

**Architecture:** a low-power MCU with an integrated BLE radio. The RTC wakes it every 10 s; the sensor is powered from a GPIO only during measurement. Records are 8 bytes (timestamp delta, temperature, CRC) appended to a flash log.

**Budget (illustrative datasheet-class numbers, to be replaced with the chosen parts):**

| Contributor | Calculation | Average |
|---|---|---|
| Sleep with RTC | 2 µA continuous | 2.0 µA |
| Measurement | 1 mA for 5 ms every 10 s | 0.5 µA |
| Flash write | amortised by batching in RAM (e.g. one page per 30 min) | < 0.5 µA |
| BLE upload | 70 KB/day at 8 mA for ~60 s once per day | ≈ 5.6 µA |
| BLE advertising for connection | depends on interval; 1 s interval ≈ 10 µA | ≈ 10 µA |
| **Total** | | **≈ 19 µA**: meets 30 µA with margin |

The BLE advertising interval is the biggest knob. Advertise only in a daily window, or have the gateway connect on schedule.

**Storage:** 8,640 samples/day × 8 B ≈ 69 KB/day. Keep a week in flash as a buffer for failed uploads (≈ 0.5 MB). Use an append-only log with erase-block rotation for wear levelling, and a CRC per record so brown-out torn writes are detected and skipped.

**Robustness:** brown-out detection, RTC drift corrected at each sync, retries with backoff, and a battery-voltage reading under load reported in each upload.`,
    pitfalls: [
      "Budgeting only active current and ignoring sleep or advertising",
      "Using nominal capacity for a coin cell under pulse loads",
      "Writing flash on every sample",
    ],
    followUps: [
      {
        id: "pulse",
        question: "Why are coin cells a problem for BLE peaks, and what fixes it?",
        keyPoints: [
          "High internal resistance: 8–15 mA peaks cause voltage droop and reduced capacity",
          "A bulk capacitor buffers the peak; limit TX power and burst length",
          "Or choose a battery chemistry rated for pulse loads",
        ],
      },
      {
        id: "time",
        question: "How do you keep timestamps accurate over a day without network time?",
        keyPoints: [
          "32.768 kHz crystal at ~20 ppm drifts about 1.7 s/day",
          "Store relative ticks; correct with the phone/gateway time at upload",
          "Temperature affects crystal drift; calibrate if needed",
        ],
      },
      {
        id: "verify",
        question: "How do you verify the 2-year battery life claim before shipping?",
        keyPoints: [
          "Measure the current profile with a power analyser (sleep and bursts), integrate to average",
          "Test at temperature extremes; include worst-case upload retries",
          "Accelerated tests plus a few long-running field units",
        ],
      },
    ],
    lessons: ["low-power-design", "embedded-system-design-interviews", "power-thermal-management"],
  },
  {
    slug: "ota-update-design",
    title: "Design a fail-safe OTA update",
    category: "system-design",
    level: "advanced",
    minutes: 20,
    prompt: `Design firmware updates over the air for 200,000 deployed devices with an MCU, 1 MB internal flash, and 8 MB external QSPI flash. Updates must survive power loss at any moment, reject tampered or older images, and let you stop a bad rollout.`,
    rubric: [
      { id: "ab", label: "Two slots (A/B in internal flash, or a staging area in QSPI) with an immutable bootloader that selects and verifies", critical: true },
      { id: "verify", label: "Signature verification (e.g. ECDSA/Ed25519 over a hash) in the bootloader before boot; key provisioned at manufacture", critical: true },
      { id: "rollback", label: "Trial boot with confirmation: new image must mark itself good after health checks, else the bootloader reverts" },
      { id: "antirollback", label: "Anti-rollback via a monotonic security version counter, raised only after confirmation" },
      { id: "powerfail", label: "Power-fail safety: swap state persisted step by step (or no swap: execute in place from either slot), resumable download" },
      { id: "rollout", label: "Staged rollout with telemetry gates and a kill switch; delta updates to save bandwidth" },
    ],
    modelAnswer: `**Layout.** An immutable bootloader in internal flash (write-protected), app slot A in internal flash, staging slot B in QSPI, plus a small persistent state area. This is the layout MCUboot supports with swap modes. If the MCU supports it, two internal execute-in-place slots avoid copying.

**Download.** Chunked and resumable, written to the staging slot. Hash verified on completion. Nothing about the running image changes during download.

**Verification.** The image carries a header with version, security counter, size and a signature (ECDSA P-256 or Ed25519) over its hash. The bootloader verifies against a public key provisioned at manufacture, ideally a key hash in OTP. The device never trusts the transport alone.

**Install with power-fail safety.** The swap (or copy) proceeds sector by sector, recording progress in the state area after each step, so a reset resumes where it stopped. A power loss at any point leaves a bootable image.

**Trial boot.** The bootloader boots the new image once as a trial. The application runs health checks (connects to the server, peripherals OK, watchdog serviced) and then writes "confirmed". If the device resets before confirmation, for example on a watchdog after a crash, the bootloader reverts to the old image.

**Anti-rollback.** The security counter in the header must be ≥ the value in OTP or protected storage. Increment it only after confirmation, so a reverted image still boots.

**Rollout control.** Stages of 1 % → 10 % → 100 %, gated on telemetry (crash rate, confirmation rate, reboots). A server-side kill switch stops distribution. Delta updates cut a ~600 KB download to tens of KB for small changes. At 200 k devices this matters for cost and for battery-powered units.`,
    pitfalls: [
      "Bootloader that is itself updatable without a fallback",
      "Signature check only in the application (a compromised app can skip it)",
      "Incrementing the anti-rollback counter before the new image proves good",
    ],
    followUps: [
      {
        id: "keyleak",
        question: "Your signing key leaks. What should the design have anticipated?",
        keyPoints: [
          "Key revocation: multiple key slots or a key-hash list in OTP with revocation bits",
          "Signing key kept in an HSM, with offline root and online intermediate",
          "A signed update that rotates to a new key before the old one is revoked",
        ],
      },
      {
        id: "bootloader",
        question: "Do you ever update the bootloader itself? How?",
        keyPoints: [
          "Avoid if possible: keep it minimal and immutable",
          "If needed, a two-stage design: immutable ROM-ish stage 1 verifies an updatable stage 2 with A/B copies",
          "Power loss during a single-copy bootloader update bricks the device",
        ],
      },
      {
        id: "linux",
        question: "How does the design change on an embedded Linux device with eMMC?",
        keyPoints: [
          "A/B root filesystems (or partitions) with U-Boot boot counting / bootcount limit",
          "Tools like RAUC, SWUpdate or Mender; dm-verity for read-only rootfs integrity",
          "Same principles: signed images, trial boot, confirmation, rollback",
        ],
      },
    ],
    lessons: ["bootloaders-and-ota", "firmware-signing-and-security", "embedded-system-design-interviews"],
  },
  {
    slug: "fbw-computer-architecture",
    title: "Architect a fly-by-wire flight control computer",
    category: "system-design",
    level: "staff",
    minutes: 45,
    prompt: `Architect the flight control computers for a fly-by-wire transport aircraft. Loss of pitch control is catastrophic (probability below 1e-9 per flight hour, no single failure). Present the channel architecture, how faults are detected and isolated, how you protect against common-mode and design errors, and how the safety argument hangs together.`,
    rubric: [
      { id: "target", label: "Starts from the requirement: catastrophic → < 1e-9/fh, no single failure, FDAL A; derives the need for redundancy and dissimilarity", critical: true },
      { id: "channels", label: "Channel architecture: e.g. multiple computers each command/monitor (COM/MON) lanes, or triplex/quadruplex with voting; actuator-level arbitration", critical: true },
      { id: "detect", label: "Fault detection and isolation: cross-lane comparison with thresholds and persistence, latched isolation, built-in tests for latent faults" },
      { id: "commonmode", label: "Common-mode protection: dissimilar hardware/software, segregation (power, routing, location), independence demonstrated; beta factor awareness", critical: true },
      { id: "transients", label: "Failure transients and reconfiguration: smooth handover, actuator force fight limits, degraded control laws" },
      { id: "argument", label: "Safety argument: FHA → PSSA fault trees with latent exposure times → SSA; FDAL/IDAL allocation using independence; CCA (ZSA, PRA, CMA)" },
    ],
    modelAnswer: `**Requirement first.** Loss of pitch control is catastrophic: average probability below 1e-9 per flight hour, no single failure may cause it, and development assurance FDAL A. With computer failure rates around 1e-4/h, no single channel comes close. That forces redundancy, and because development errors are not covered by probability, dissimilarity.

**Channel architecture.** Several flight control computers (for example primary and secondary sets), each built as **COM/MON**. A command lane computes surface orders; a monitor lane computes them independently. The computer drives its actuator only while the two agree within a threshold for a persistence time; disagreement latches it off. A COM/MON pair is fail-passive, so availability comes from multiple computers: when the active one fails passive, the next takes over. This is the pattern used on Airbus FBW families. Triplex or quadruplex voting with mid-value selection (Boeing 777 style) is the alternative; state the trade-off: voting masks faults continuously, while COM/MON fails passive and depends on fast, clean handover.

**Fault detection and isolation.** Cross-lane comparison with thresholds above normal sensor and timing differences, and persistence to filter transients. Isolation is latched so an intermittent fault cannot keep re-entering. Power-up and periodic built-in tests expose latent faults in monitors; the PSSA uses the resulting exposure times.

**Common-mode and design errors.** Dissimilar processors and separately developed software between computer types. Independent power buses, segregated wiring and physical separation. The common cause analysis (zonal safety analysis, particular risks analysis, common mode analysis) shows independence holds. A beta-factor estimate shows why: with 1e-4/h channels, even β = 1 % of common-cause failures dominates the independent triple failure term by orders of magnitude.

**Transients and degradation.** Bound the surface transient on a channel switch. Avoid actuator force-fight between active and standby. Define degraded control laws (normal → alternate → direct) as sensor or computer redundancy is lost, plus a mechanical or electrical backup if the residual risk requires it.

**Safety argument.** FHA classifies failure conditions. PSSA fault trees show the architecture meets 1e-9/fh, including latent failures with their check intervals. FDAL A at function level is allocated to members using the independence the CCA demonstrates, and IDALs follow for hardware (DO-254) and software (DO-178C). The SSA closes the loop with the as-built design. ARP4754B and ARP4761A are the process backbone.`,
    pitfalls: [
      "Going straight to 'triple redundancy' without the 1e-9 arithmetic or the common-mode argument",
      "Treating identical redundant software as independent",
      "Ignoring latent faults in monitors, which dominate real fault trees",
    ],
    followUps: [
      {
        id: "latent",
        question: "A monitor's failure is undetectable until a maintenance check every 500 h. How does that enter the fault tree?",
        keyPoints: [
          "Latent failure probability grows with exposure: average ≈ λ × τ / 2 over the check interval",
          "Combined with the active failure it guards against, this can dominate the top event",
          "Shorten the interval, add power-up BIT coverage, or redesign so the failure is detected",
        ],
      },
      {
        id: "dissimilar",
        question: "Is dissimilar software enough to claim independence against design errors?",
        keyPoints: [
          "No: common requirements, common tools, shared misunderstandings can defeat dissimilarity",
          "Need independence of requirements derivation, teams, tools, and assumptions, argued in the CMA",
          "Authorities scrutinise reduced DALs based on independence",
        ],
      },
      {
        id: "sensors",
        question: "How do you handle a sensor (e.g. angle of attack) that fails plausibly rather than obviously?",
        keyPoints: [
          "Mid-value selection or voting across at least three independent sensors",
          "Rate and range checks plus model-based consistency (comparison with inertial data)",
          "Design voters so spikes cannot pass memorisation/hold logic (the Qantas 72 lesson)",
        ],
      },
    ],
    lessons: ["redundancy-and-voting", "autoland-architecture", "arp4754a-arp4761", "system-architecture-method"],
  },

  // ─── Safety reviews ────────────────────────────────────────────────────────
  {
    slug: "fmea-review",
    title: "Review an FMEA for a wheel-speed sensor",
    category: "safety-review",
    level: "intermediate",
    minutes: 15,
    prompt: `A junior engineer's FMEA for a wheel-speed sensor input (Hall sensor, 5 V supply, signal to an MCU timer input) lists one failure mode: "sensor fails — no signal — detected by software timeout — effect: ABS disabled with warning lamp". Review it. What is missing, and how would you improve it?`,
    rubric: [
      { id: "modes", label: "Adds missing failure modes: open, short to ground, short to battery, stuck high/low, intermittent, noise/extra pulses, drift/air-gap degradation", critical: true },
      { id: "plausible", label: "Notes the dangerous ones are plausible-but-wrong signals (extra or missing pulses) that a timeout cannot detect", critical: true },
      { id: "detection", label: "Proposes detection: plausibility vs other wheels and vehicle speed, rate limits, electrical diagnostics (supply current window)" },
      { id: "structure", label: "FMEA structure: local and system effect, severity, detection method, diagnostic coverage, and the effect of the MCU side (timer, pin)" },
      { id: "latent", label: "Considers latent faults in the diagnostic itself and dependent failures (shared supply for all wheel sensors)" },
    ],
    modelAnswer: `The one listed mode is the easy one: a dead sensor is obvious and safe-ish. The review should cover:

**Failure modes to add:**
- Open circuit, short to ground, short to battery (each gives a different electrical signature).
- Output stuck high or stuck low.
- **Intermittent** contact (vibration).
- **Extra pulses** from EMI or a cracked tone wheel; **missing pulses** from an increased air gap or debris.
- Drift and degraded amplitude over life.
- MCU side: timer capture misconfigured, input pin damaged, wrong input filter.

**The key insight:** the hazardous modes are signals that look plausible but are wrong. Extra or missing pulses make one wheel appear to lock or spin, and ABS may release brake pressure wrongly. A timeout only catches the total loss of signal.

**Detection to add:**
- Cross-wheel plausibility: wheel speeds within limits of each other and of a vehicle reference speed.
- Acceleration and rate limits that no real wheel can exceed.
- Electrical diagnostics: an active sensor's supply current inside a window detects open and short faults.
- Debouncing and filtering at the timer input.

**Structure.** For each mode give the local effect, vehicle effect, severity, detection method with its diagnostic coverage, the reaction, and the safe state (degrade ABS, keep base braking, warn the driver).

**Also check dependent failures:** if all four sensors share one 5 V supply, a supply fault is a common cause for every channel. A latent failure of the plausibility check itself needs a periodic test.`,
    pitfalls: [
      "Accepting 'sensor fails' as a failure mode (too vague to analyse)",
      "Only considering total loss of signal",
      "Ignoring the shared supply as a common-cause failure",
    ],
    followUps: [
      {
        id: "fmeda",
        question: "How would this FMEA feed an ISO 26262 FMEDA?",
        keyPoints: [
          "Each mode gets a failure rate share (FIT) and is classified safe, single-point, residual, or latent multiple-point",
          "Diagnostic coverage of each mechanism reduces residual/latent rates",
          "Results give SPFM, LFM and PMHF to compare with the ASIL targets",
        ],
      },
      {
        id: "fta",
        question: "When would you choose an FTA over an FMEA for this function?",
        keyPoints: [
          "FTA is top-down from a hazard (e.g. unintended brake release) and finds combinations of faults",
          "FMEA is bottom-up, single faults at a time",
          "Use both: FTA for the hazard and dependent combinations, FMEA for completeness",
        ],
      },
      {
        id: "ftti",
        question: "What is the fault tolerant time interval and how does it constrain detection here?",
        keyPoints: [
          "Time from fault occurrence to possible hazard if no mechanism acts",
          "Detection plus reaction time must be shorter than the FTTI",
          "Plausibility filters need persistence; their delay must fit inside the FTTI",
        ],
      },
    ],
    lessons: ["safety-analysis", "iso-26262-fundamentals"],
  },
  {
    slug: "dal-assignment",
    title: "Assign development assurance levels",
    category: "safety-review",
    level: "advanced",
    minutes: 15,
    prompt: `The FHA classifies "erroneous display of airspeed on both pilots' displays" as hazardous and "loss of airspeed display on one side" as minor. The display system has a display computer per side, each with its own software, plus a standby instrument. Explain how you derive development assurance levels for the function and its items, and what you need to show to justify a lower level for any member.`,
    rubric: [
      { id: "class", label: "Maps classification to FDAL: catastrophic A, hazardous B, major C, minor D, no safety effect E", critical: true },
      { id: "worst", label: "The function's FDAL comes from its most severe failure condition: here hazardous → FDAL B", critical: true },
      { id: "independence", label: "Lower member levels require demonstrated independence (functional and item development independence)" },
      { id: "idal", label: "IDALs allocated to hardware (DO-254) and software (DO-178C) items from the member FDALs" },
      { id: "quant", label: "Separates DAL (development errors) from the probabilistic targets for random failures (e.g. hazardous < 1e-7/fh)" },
    ],
    modelAnswer: `**Classification to FDAL** (ARP4754B): catastrophic → A, hazardous → B, major → C, minor → D, no safety effect → E.

**The function's FDAL** is set by its most severe failure condition. Erroneous airspeed on both sides is hazardous, so the airspeed display function is **FDAL B**, even though single-side loss is only minor.

**Allocation to members.** The architecture has two display computers plus a standby. If the two sides are developed with demonstrated independence (different requirements derivation, teams and tools, or dissimilar implementations) such that one development error cannot corrupt both, ARP4754B allows lower levels for the members, for example one at B and the other lower, or both one level down. This is the trade the guidance's allocation options allow. With identical software on both sides, a single development error **would** produce the hazardous common display error. Then there is no independence to claim, and each item inherits B.

**Items.** Member FDALs become IDALs for the items: the display software to DO-178C at Level B (or the allocated level), and the complex hardware to DO-254 at the corresponding level.

**Probability is separate.** DAL addresses development errors. Random hardware failures are addressed quantitatively in the PSSA. Hazardous corresponds to an average probability below 1e-7 per flight hour in AMC 25.1309 terms, minor has no numeric target. The fault tree must show the erroneous-both-sides condition meets 1e-7/fh, with independence of the two data paths verified by a common cause analysis.`,
    pitfalls: [
      "Taking the FDAL from the less severe failure condition",
      "Claiming independence between two copies of the same software",
      "Mixing DAL with failure-rate targets",
    ],
    followUps: [
      {
        id: "monitor",
        question: "Could a simple independent monitor let the main display software be developed at a lower level?",
        keyPoints: [
          "Yes in principle: if a monitor at the higher level detects and annunciates erroneous output, the main path's errors are mitigated",
          "The monitor must be independent and its coverage demonstrated",
          "The architecture and its assumptions are reviewed closely by the authority",
        ],
      },
      {
        id: "tool",
        question: "The team uses a code generator for the display software. What assurance does the tool need?",
        keyPoints: [
          "A tool whose output becomes part of the software and is not verified needs qualification (DO-330, TQL by criteria and level)",
          "Alternatively verify its output fully so the tool need not be qualified",
          "Development tools at Level B typically fall under criterion 1 (TQL-2 at Level B)",
        ],
      },
      {
        id: "standby",
        question: "What role does the standby instrument play in the safety argument?",
        keyPoints: [
          "Provides an independent source to detect and survive erroneous primary displays",
          "Its independence (sensors, power, display) must be shown",
          "Crew procedures (cross-check) become part of the mitigation and must be realistic",
        ],
      },
    ],
    lessons: ["arp4754a-arp4761", "do-178c", "safety-analysis"],
  },
  {
    slug: "asil-decomposition",
    title: "ASIL decomposition under scrutiny",
    category: "safety-review",
    level: "senior",
    minutes: 20,
    prompt: `A supplier proposes to meet an ASIL D safety goal ("no unintended full braking") by decomposing it into two ASIL B(D) requirements: the main braking controller software, and a plausibility monitor on the same microcontroller. Review the proposal. What would you accept, what would you challenge, and what evidence do you require?`,
    rubric: [
      { id: "rules", label: "Valid decompositions of D: D(D)+QM(D), C(D)+A(D), B(D)+B(D); requirements must be redundant (each alone prevents the violation)", critical: true },
      { id: "independence", label: "Decomposition requires sufficient independence: dependent failure analysis (DFA) and freedom from interference", critical: true },
      { id: "samemcu", label: "Challenges the shared MCU: common clock, power, memory, and timing are dependent failures; needs lockstep core, memory/timing protection, or separate hardware" },
      { id: "hwmetrics", label: "Hardware metrics (SPFM, LFM, PMHF) still apply at the original ASIL D level; decomposition does not relax random hardware targets" },
      { id: "integration", label: "Notes that integration and confirmation measures still follow the original ASIL" },
    ],
    modelAnswer: `**The rules (ISO 26262-9, clause 5).** An ASIL D requirement may be decomposed into redundant, sufficiently independent requirements: D(D) + QM(D), C(D) + A(D), or B(D) + B(D). Each element must on its own be able to prevent the safety goal violation: the monitor must be able to stop unintended full braking by itself, for example by cutting the actuator path.

**What I would accept:** the pattern of main function plus independent monitor is legitimate. B(D) + B(D) is an allowed split.

**What I would challenge: independence on one MCU.** Both elements share the clock, power supply, reset, memory, core and scheduler. Those are dependent failures.
- **Hardware:** a lockstep core (or diverse cores), ECC on memories, and independent clock and voltage monitoring. Ideally the monitor's shutdown path does not need the main core to act: it drives a separate cut-off or uses an independent watchdog or safety companion chip.
- **Software:** freedom from interference in spatial terms (MPU partitioning so the main software cannot corrupt the monitor's memory), temporal terms (the monitor gets its CPU time; a watchdog with window checks), and communication terms (E2E protection on shared data).
- **Systematic:** common requirements and sensors. If both use the same pedal sensor reading, a sensor fault defeats both.

**Evidence I require:** a dependent failure analysis covering the shared resources above with the measures for each. Freedom-from-interference arguments with test evidence (fault injection into the main partition). Proof that the monitor alone reaches the safe state within the FTTI.

**Not relaxed by decomposition:** the hardware architectural metrics and PMHF are still evaluated against the **ASIL D** targets (SPFM ≥ 99 %, LFM ≥ 90 %, PMHF < 10 FIT). The integration and confirmation measures also follow the original ASIL D.`,
    pitfalls: [
      "Accepting the decomposition because B + B is in the table, without the independence argument",
      "Thinking decomposition lowers hardware metric targets",
      "Overlooking shared sensors as a dependent failure",
    ],
    followUps: [
      {
        id: "e2e",
        question: "How does E2E protection help freedom from interference in communication?",
        keyPoints: [
          "CRC, sequence counter, timeout and data ID detect corrupted, repeated, lost, delayed or masqueraded messages",
          "Protects safety data passing through lower-integrity software or buses",
          "Receiver must react (substitute value, degrade) within the FTTI",
        ],
      },
      {
        id: "lockstep",
        question: "What does a lockstep core detect, and what does it not?",
        keyPoints: [
          "Random hardware faults in one core: outputs compared each cycle (often with time offset)",
          "Not software design errors: both cores execute the same code",
          "Common-cause faults (clock, power) are addressed by delay and separate monitoring",
        ],
      },
      {
        id: "sotif",
        question: "Where does ISO 21448 (SOTIF) enter for this braking function?",
        keyPoints: [
          "Hazards from performance limitations or misuse without any fault, e.g. a radar misinterpreting a manhole cover",
          "ISO 26262 covers malfunctions; SOTIF covers functional insufficiencies and triggering conditions",
          "Needs scenario analysis, validation and known/unknown hazardous scenario reduction",
        ],
      },
    ],
    lessons: ["iso-26262-fundamentals", "safety-analysis", "redundancy-and-voting"],
  },

  // ─── Debugging ─────────────────────────────────────────────────────────────
  {
    slug: "intermittent-boot",
    title: "Fails to boot 1 in 50 power cycles",
    category: "debugging",
    level: "intermediate",
    minutes: 15,
    prompt: `A new board revision fails to boot about once in 50 power cycles: no UART output at all. The previous revision never did this. Lay out how you would find the cause.`,
    rubric: [
      { id: "repro", label: "Automates reproduction: power-cycling rig with a programmable supply/relay, logging pass/fail to get a rate and a fast loop", critical: true },
      { id: "earliest", label: "Locates how far boot gets: earliest GPIO toggle or debugger attach (halt state, PC), boot ROM status pins/registers", critical: true },
      { id: "hw", label: "Checks hardware causes: power-rail sequencing and ramp, reset timing vs supply stable, oscillator start-up, strap pins sampled at reset" },
      { id: "diff", label: "Diffs the revisions (schematic, BOM, layout, firmware) and tests hypotheses one at a time" },
      { id: "sw", label: "Considers software causes: uninitialised variables/RAM, timing-dependent init, flash read timing at cold boot" },
    ],
    modelAnswer: `**1. Make it cheap to reproduce.** A relay or programmable supply cycles power every few seconds while a script watches UART for a boot banner. Hundreds of cycles overnight give a failure rate, and a way to know whether a change helped: at 1-in-50 you need a few hundred clean cycles to have confidence.

**2. Find where it stops.** With no UART output, toggle a GPIO at the first instruction of the reset handler, after clocks, and after DRAM init, and watch on a scope or logic analyser. Or attach the debugger after a failure (attach without reset): is the core in the boot ROM, a fault handler, or a loop? Many SoCs expose boot ROM status in a register or on pins.

**3. If it never reaches the first instruction, suspect hardware first** (the revision changed it):
- Rail sequencing and ramp rates against the SoC datasheet, captured on a scope across many cycles.
- Reset deasserted before rails or the clock are stable: compare reset-supervisor timing.
- Crystal or oscillator start-up time and margin.
- **Boot strap pins** sampled at reset with weak pulls that a new part loads differently, so the boot mode is occasionally wrong.

**4. If it starts but hangs, suspect software and timing:** uninitialised RAM (warm reset vs cold power-up differ), PLL lock not awaited, external flash accessed before it is ready after power-up, a race with a peripheral.

**5. Diff revisions:** schematic, BOM substitutions, layout, firmware. Test one hypothesis at a time (for example force the strap with a stronger pull) and confirm with the failure-rate rig.`,
    pitfalls: [
      "Trying random fixes without a way to measure the failure rate",
      "Debugging firmware when the core never starts executing",
      "Changing several things at once",
    ],
    followUps: [
      {
        id: "stats",
        question: "After a fix you see 0 failures in 100 cycles. How confident are you that the fix worked?",
        keyPoints: [
          "At 2% failure rate, P(0 in 100) = 0.98^100 ≈ 13%: not convincing",
          "About 300 clean cycles give ~99.8% confidence (0.98^300 ≈ 0.2%)",
          "Confirm by reverting the fix and seeing failures return",
        ],
      },
      {
        id: "temp",
        question: "The failure rate rises in the cold. What does that suggest?",
        keyPoints: [
          "Oscillator start-up slows and margins shrink at low temperature",
          "Supply ramps and regulator behaviour change; capacitor values drop",
          "Flash and DRAM timing margins; test in a thermal chamber",
        ],
      },
      {
        id: "watchdog",
        question: "Should you just enable a watchdog so it reboots on a hang?",
        keyPoints: [
          "As a product-level mitigation yes, but not as the fix: root cause still unknown",
          "A watchdog cannot help if the core never starts (e.g. wrong boot mode)",
          "Masking the issue can hide a deeper problem (marginal power) that worsens in the field",
        ],
      },
    ],
    lessons: ["debugging-methodology", "post-silicon-bringup", "startup-code"],
  },
  {
    slug: "kernel-oops-null",
    title: "Read a kernel oops",
    category: "debugging",
    level: "advanced",
    minutes: 12,
    prompt: `During boot on an arm64 board, a new driver crashes. The first lines of the oops (constructed example in the kernel's format) read:

\`\`\`
Unable to handle kernel NULL pointer dereference at virtual address 0000000000000010
...
pc : foo_irq_handler+0x24/0x90 [foo]
lr : __handle_irq_event_percpu+0x5c/0x1d0
\`\`\`

What does this tell you, how do you find the exact source line, and what is the most likely bug given that it happens during probe?`,
    rubric: [
      { id: "read", label: "NULL pointer plus offset 0x10: dereferencing a member at offset 16 of a struct whose pointer is NULL", critical: true },
      { id: "line", label: "Maps pc to source: scripts/faddr2line foo.ko foo_irq_handler+0x24/0x90, or gdb `list *(foo_irq_handler+0x24)` with debug info", critical: true },
      { id: "context", label: "lr shows it ran from the IRQ core: an interrupt arrived and the handler's dev_id/drvdata was not ready" },
      { id: "bug", label: "Likely bug: IRQ requested before private data is initialised, or hardware interrupt left enabled from the bootloader" },
      { id: "fix", label: "Fix: initialise state and mask hardware IRQs before request_irq; set drvdata first; consider pending interrupts" },
    ],
    modelAnswer: `**Reading it.** "NULL pointer dereference at virtual address …0010" means the code loaded from address 0x10: a struct pointer that is NULL, accessed at member offset 16. The PC is 0x24 bytes into \`foo_irq_handler\` (a 0x90-byte function) in module \`foo\`. The LR points into the generic IRQ code, so this ran in interrupt context, called by the IRQ core.

**Finding the line.** With a build that has debug info:
- \`./scripts/faddr2line drivers/foo/foo.ko foo_irq_handler+0x24/0x90\` prints file:line.
- Or \`gdb foo.ko\` then \`list *(foo_irq_handler+0x24)\`.
- Check with \`pahole\` or \`offsetof\` which member is at offset 0x10 in the suspected struct.

**Likely bug.** The handler ran during probe, before its data was ready. Typical causes:
- \`request_irq\` (or \`devm_request_irq\`) called before the driver's private struct or the members the handler uses are set, or \`dev_id\` passed as a pointer that is filled in later.
- The handler uses \`platform_get_drvdata()\`, but \`platform_set_drvdata()\` is called after the IRQ is requested.
- The bootloader left the device's interrupt enabled and pending, so it fires the moment the line is unmasked.

**Fix.** Allocate and initialise all state, quiesce and clear the device's interrupt status, set drvdata, then request the IRQ, and only then unmask the device's interrupts. Make the handler check that the device actually raised the interrupt.`,
    pitfalls: [
      "Reading 0x10 as 'address 16 was accessed for no reason' instead of a member offset",
      "Ignoring the lr, which tells you the call context",
      "Adding a NULL check in the handler instead of fixing the ordering",
    ],
    followUps: [
      {
        id: "decode",
        question: "Your oops has no symbols, just addresses. How do you decode it?",
        keyPoints: [
          "scripts/decode_stacktrace.sh with vmlinux and module paths",
          "Needs the exact build with CONFIG_DEBUG_INFO (and module load addresses from the oops)",
          "KASLR offsets are accounted for in the oops output (symbol+offset form)",
        ],
      },
      {
        id: "panic",
        question: "The board panics and reboots before you can read the console. How do you capture the oops?",
        keyPoints: [
          "Serial console with earlycon; disable panic reboot (panic=0) while debugging",
          "pstore/ramoops to persist the log across a warm reset",
          "kdump where memory allows",
        ],
      },
      {
        id: "lockdep",
        question: "The fix moves request_irq later, but now lockdep warns about a lock taken in both process and IRQ context. What is the issue?",
        keyPoints: [
          "A lock taken in the IRQ handler must be taken with interrupts disabled elsewhere (spin_lock_irqsave)",
          "Otherwise the IRQ can interrupt a holder on the same CPU and deadlock",
          "Lockdep reports this as an inconsistent lock state",
        ],
      },
    ],
    lessons: ["oops-analysis", "kernel-debugging-tracing", "platform-drivers"],
  },
  {
    slug: "perf-regression",
    title: "Throughput regressed 15 % after a release",
    category: "debugging",
    level: "senior",
    minutes: 20,
    prompt: `After a firmware/software release, a network appliance's throughput dropped about 15 % on one product line but not another. The release contains 140 commits including a toolchain update. Explain how you would find the cause, and how you would make sure this kind of regression is caught earlier.`,
    rubric: [
      { id: "confirm", label: "Confirms the regression is real: repeated runs, variance, controlled conditions (frequency governor, thermal, same traffic)", critical: true },
      { id: "bisect", label: "Bisects the 140 commits with an automated benchmark as the test (about 8 steps); treats the toolchain update as one candidate", critical: true },
      { id: "profile", label: "Profiles before/after: perf diff or flame graph comparison, plus counters (IPC, cache misses, branch misses)" },
      { id: "hypotheses", label: "Product-line difference as a clue: CPU type, cache size, memory, or a config option; tests that hypothesis" },
      { id: "prevent", label: "Prevention: performance tests in CI on representative hardware, with thresholds and stored baselines" },
    ],
    modelAnswer: `**1. Confirm and quantify.** Run old and new builds back to back several times on the same unit with the same traffic generator. Pin CPU frequency (performance governor), watch thermals, and report mean and spread. A 15 % shift with ±2 % noise is real; with ±10 % noise, fix the benchmark first.

**2. Use the clue.** Only one product line regressed, so list the differences: CPU microarchitecture, cache sizes, memory, kernel config, NIC driver. That narrows the hypotheses. A toolchain change affecting one CPU's instruction scheduling or a compiler flag would fit.

**3. Bisect.** 140 commits means about 8 builds with an automated benchmark as the good/bad test (\`git bisect run\`) and a threshold between the two distributions. If the toolchain update is one commit, it may be the culprit; then bisect compiler flags or compare hot functions' generated code.

**4. Profile both builds.** \`perf record -g\` on the same load, then \`perf diff\` or differential flame graphs to see which functions grew. Hardware counters (IPC, cache misses, branch misses) say *why*: more instructions, more misses, or worse branching. Disassemble the hot function in both versions if the compiler is suspected.

**5. Fix and verify** against the same benchmark, and explain the mechanism. "It went away" is not enough.

**6. Prevent.** Add a performance stage to CI on representative hardware for each product line, with stored baselines and a failure threshold above measured noise. Toolchain upgrades get their own performance gate before they land.`,
    pitfalls: [
      "Profiling only the new build (no baseline to compare)",
      "Comparing single runs with unknown variance",
      "Reverting the toolchain without finding the mechanism",
    ],
    followUps: [
      {
        id: "vm",
        question: "Hardware counters are unavailable (VM or locked-down part). What can you still do?",
        keyPoints: [
          "Software sampling (cpu-clock) still gives where time goes",
          "Instrumented timing of hot paths with a cycle counter or clock_gettime",
          "Compare instruction counts via binary analysis or emulation if needed",
        ],
      },
      {
        id: "framepointers",
        question: "Your perf call graphs show functions missing from the stacks. Why, and what fixes it?",
        keyPoints: [
          "Frame-pointer unwinding fails in code built without frame pointers (or leaf/inlined functions)",
          "Use --call-graph dwarf (or LBR where available) or build with -fno-omit-frame-pointer",
          "Inlined functions appear inside callers; use debug info to attribute",
        ],
      },
      {
        id: "littleslaw",
        question: "Throughput fell but CPU utilisation also fell. What does that suggest?",
        keyPoints: [
          "The bottleneck moved off-CPU: waiting on locks, I/O, interrupts, or queue depth",
          "Look at off-CPU profiles, lock contention, and queue occupancy (Little's law: L = λW)",
          "A configuration change (smaller buffers, fewer queues) is a likely cause",
        ],
      },
    ],
    lessons: ["performance-profiling", "debugging-methodology", "cpu-microarchitecture"],
  },

  // ─── Behavioural ───────────────────────────────────────────────────────────
  {
    slug: "hardest-bug-story",
    title: "Tell me about the hardest bug you fixed",
    category: "behavioural",
    level: "intermediate",
    minutes: 6,
    prompt: `"Tell me about the hardest bug you have tracked down." Answer out loud or in writing as you would in the interview: about 3 minutes spoken. Use a real bug of your own.`,
    rubric: [
      { id: "star", label: "Clear structure (situation, task, action, result) with the situation kept short", critical: true },
      { id: "technical", label: "Technically specific: symptoms, hypotheses, tools and evidence, not just 'we debugged it'", critical: true },
      { id: "ownership", label: "Your own actions and decisions are clear ('I'), with credit to others where due" },
      { id: "result", label: "Measurable result and impact (failure rate, customers, cost, schedule)" },
      { id: "learning", label: "What changed afterwards: process, test, or design improvement that prevents the class of bug" },
    ],
    modelAnswer: `A strong answer has this shape. Tell a real bug of your own in it; the content below is an illustration, not a story to borrow.

- **Situation (2 sentences):** "On a flight-control I/O board, we saw a corrupted sensor value about once per 40 hours of rig testing, three weeks before a qualification milestone."
- **Task:** "I owned the I/O firmware and was asked to find it or prove it was not software."
- **Actions (most of the time, specific):** "I built a rig to log every frame with timestamps, so we could catch it in 40 hours rather than waiting for symptoms. The bad values were always 0x0000 in one word. That pointed at a partial write, not a calculation error. I set a hardware watchpoint on the buffer and found the CPU never wrote zero there. So the writer was DMA. The DMA descriptor was refilled by an ISR that could preempt the main-loop code updating the same descriptor: a read-modify-write race."
- **Result:** "I fixed the ownership with a double-buffered descriptor and added a stress test that reproduced the race in 10 minutes. No recurrences in 2,000 rig hours, and we held the milestone."
- **Learning:** "I added a review checklist item for shared DMA descriptors and pushed for stress tests that interleave ISR and main-loop paths."

Interviewers probe the actions: be ready to go two levels deeper on any tool or hypothesis.`,
    pitfalls: [
      "Spending most of the time on the situation and little on what you did",
      "'We' throughout, so your contribution is invisible",
      "No result, or a result with no numbers",
    ],
    followUps: [
      {
        id: "wrong",
        question: "What hypothesis turned out wrong, and how did you rule it out?",
        keyPoints: [
          "Names a specific plausible hypothesis",
          "Describes the evidence or experiment that eliminated it",
          "Shows disciplined method rather than guessing",
        ],
      },
      {
        id: "again",
        question: "What would you do differently if you had to find it again?",
        keyPoints: [
          "A concrete improvement (earlier instrumentation, a different tool, asking for help sooner)",
          "Honest reflection, not 'nothing'",
          "Connects to how you work now",
        ],
      },
      {
        id: "pressure",
        question: "How did you handle the schedule pressure and keep stakeholders informed?",
        keyPoints: [
          "Regular, factual updates with what is known, unknown and next steps",
          "Set expectations rather than promising a date for an unknown bug",
          "Protected the investigation from churn",
        ],
      },
    ],
    lessons: ["senior-behavioural-interviews", "debugging-methodology"],
  },
  {
    slug: "safety-disagreement",
    title: "Disagreeing on a safety decision",
    category: "behavioural",
    level: "senior",
    minutes: 6,
    prompt: `"Tell me about a time you disagreed with a senior colleague or manager on a technical decision that affected safety or quality." Use a real situation of your own.`,
    rubric: [
      { id: "data", label: "Disagreement grounded in data and requirements, not opinion", critical: true },
      { id: "respect", label: "Handled respectfully: understood the other side's constraints (schedule, cost), sought their reasoning", critical: true },
      { id: "escalation", label: "Knew when and how to escalate through the proper channel, without going around people" },
      { id: "outcome", label: "Clear outcome, including commitment to the decision once made (disagree and commit) or how it was resolved" },
      { id: "relationship", label: "The working relationship survived or improved; shows reflection on what was learned" },
    ],
    modelAnswer: `A strong answer has this shape (use your own situation):

- **Situation:** the disagreement and why it mattered. "My lead wanted to waive a structural coverage gap in a DAL B module to meet a delivery date."
- **Your position, with evidence:** "The uncovered code was the fault-handling path for a sensor failure, exactly the code that runs when things go wrong. I showed the requirement it implemented and the hazard it mitigated."
- **Understanding the other side:** "I asked what was driving the date and learned the customer milestone was tied to a payment. I proposed a plan: targeted tests for that path in two days, and deferring two non-safety features instead."
- **Escalation, if needed, done properly:** "We agreed to bring both options to the programme manager together, rather than me going around my lead."
- **Outcome:** "We took the two-day plan. The new tests found a real defect in the recovery path, which strengthened the case for the process."
- **Reflection:** "I learned to bring an alternative plan, not just an objection."

Interviewers look for judgement (picking the right battles), evidence over rank, and that you can commit to a decision you argued against when it is not a safety issue.`,
    pitfalls: [
      "A story where you were simply right and the other person was foolish",
      "Escalating around your manager without telling them",
      "A disagreement with no stakes, chosen to look safe",
    ],
    followUps: [
      {
        id: "lost",
        question: "Tell me about a time you lost such an argument. What did you do then?",
        keyPoints: [
          "Accepted the decision and supported it fully (disagree and commit) when no safety line was crossed",
          "Recorded the risk so it could be revisited",
          "Shows maturity rather than resentment",
        ],
      },
      {
        id: "line",
        question: "Where is your line: when would you refuse to sign off?",
        keyPoints: [
          "When a safety requirement or certification obligation would knowingly be violated",
          "Uses formal channels (safety manager, independence of QA, problem reports)",
          "Distinguishes preference from obligation",
        ],
      },
      {
        id: "junior",
        question: "How do you make it safe for junior engineers to disagree with you?",
        keyPoints: [
          "Ask for dissent explicitly in reviews; reward people who find problems",
          "Respond to challenges with data, not rank",
          "Admit your own mistakes openly",
        ],
      },
    ],
    lessons: ["senior-behavioural-interviews"],
  },
  {
    slug: "influence-without-authority",
    title: "Driving a cross-team technical change",
    category: "behavioural",
    level: "staff",
    minutes: 8,
    prompt: `"Tell me about a technical change you drove across several teams that you did not manage." Staff and principal loops use this to test scope and influence. Use a real example of your own.`,
    rubric: [
      { id: "scope", label: "Scope beyond one team: several teams or the organisation, with a clear business or safety reason", critical: true },
      { id: "influence", label: "How you built agreement: understood each team's incentives, prototypes/data, written proposal, allies", critical: true },
      { id: "tradeoffs", label: "Trade-offs made and resistance handled; changed the plan based on feedback" },
      { id: "execution", label: "Made it stick: migration path, tooling, documentation, measured adoption" },
      { id: "impact", label: "Organisation-level impact with numbers (time saved, defects avoided, cost)" },
    ],
    modelAnswer: `A strong staff-level answer has this shape (use your own example):

- **Why it mattered:** "Five teams each had their own bootloader and update scheme. We had three field incidents in a year from inconsistent rollback behaviour, and each certification campaign re-verified the same logic five times."
- **Building the case:** "I wrote a two-page proposal with the incident data and the verification cost, and built a prototype on one product to show it fitted our smallest MCU."
- **Influence:** "I met each team lead to learn what they could not give up. One needed a custom recovery mode, so I made that an extension point rather than forcing their design. I recruited a respected engineer from the most sceptical team as co-owner."
- **Trade-offs:** "We dropped my preferred image format to keep compatibility with the factory tooling, which removed the biggest objection."
- **Execution:** "A migration guide, a shared test suite, and a phased plan: new products first, existing ones at their next major release."
- **Impact:** "Four of five product lines migrated within 18 months. Rollback incidents went to zero, and verification effort for update logic dropped by roughly half on the next certification."

Staff interviewers listen for leverage (many teams affected), judgement about what to standardise and what not, and that the change outlived your direct involvement.`,
    pitfalls: [
      "A project you were assigned and managed, rather than influence without authority",
      "No resistance or trade-offs, which makes it sound easy or untrue",
      "Impact described only as 'it went well'",
    ],
    followUps: [
      {
        id: "failed",
        question: "Tell me about a cross-team initiative of yours that failed. Why?",
        keyPoints: [
          "Honest account with a specific cause (timing, incentives, underestimating migration cost)",
          "What you learned and applied later",
          "No blame-shifting",
        ],
      },
      {
        id: "priorities",
        question: "How did you get teams to spend time on it against their own roadmaps?",
        keyPoints: [
          "Tied it to their goals (fewer incidents, less certification work), not yours",
          "Lowered adoption cost with tooling and doing some of the work yourself",
          "Secured management sponsorship where trade-offs needed authority",
        ],
      },
      {
        id: "measure",
        question: "How did you know it was worth it a year later?",
        keyPoints: [
          "Defined success metrics up front",
          "Tracked adoption and outcome metrics, not just activity",
          "Revisited and adjusted the design based on data",
        ],
      },
    ],
    lessons: ["senior-behavioural-interviews", "system-architecture-method"],
  },
];
