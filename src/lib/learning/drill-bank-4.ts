// Drill bank, part 4: behavioural (PW-31); memory, threads, architecture, real time, system design and debugging (PW-32).
// Every factual claim here is taught (with sources or verified code) in the lessons each drill links.
import type { Drill } from "./drills";

export const drillsPart4: Drill[] = [
  // ─── Behavioural ───────────────────────────────────────────────────────────
  {
    slug: "mistake-and-learning",
    title: "A mistake that reached someone else",
    category: "behavioural",
    level: "advanced",
    minutes: 6,
    prompt: `"Tell me about a mistake of yours that had real consequences." Answer as you would in the interview, about 3 minutes spoken. Use a real mistake of your own; a disguised success is a non-answer.`,
    rubric: [
      { id: "real", label: "A real mistake with a real consequence (field issue, lost time, a wrong decision), stated plainly", critical: true },
      { id: "own", label: "Owns it: 'I decided', 'I missed', without blaming the schedule, the tools or a colleague", critical: true },
      { id: "response", label: "What you did first: told the people affected, limited the damage, then looked for the cause" },
      { id: "change", label: "A lasting change that catches the same class of mistake (test, check, review rule), not only 'I am more careful'" },
      { id: "balance", label: "Little time on the background, most of it on the response and the change" },
    ],
    modelAnswer: `A strong answer has this shape. The content is an illustration; tell your own.

- **Situation and mistake (short):** "I released a motor-controller update after testing it on the current board revision only. About 200 units in the field had the previous revision, with a different current-sense gain."
- **Consequence:** "Those units tripped their overcurrent limit at start-up. A customer's line stood still for half a day."
- **First response:** "I told the customer contact and my lead within the hour, with what I knew and what I didn't. We rolled those units back the same evening with the previous image."
- **Cause, owned:** "The release notes listed both revisions. I had read them and assumed that the gain was calibrated at run time. I didn't check."
- **Change:** "The bootloader now refuses an image whose manifest doesn't list the board revision, and the release test runs on every supported revision. That check has since stopped two wrong images before release."
- **Learning:** "I write down assumptions about hardware in the review, because the ones I don't write down are the ones nobody can question."

Interviewers listen for whether the mistake is real, whether you told people early, and whether the fix protects others from the same mistake.`,
    pitfalls: [
      "A humblebrag ('I work too hard') or a mistake with no consequence",
      "Explaining at length why it was understandable",
      "Ending at the fix, with nothing that prevents the next one",
    ],
    followUps: [
      {
        id: "tell",
        question: "How did you decide whom to tell, and when?",
        keyPoints: [
          "Early, before having the full explanation, starting with whoever could be harmed",
          "Separated what was known, what was suspected and when the next update would come",
          "Did not wait to be asked",
        ],
      },
      {
        id: "team",
        question: "If a colleague made the same mistake today, what would you do?",
        keyPoints: [
          "Treat it as a gap in the process first: why was it possible?",
          "Private, specific feedback; no blame in public",
          "Blameless review with an action that has an owner and a date",
        ],
      },
      {
        id: "pattern",
        question: "What feedback have you heard more than once about yourself?",
        keyPoints: [
          "A real pattern, linked to the story if it fits",
          "What you do about it now, with an example",
          "How you know whether it is improving",
        ],
      },
    ],
    lessons: ["senior-behavioural-interviews"],
  },
  {
    slug: "undefined-problem",
    title: "A problem nobody owned",
    category: "behavioural",
    level: "senior",
    minutes: 7,
    prompt: `"Describe a problem with no clear owner or definition. What did you do?" Answer as you would in the interview, with a real example of your own.`,
    rubric: [
      { id: "ambiguity", label: "The problem really was undefined: conflicting symptoms, no owner or no agreed goal", critical: true },
      { id: "frame", label: "How you turned it into a defined problem: a measurement, a written problem statement, a boundary", critical: true },
      { id: "decide", label: "Decisions made with incomplete information, and what would have changed your mind" },
      { id: "align", label: "Got agreement on ownership and priority instead of quietly doing everything yourself" },
      { id: "result", label: "Measured outcome, including who owns it now" },
    ],
    modelAnswer: `A strong answer has this shape. The content is an illustration; tell your own.

- **Situation:** "Our gateway 'sometimes felt slow' to customers. The network, application and platform teams each had data showing that it wasn't them."
- **Framing:** "I took a week to define it. I wrote one page: which operation, measured where, and what counts as slow. I added timestamps at four hand-over points, so for the first time all three teams looked at the same number."
- **Decision under uncertainty:** "After three days, 80 % of the slow cases had their delay in the platform queue, from 30 samples. That was enough to start there. I wrote down that if the share fell below half after 200 samples, we would stop and look again."
- **Alignment:** "I proposed that the platform team should own the metric, not only the fix, and agreed with the other two leads what they would stop investigating."
- **Result:** "The 99th percentile fell from 900 ms to 140 ms in six weeks. The metric is on the platform team's dashboard, with an alert, and I'm no longer needed for it."

At senior level the interviewer checks that you can turn a complaint into a problem somebody can solve. At staff level they also ask why this problem deserved the time.`,
    pitfalls: [
      "A hard but well-defined task, which shows skill but not handling of ambiguity",
      "Waiting for someone to define it, or starting to build before anyone agreed on the problem",
      "No hand-over: you are still the only one who can look after it",
    ],
    followUps: [
      {
        id: "wrongframe",
        question: "What if your framing had been wrong? How would you have noticed?",
        keyPoints: [
          "Named a result in advance that would contradict it",
          "Checked early with cheap data, before the expensive work",
          "An example of adjusting the framing",
        ],
      },
      {
        id: "notworth",
        question: "How did you decide that this was worth your time compared with your planned work?",
        keyPoints: [
          "Estimated the cost of leaving it (customers, hours, risk)",
          "Limited the investigation in time before asking for more",
          "Agreed the trade-off with your manager instead of absorbing it silently",
        ],
      },
      {
        id: "others",
        question: "One of the teams disagreed that it was their problem. What did you do?",
        keyPoints: [
          "Asked what evidence would convince them, and collected it with them",
          "Kept to shared data and the customer's view, not fault",
          "Escalated together, with both views written down, if it stayed open",
        ],
      },
    ],
    lessons: ["senior-behavioural-interviews", "debugging-methodology"],
  },
  // ─── Memory debugging ──────────────────────────────────────────────────────
  {
    slug: "asan-report-triage",
    title: "Read an AddressSanitizer report",
    category: "memory-debugging",
    level: "foundation",
    minutes: 8,
    prompt: `A unit test of a gateway's session code stops with this report (addresses shortened, library frames removed):

\`\`\`text
ERROR: AddressSanitizer: heap-use-after-free on address 0x503000000044
READ of size 16 at 0x503000000044 thread T0
    #1 in memcmp
    #3 in session_auth session.c:11
    #4 in main test_session.c:17

0x503000000044 is located 4 bytes inside of 20-byte region [0x503000000040,0x503000000054)
freed by thread T0 here:
    #0 in free
    #1 in session_close session.c:8
    #2 in main test_session.c:16

previously allocated by thread T0 here:
    #0 in calloc
    #1 in main test_session.c:15
\`\`\`

\`\`\`c
struct session { uint32_t id; uint8_t key[16]; };
struct session *current_session;
\`\`\`

The device in the field "sometimes accepts an old key". Explain what each part of the report says, which field is being read, why the product usually doesn't crash, and how you would fix it.`,
    rubric: [
      { id: "kind", label: "Heap use-after-free: a 16-byte read, after session_close() freed the block", critical: true },
      { id: "stacks", label: "Uses all three stacks: the bad access, the free and the allocation" },
      { id: "field", label: "4 bytes into the 20-byte block is key, so memcmp compares against freed memory" },
      { id: "whysilent", label: "Without ASan, freed memory often still holds the old bytes, so it 'works', and that explains the accepted old key" },
      { id: "fix", label: "Fixes the lifetime: clear the pointer on close and reject authentication without a session, plus a regression test", critical: true },
    ],
    modelAnswer: `**Reading it from the top**

- **What:** a use-after-free. \`session_auth()\` at line 11 *read* 16 bytes through \`memcmp\`.
- **Where:** 4 bytes inside a 20-byte block. \`struct session\` is 4 + 16 bytes, so offset 4 is \`key\`.
- **Who freed it:** \`session_close()\` at line 8. **Who allocated it:** the test, at line 15.

So the code closes the session and then authenticates against it. The pointer \`current_session\` is global, and nobody cleared it.

**Why the product doesn't crash:** \`free()\` gives the block back to the allocator, but the memory stays mapped and usually keeps most of its old content until it is reused. The stale key is still there, so the old key is accepted. Once the block is reused, the comparison reads somebody else's data. It is a security bug, not only a crash risk.

**Fix the lifetime, not the symptom:**

\`\`\`c
void session_close(void) {
    if (current_session) {
        secure_wipe(current_session->key, sizeof current_session->key);
        free(current_session);
        current_session = NULL;
    }
}

bool session_auth(const uint8_t *key) {
    return current_session && key_equal(current_session->key, key, 16);
}
\`\`\`

\`secure_wipe()\` is a wipe the compiler can't remove, and \`key_equal()\` takes constant time. If other code keeps copies of the pointer, setting this one to NULL is not enough: give the session one owner, or a reference count. Keep the failing test in CI, with ASan on.`,
    pitfalls: [
      "Calling it a buffer overflow because the report mentions an offset inside a region",
      "Fixing it by skipping the free, which turns it into a leak",
      "Assuming that code which never crashed in the field has no memory error",
    ],
    followUps: [
      {
        id: "limits",
        question: "The ASan run is clean on the whole test suite. What does that not prove?",
        keyPoints: [
          "It only checks the code paths and inputs that ran; fuzzing reaches more",
          "Host builds don't model DMA, peripherals or the target's memory map",
        ],
      },
      {
        id: "norebuild",
        question: "You can't rebuild the binary. What now?",
        keyPoints: [
          "Valgrind Memcheck works on the unmodified binary and reports the invalid read and the free",
          "It is typically 10 to 50 times slower",
        ],
      },
      {
        id: "target",
        question: "How would you look for this on a microcontroller with a small heap?",
        keyPoints: [
          "Run the same logic on the host under ASan first",
          "Guard words around blocks, and a pattern written on free so stale reads show up",
          "Or remove the problem: static pools, no heap after initialisation",
        ],
      },
    ],
    lessons: ["memory-corruption-debugging"],
  },
  {
    slug: "contiguous-alloc-fails",
    title: "Plenty of memory free, and the allocation fails",
    category: "memory-debugging",
    level: "senior",
    minutes: 12,
    prompt: `A video gateway (512 MiB RAM, 4 KiB pages, no swap, no IOMMU) records without trouble for ten days. Then starting a recording fails: the capture driver's \`dma_alloc_coherent()\` for a 4 MiB buffer returns NULL. From the unit:

\`\`\`text
MemFree:          157728 kB
MemAvailable:     184320 kB
CmaTotal:              0 kB

$ cat /proc/buddyinfo      (free blocks of 2^0, 2^1, ... 2^10 pages)
Node 0, zone    DMA32   9120   6210   2801    640     88      5      0      0      0      0      0
\`\`\`

The driver allocates the buffer at every start of recording and frees it at every stop. A colleague proposes a nightly reboot; another proposes \`echo 3 > /proc/sys/vm/drop_caches\`. What is wrong, how do the numbers prove it, and what do you change?`,
    rubric: [
      { id: "frag", label: "Physical fragmentation, not lack of memory: a 4 MiB contiguous block is needed", critical: true },
      { id: "order", label: "Reads buddyinfo: 4 MiB = 1024 pages = order 10; the largest free block is order 5 = 128 KiB" },
      { id: "cma", label: "Reserves a CMA region sized for the buffers (device tree or cma=), noting that CmaTotal is 0 today", critical: true },
      { id: "once", label: "Allocates once, at probe, and reuses the buffer instead of allocating per recording" },
      { id: "reject", label: "Explains why dropping caches or rebooting only hides it" },
      { id: "verify", label: "Verifies with an aged, fragmented system, not with a fresh boot" },
    ],
    modelAnswer: `**Diagnosis: fragmentation.** \`dma_alloc_coherent()\` without an IOMMU needs *physically contiguous* memory. 4 MiB is 1024 pages, an order-10 block. In \`buddyinfo\` the free memory is there (the columns add up to about 154 MiB), but in small pieces: the largest block is order 5, 32 pages, 128 KiB. Orders 6 to 10 are all zero. No amount of "free" memory in that shape satisfies the request.

It takes ten days because a freshly booted system has large blocks, and normal use splits and scatters them.

**Fix, in order:**

1. **Reserve contiguous memory with CMA.** \`CmaTotal\` is 0, so nothing is reserved. A \`linux,cma\` or per-device pool in \`reserved-memory\`, sized for all capture buffers plus margin, guarantees the range. It is not wasted: while the driver doesn't need it, the kernel lends it to movable pages.
2. **Allocate once, at probe**, and reuse the buffer. CMA allocation has to migrate pages, so it can be slow, and it can fail if something has pinned pages in the region.
3. If the capture block supports **scatter-gather**, use it and drop the need for contiguity.

**The two proposals.** Dropping caches frees page-cache pages wherever they happen to be, so it may or may not join up a 4 MiB block, and it costs I/O. A nightly reboot resets the clock, but the failure is still in the product and comes back earlier under heavier use.

**Verify** on an aged system: run for days, or fragment memory on purpose, then start and stop recording while watching \`buddyinfo\` and \`CmaFree\`.`,
    pitfalls: [
      "Looking for a leak because it takes ten days, although 154 MiB is free",
      "Using vmalloc(): the pages are scattered, so a device without an IOMMU can't use them",
      "Testing the fix on a freshly booted board, where the old code works too",
    ],
    followUps: [
      {
        id: "leak",
        question: "How would the numbers look if it were a leak instead?",
        keyPoints: [
          "MemAvailable falling steadily over days, not only the high-order columns",
          "Growth in anonymous memory of one process, or in one slab cache in /proc/slabinfo",
          "Without swap it ends with the OOM killer, possibly killing the wrong process",
        ],
      },
      {
        id: "iommu",
        question: "The next SoC has an IOMMU in front of the capture block. What changes?",
        keyPoints: [
          "Scattered pages can be mapped as one contiguous DMA address range",
          "CMA matters much less; allocation no longer depends on order-10 blocks",
          "Keep allocating at probe: mapping costs time too",
        ],
      },
      {
        id: "direct",
        question: "Before the failure, starting a recording sometimes took over a second. Why?",
        keyPoints: [
          "The allocation triggers reclaim and compaction in the calling task",
          "Compaction moves movable pages to build a large block, which takes time",
        ],
      },
    ],
    lessons: ["linux-virtual-memory", "memory-for-drivers"],
  },
  // ─── Multithreading ────────────────────────────────────────────────────────
  {
    slug: "hung-process-backtraces",
    title: "A daemon hangs: read the backtraces",
    category: "multithreading",
    level: "intermediate",
    minutes: 9,
    prompt: `A configuration daemon stops answering about once a week. It uses 0 % CPU. Attached with GDB (abridged):

\`\`\`text
(gdb) thread apply all bt
Thread 3 (LWP 29611):
#3  ___pthread_mutex_lock (mutex=<log_lock>)
#4  log_event (m="a") at daemon.c:5
#5  config_set (v=1) at daemon.c:6
#6  net_thread () at daemon.c:9
Thread 2 (LWP 29612):
#3  ___pthread_mutex_lock (mutex=<cfg_lock>)
#4  config_get () at daemon.c:7
#5  log_rotate () at daemon.c:8
#6  log_thread () at daemon.c:10
(gdb) print cfg_lock.__data.__owner
$1 = 29611
(gdb) print log_lock.__data.__owner
$2 = 29612
\`\`\`

Prove what happened, propose a fix, and say how you would have found this before release.`,
    rubric: [
      { id: "deadlock", label: "Deadlock: both threads blocked in a lock call, 0 % CPU", critical: true },
      { id: "cycle", label: "Proves the cycle from owners: 29611 holds cfg and wants log, 29612 holds log and wants cfg", critical: true },
      { id: "rootcause", label: "Names the cause: opposite lock orders, created by calling other modules while holding a lock" },
      { id: "fix", label: "A fix that removes the cycle: don't log or read config while holding the lock, or one global order" },
      { id: "prevent", label: "ThreadSanitizer or lockdep reports the inversion even in runs that don't hang" },
    ],
    modelAnswer: `**Classify first.** Every thread is blocked in \`pthread_mutex_lock\` and the process uses no CPU. That is a deadlock. A livelock would burn CPU, and a lost wakeup would show a thread waiting for a condition, not for a mutex.

**Prove the cycle:**

| Thread | Holds (owner field) | Waits for (backtrace) |
|---|---|---|
| 29611, network | \`cfg_lock\` | \`log_lock\`, in \`log_event()\` |
| 29612, logger | \`log_lock\` | \`cfg_lock\`, in \`config_get()\` |

\`config_set()\` logs while it holds the config lock. \`log_rotate()\` reads the configuration while it holds the log lock. Each is reasonable alone, and together they take the locks in opposite orders. It needs both to overlap within microseconds, hence once a week.

**Fix.** Best: never call another module with a lock held.

\`\`\`c
void config_set(int v) {
    pthread_mutex_lock(&cfg_lock);
    int old = config.value;
    config.value = v;
    pthread_mutex_unlock(&cfg_lock);
    log_event(old != v ? "config changed" : "config unchanged");   /* after the unlock */
}

void log_rotate(void) {
    int limit = config_get();                                       /* before taking log_lock */
    pthread_mutex_lock(&log_lock);
    rotate_locked(limit);
    pthread_mutex_unlock(&log_lock);
}
\`\`\`

Either change alone breaks the cycle; make both. If nesting can't be avoided, document one global order and follow it everywhere.

**Find it earlier.** ThreadSanitizer records the order in which locks are taken and reports \`lock-order-inversion (potential deadlock)\` even if the two paths never overlapped in that run. In the kernel, lockdep does the same. Run CI with them.`,
    pitfalls: [
      "Replacing the mutexes with recursive ones: there are two threads, so it changes nothing",
      "Using trylock with an immediate retry, which can turn the deadlock into a livelock",
      "Restarting the daemon from a watchdog and closing the ticket",
    ],
    followUps: [
      {
        id: "inversion",
        question: "On an RTOS, a high-priority task waits 200 ms for a mutex that is held for 50 µs. Is that a deadlock?",
        keyPoints: [
          "No, it ends: priority inversion, with a medium-priority task pre-empting the holder",
          "Use a mutex with priority inheritance, not a binary semaphore",
        ],
      },
      {
        id: "irq",
        question: "In a kernel driver, one CPU hangs in spin_lock() inside an interrupt handler. What is the likely cause?",
        keyPoints: [
          "Process context on the same CPU held the lock with interrupts enabled",
          "Use spin_lock_irqsave() in process context",
          "Lockdep reports it as an inconsistent lock state",
        ],
      },
      {
        id: "timeout",
        question: "Would a timeout on every lock be a good fix?",
        keyPoints: [
          "It limits the damage, but only with a defined failure response",
          "It doesn't remove the cycle, so the lock order still has to be fixed",
          "Reasonable as an extra layer in safety code",
        ],
      },
    ],
    lessons: ["concurrency-bug-debugging", "priority-inversion", "kernel-locking"],
  },
  {
    slug: "timestamp-goes-back",
    title: "Time jumps backwards by 65 ms",
    category: "multithreading",
    level: "advanced",
    minutes: 12,
    prompt: `A Cortex-M4 data logger builds a 64-bit microsecond timestamp from a 16-bit timer at 1 MHz and an overflow count kept by the timer's update interrupt:

\`\`\`c
static volatile uint32_t ovf;

void TIM3_IRQHandler(void)
{
    TIM3->SR = ~TIM_SR_UIF;
    ovf++;
}

uint64_t now_us(void)
{
    uint32_t hi = ovf;
    uint32_t lo = TIM3->CNT;
    return ((uint64_t)hi << 16) | lo;
}
\`\`\`

Three consecutive log entries, about 15 µs apart:

\`\`\`text
19136511
19070979
19136540
\`\`\`

1. Explain the middle value exactly.
2. Fix \`now_us()\` for callers in task context.
3. It is also called from a high-priority capture interrupt, and with interrupts disabled. Is your fix still right there?`,
    rubric: [
      { id: "race", label: "The counter wrapped between the two reads: old hi with a new, small lo", critical: true },
      { id: "numbers", label: "Shows it with the numbers: 19136511 = 291·65536 + 65535 and 19070979 = 291·65536 + 3" },
      { id: "retry", label: "Reads high, low, high again and retries if the count changed" },
      { id: "masked", label: "Sees that the retry fails when the overflow interrupt can't run, because ovf is stale both times", critical: true },
      { id: "flag", label: "Checks the pending flag (UIF) with interrupts masked, adds one and re-reads the counter" },
      { id: "test", label: "Tests by forcing the wrap into the window, and checks that time never decreases" },
    ],
    modelAnswer: `**1. The numbers.** 19136511 = 291 × 65536 + 65535: the counter was at its last value. 19070979 = 291 × 65536 + 3. The code read \`ovf\` = 291, then the timer wrapped, the interrupt ran, and \`CNT\` was already 3. The old high part and the new low part give a time 65.5 ms in the past. The next entry, 292 × 65536 + 28, is right again.

\`volatile\` doesn't help. Each read is fine; the *pair* isn't consistent.

**2. In task context,** read high, low, high, and retry:

\`\`\`c
uint32_t hi, lo;
do {
    hi = ovf;
    lo = TIM3->CNT;
} while (hi != ovf);
\`\`\`

**3. No, not there.** If the caller has a higher priority than the timer interrupt, or runs with interrupts masked, \`TIM3_IRQHandler\` can't run. \`ovf\` stays at its old value on both reads, the loop exits at once, and the result is still 65.5 ms too small. The hardware knows better: the update flag is pending.

\`\`\`c
uint64_t now_us(void)
{
    uint32_t primask = __get_PRIMASK();
    __disable_irq();
    uint32_t hi = ovf;
    uint32_t lo = TIM3->CNT;
    if (TIM3->SR & TIM_SR_UIF) {   /* wrapped, but not counted yet */
        hi++;
        lo = TIM3->CNT;            /* read again: certainly after the wrap */
    }
    __set_PRIMASK(primask);
    return ((uint64_t)hi << 16) | lo;
}
\`\`\`

Reading \`lo\` again matters. The wrap may have happened between reading \`CNT\` and checking the flag, and then the first \`lo\` is still a value from before the wrap.

This works in every context, as long as the overflow interrupt is never delayed by a whole period (65.5 ms). A second missed wrap can't be seen.

**Test it** on the host with a model of the timer that places the wrap at every step between the reads, and keep a "time never decreases" check in test builds.`,
    pitfalls: [
      "Adding volatile, or making ovf atomic: neither makes the pair consistent",
      "Swapping the two reads: the error becomes a jump forwards instead",
      "Fixing the task-context case only and declaring it done",
    ],
    followUps: [
      {
        id: "hw",
        question: "How would you avoid the problem in the next design?",
        keyPoints: [
          "Use a 32-bit timer: at 1 MHz it wraps after 71.6 minutes, so the window is hit far less often, but it still exists",
          "Chain two timers, or use a 64-bit counter if the chip has one",
          "Keep the software extension correct anyway",
        ],
      },
      {
        id: "a53",
        question: "The same 64-bit value is now kept in RAM and read by another core. What else can go wrong?",
        keyPoints: [
          "On a 32-bit core, a 64-bit load can be torn into two accesses",
          "Use a sequence counter, a lock or an atomic 64-bit type, with the right memory ordering",
        ],
      },
      {
        id: "rate",
        question: "The jump appears once a day. How do you show in an hour that it is fixed?",
        keyPoints: [
          "Widen the window with an injected delay between the reads until the bug appears within seconds",
          "Then run the fix against that amplified test",
        ],
      },
    ],
    lessons: ["concurrency-bug-debugging", "nvic-and-isrs"],
  },
  // ─── Architecture ──────────────────────────────────────────────────────────
  {
    slug: "gic-interrupt-wiring",
    title: "Two interrupts wired wrongly",
    category: "architecture",
    level: "intermediate",
    minutes: 10,
    prompt: `On a new Arm64 board with a GICv3, two devices misbehave.

**Device A, a DMA engine.** The SoC manual lists "DMA done: INTID 88, level, active high". The device tree says:

\`\`\`dts
interrupts = <GIC_SPI 88 IRQ_TYPE_LEVEL_HIGH>;
\`\`\`

The driver probes, but its interrupt count in \`/proc/interrupts\` stays at 0. A GIC dump shows INTID 88 pending.

**Device B, a sensor hub.** It holds its line high until all its status bits have been read:

\`\`\`dts
interrupts = <GIC_SPI 41 IRQ_TYPE_EDGE_RISING>;
\`\`\`

It works for hours, then stops. The hub's status register shows two events waiting.

Explain both faults and give the corrected lines. Then walk through one interrupt of device A, from the wire to end-of-interrupt.`,
    rubric: [
      { id: "offset", label: "A: the SPI cell is the SPI number, so INTID 88 is SPI 56; the driver listens on INTID 120", critical: true },
      { id: "edge", label: "B: a level output configured as edge; a second event while the line is high makes no new edge", critical: true },
      { id: "path", label: "Names the path: distributor, redistributor, CPU interface" },
      { id: "ack", label: "Acknowledge with ICC_IAR1_EL1, clear the cause in the device, then ICC_EOIR1_EL1, in that order" },
      { id: "handler", label: "B also needs the handler to clear every status bit, or the level interrupt fires again at once" },
    ],
    modelAnswer: `**Device A: off by 32.** The number in a \`GIC_SPI\` cell is the *SPI number*, and SPIs start at INTID 32. INTID 88 is SPI 56. The device tree above makes the driver listen on 32 + 88 = INTID 120, while the hardware raises 88, which stays pending because nobody enabled it.

\`\`\`dts
interrupts = <GIC_SPI 56 IRQ_TYPE_LEVEL_HIGH>;
\`\`\`

**Device B: edge instead of level.** The hub keeps its line high while anything is waiting. If a second event arrives before the handler has read the first, the line never goes low, so there is no new rising edge and no new interrupt. The hub waits to be read, and the driver waits for an interrupt.

\`\`\`dts
interrupts = <GIC_SPI 41 IRQ_TYPE_LEVEL_HIGH>;
\`\`\`

With a level interrupt, anything left over raises the interrupt again by itself.

**One interrupt of device A:**

1. The DMA engine raises its line, and INTID 88 becomes pending in the **distributor** (GICD).
2. It is enabled, so the distributor sends it to the **redistributor** of the CPU named in \`GICD_IROUTER88\`.
3. The **CPU interface** signals the CPU if the priority beats \`ICC_PMR_EL1\` and the running priority.
4. The handler reads \`ICC_IAR1_EL1\` and gets 88: pending becomes active. A value of 1023 means spurious.
5. The driver **clears the cause in the device**, so the line drops.
6. The handler writes 88 to \`ICC_EOIR1_EL1\`: priority drop and deactivation.

If step 5 comes after step 6, or its write hasn't reached the device yet, the line is still high and the interrupt is taken again for nothing.`,
    pitfalls: [
      "Concluding from the zero count that the DMA engine is broken, although the dump shows INTID 88 pending",
      "Polling the hub from a timer to hide the lost edge",
      "Changing device B to level without clearing all status bits: an interrupt storm",
    ],
    followUps: [
      {
        id: "acpi",
        question: "The same SoC boots with ACPI on a server board. Which number goes into the Interrupt() resource?",
        keyPoints: [
          "88: ACPI's Interrupt() on Arm takes the GIC INTID directly",
          "Copying the device tree number would be off by 32 the other way",
        ],
      },
      {
        id: "never",
        question: "On another board, one CPU never takes any interrupt, although they are pending. What do you check?",
        keyPoints: [
          "GICR_WAKER: the redistributor of that CPU is still asleep",
          "ICC_IGRPEN1_EL1 not set, priority mask ICC_PMR_EL1 too strict, or the wrong interrupt group",
        ],
      },
      {
        id: "msi",
        question: "How does an MSI from a PCIe device reach the same CPU?",
        keyPoints: [
          "A write of the EventID to GITS_TRANSLATER, with a DeviceID derived from the Requester ID",
          "The ITS translates it into an LPI and a target redistributor",
          "LPIs are edge-like and have no active state",
        ],
      },
    ],
    lessons: ["gic-interrupt-controller", "uefi-acpi-platform-firmware"],
  },
  {
    slug: "posted-write-surprises",
    title: "Three bugs from one interconnect",
    category: "architecture",
    level: "advanced",
    minutes: 12,
    prompt: `A Cortex-A SoC has its peripherals on APB, behind an AXI interconnect and a bridge that acknowledges writes early. The bring-up list has three open bugs:

1. The timer interrupt handler runs **twice** for every tick. The second time, the status register reads 0.
2. A PHY needs its reset bit held for at least 10 µs. The driver writes the bit, calls \`udelay(10)\` and clears it. A scope shows the reset asserted for **6 to 10 µs**.
3. After a power-management change, the board crashes with an **asynchronous SError**. The logged PC points at an innocent \`memcpy\`. It started when the audio block's clock was gated earlier.

Explain the common mechanism, then the fix for each. Why isn't a barrier enough for the first two?`,
    rubric: [
      { id: "posted", label: "Posted writes: the CPU continues before the write has reached the peripheral", critical: true },
      { id: "readback", label: "Reads back from the same device, before leaving the handler and before the delay", critical: true },
      { id: "barrier", label: "A DSB waits for the response, and the bridge sent that early; only a read from the device proves arrival" },
      { id: "serror", label: "Bug 3: a posted write to the unclocked block fails later, so the PC is unrelated to the cause" },
      { id: "find", label: "Finds the culprit of bug 3 from accesses to the audio block after its clock is gated, and fixes the ordering or references" },
      { id: "cost", label: "Knows the price: a device read crosses the interconnect and costs hundreds of cycles, so use it where it matters" },
    ],
    modelAnswer: `**Mechanism.** A write to a peripheral travels through the interconnect and a bridge. The bridge acknowledges it early (a *posted* write), so the CPU moves on while the write is still on its way. Reads are different: they can't return until the device has answered, and they can't overtake an earlier write to the same device on the same path.

**1. The handler runs twice.** It clears the flag and returns. The clear is still in flight, the line is still high, and the GIC delivers the interrupt again. By then the clear has landed, so the status reads 0. Fix: read back.

\`\`\`c
writel(status, base + TIMER_STATUS);     /* write-1-to-clear */
(void)readl(base + TIMER_STATUS);        /* the clear has now reached the timer */
\`\`\`

**2. The reset is too short.** \`udelay()\` starts when the CPU has *issued* the write, not when the bit has changed. The later write that clears the bit may have a shorter journey, so up to 4 µs are lost. Fix: write, **read back**, then delay, then clear.

**3. The SError.** A write to a block whose clock is off gets an error response, but the CPU has already gone on. The error arrives later as an asynchronous SError, so the logged PC only says where the CPU was at that moment. Look for accesses to the audio block after its clock was gated: a late register write in the suspend path, or an interrupt handler still running. Turn the clock off after the last access, and hold a clock or runtime-PM reference around every access. To narrow it down, read back after each suspect write: a failing *read* gives a synchronous abort at the guilty instruction.

**Why not a barrier?** \`DSB\` waits until the write has been *acknowledged*. The bridge acknowledges early, so \`DSB\` completes while the write may still be in the bridge. A barrier orders the CPU's accesses; a read from the device proves arrival.

**Cost.** A register read can take a few hundred nanoseconds on such an SoC. Use it where arrival matters, not after every write.`,
    pitfalls: [
      "Adding a longer delay for bug 2 without knowing how late the write lands",
      "Treating the PC of an asynchronous SError as the faulting instruction",
      "Reading back from a different device, which may use a different path",
    ],
    followUps: [
      {
        id: "cortexm",
        question: "What do bugs 1 and 3 look like on a Cortex-M?",
        keyPoints: [
          "The same double interrupt: read back or use a DSB before leaving the ISR",
          "An imprecise BusFault: no valid fault address, and the stacked PC is not the culprit",
          "Disabling the write buffer (DISDEFWBUF on M3/M4) makes it precise while debugging",
        ],
      },
      {
        id: "dma",
        question: "Why does writel() before starting a DMA not have this problem with the descriptor in memory?",
        keyPoints: [
          "writel() contains a barrier that makes earlier memory writes visible before the register write",
          "With writel_relaxed() you would need the barrier yourself",
        ],
      },
      {
        id: "qos",
        question: "The display flickers when the CPU runs a memory benchmark. Which part of the interconnect do you look at?",
        keyPoints: [
          "Quality of service: the display underruns because it waits for memory",
          "Priority or bandwidth regulation settings of the interconnect and memory controller",
        ],
      },
    ],
    lessons: ["amba-interconnect", "memory-map-and-buses", "gic-interrupt-controller"],
  },
  // ─── Real-time scheduling ──────────────────────────────────────────────────
  {
    slug: "rt-loop-code-review",
    title: "Review a 1 kHz control loop on Linux",
    category: "rt-scheduling",
    level: "intermediate",
    minutes: 10,
    prompt: `This thread should run a control step every millisecond at real-time priority on a PREEMPT_RT kernel. It drifts, it is sometimes milliseconds late, and \`ps\` shows that it runs with the normal scheduling policy. Review it:

\`\`\`c
static void *control(void *arg)
{
    struct timespec ts = { 0, 1000000 };            /* 1 ms */
    for (;;) {
        double *sample = malloc(8 * sizeof(double));
        read_sensors(sample);
        write_actuators(compute(sample));
        printf("step done\\n");
        free(sample);
        nanosleep(&ts, NULL);
    }
}

int main(void)
{
    pthread_attr_t attr;
    struct sched_param sp = { .sched_priority = 80 };
    pthread_t t;

    pthread_attr_init(&attr);
    pthread_attr_setschedpolicy(&attr, SCHED_FIFO);
    pthread_attr_setschedparam(&attr, &sp);
    pthread_create(&t, &attr, control, NULL);
    pthread_join(t, NULL);
}
\`\`\``,
    rubric: [
      { id: "inherit", label: "PTHREAD_EXPLICIT_SCHED is missing, so the attributes are silently ignored", critical: true },
      { id: "absolute", label: "Relative sleep drifts: sleep to an absolute time with clock_nanosleep(TIMER_ABSTIME)", critical: true },
      { id: "nonrt", label: "malloc and printf in the loop can block or fault: move them out" },
      { id: "mlock", label: "mlockall() and pre-faulted stack and buffers, so the loop takes no page faults" },
      { id: "errors", label: "Checks the return value of pthread_create(): SCHED_FIFO needs CAP_SYS_NICE or an rtprio limit" },
      { id: "measure", label: "Records the worst wake-up latency instead of printing every step" },
    ],
    modelAnswer: `**Why the policy is wrong.** By default a new thread *inherits* the creator's scheduling and ignores the attributes, without an error. It needs \`pthread_attr_setinheritsched(&attr, PTHREAD_EXPLICIT_SCHED)\`. After that, \`pthread_create()\` can fail with \`EPERM\` if the process has no \`CAP_SYS_NICE\` or \`rtprio\` limit, so its return value must be checked.

**Why it drifts.** \`nanosleep(1 ms)\` starts counting after the work and the previous lateness, so the period is 1 ms *plus* both. Sleep to an absolute time instead.

**Why it is sometimes late.** \`malloc()\` can take a lock or fault in a new page. \`printf()\` can block on a file or terminal. Memory that isn't locked can fault, at worst with a read from storage.

\`\`\`c
static void *control(void *arg)
{
    static double sample[8];
    struct timespec next, now;
    long worst = 0;

    clock_gettime(CLOCK_MONOTONIC, &next);
    for (;;) {
        timespec_add_ns(&next, 1000000);
        clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &next, NULL);
        clock_gettime(CLOCK_MONOTONIC, &now);
        long late = diff_ns(&now, &next);
        if (late > worst)
            worst = late;               /* read by a normal thread for logging */
        read_sensors(sample);
        write_actuators(compute(sample));
    }
}
\`\`\`

In \`main()\`: \`mlockall(MCL_CURRENT | MCL_FUTURE)\` first, then explicit scheduling, then create the thread and check the result. \`worst\` must be an atomic if another thread reads it. Log data goes through a lock-free queue to a normal-priority thread, and any mutex shared with that thread needs priority inheritance.

**Then measure** for hours under realistic load, and judge the maximum, not the average.`,
    pitfalls: [
      "Raising the priority to 99, although the priority isn't applied at all",
      "Shortening the sleep to compensate for the drift",
      "Moving printf to a file and calling it real-time safe",
    ],
    followUps: [
      {
        id: "overrun",
        question: "One step takes 1.4 ms. What does the absolute-time loop do, and what should it do?",
        keyPoints: [
          "The next wake-up time is already past, so clock_nanosleep returns at once and the loop catches up",
          "Count the overrun, and decide: skip the missed period or enter a safe state",
        ],
      },
      {
        id: "throttle",
        question: "A bug makes the SCHED_FIFO 80 thread spin forever. Does the board lock up?",
        keyPoints: [
          "Linux keeps a little time for normal tasks (historically 50 ms per second, sched_rt_runtime_us)",
          "The thread gets paused, which is also why a real-time thread must sleep every period",
        ],
      },
      {
        id: "irqprio",
        question: "The loop waits for an SPI transfer. Which priority should the SPI interrupt thread have?",
        keyPoints: [
          "Above the loop: interrupt threads run at SCHED_FIFO 50 by default",
          "Everything the loop doesn't wait for stays below it",
        ],
      },
    ],
    lessons: ["preempt-rt-latency", "linux-processes-and-scheduler", "linux-virtual-memory"],
  },
  {
    slug: "cyclictest-tail",
    title: "Find the 2.9 ms in the latency tail",
    category: "rt-scheduling",
    level: "senior",
    minutes: 15,
    prompt: `A robot controller (4 cores, arm64) needs every wake-up of its 1 kHz task within **150 µs**. The team runs:

\`\`\`text
$ cyclictest --mlockall --smp --priority=80 --interval=1000 --distance=0 --duration=60
# /dev/cpu_dma_latency set to 0us
T: 0 P:80 I:1000 C:  59990 Min:   9 Act:   21 Avg:   24 Max:    412
T: 1 P:80 I:1000 C:  59988 Min:   8 Act:   19 Avg:   23 Max:    388
T: 2 P:80 I:1000 C:  59985 Min:   9 Act:   25 Avg:   26 Max:   2904
T: 3 P:80 I:1000 C:  59986 Min:   8 Act:   20 Avg:   22 Max:    371
\`\`\`

The kernel is a standard \`PREEMPT\` build. The Ethernet interrupt is served on CPU 2. The report concludes: "Average 24 µs, requirement met with a large margin."

Is it? Say what is wrong with the measurement, what you suspect on CPU 2, and lay out a plan to reach a defensible 150 µs.`,
    rubric: [
      { id: "max", label: "Rejects the conclusion: the requirement is about the worst case, and all four CPUs exceed 150 µs", critical: true },
      { id: "measure", label: "Criticises the test: 60 s is too short, no product load, and the idle-state setting may differ from the product" },
      { id: "cause", label: "CPU 2: interrupt and softirq work for the network runs before any task on a standard kernel" },
      { id: "rt", label: "Moves to PREEMPT_RT and says what changes: threaded interrupts, sleeping spinlocks, priority inheritance", critical: true },
      { id: "isolate", label: "Isolates a CPU and sets interrupt affinity and priorities on purpose" },
      { id: "trace", label: "Attributes what remains with timerlat, osnoise or hwlatdetect instead of guessing" },
      { id: "claim", label: "States the claim honestly: a measured maximum under a stated load, not a proof" },
    ],
    modelAnswer: `**No.** The requirement is about *every* wake-up. The maxima are 371 to 2904 µs, so it fails on every CPU, and within one minute. The average says nothing about a deadline.

**The measurement**

- 60 seconds is 60,000 samples per CPU. Rare long paths need hours.
- No load is mentioned. Run it with the product's network traffic, storage and display, plus \`stress-ng\` or \`hackbench\`.
- \`cyclictest\` holds \`/dev/cpu_dma_latency\` at 0, which keeps CPUs out of deep idle states. If the product doesn't do the same, it is slower than this test.
- Keep a histogram (\`--histogram=400\`) and not only the maximum.

**CPU 2.** On a \`PREEMPT\` kernel, interrupt handlers and softirqs run before any task, whatever its priority. A burst of network packets is processed ahead of the control task. That is a strong suspicion, not a proof: move the Ethernet interrupt to another CPU and see whether the peak follows.

**Plan**

1. **PREEMPT_RT.** Interrupt handlers become threads (\`SCHED_FIFO\` 50 by default), so a task at 80 pre-empts them. Most spinlocks become sleeping locks with priority inheritance, so few regions can't be pre-empted.
2. **Isolate CPU 3** for the control task: \`isolcpus=nohz,domain,managed_irq,3 nohz_full=3 rcu_nocbs=3 irqaffinity=0-2\`.
3. **Priorities:** the interrupt the task waits for goes above the task and onto the same CPU. Network and storage stay at 50.
4. **The application:** locked memory, absolute sleep, no allocation or blocking I/O in the loop.
5. **Attribute the rest:** \`rtla timerlat\` and \`osnoise\` show whether an interrupt, a thread or something else caused each peak. \`hwlatdetect\` finds delays from hardware or firmware.
6. **Repeat for hours** under the product load, on the product hardware, in CI for every kernel update.

**The claim.** I would report "maximum X µs over N hours under this load", with margin to 150 µs. That is evidence and not a proof. If a missed deadline is a safety issue, the hard loop belongs on a Cortex-M or Cortex-R core, with Linux doing the rest.`,
    pitfalls: [
      "Quoting the average, or a percentile, against a requirement on every wake-up",
      "Switching to PREEMPT_RT and skipping affinity and priorities",
      "Raising the task to priority 99, where it competes with the kernel's own per-CPU threads",
    ],
    followUps: [
      {
        id: "driver",
        question: "After the move to PREEMPT_RT, a vendor driver reports 'sleeping function called from invalid context'. Why?",
        keyPoints: [
          "spinlock_t can sleep on RT, and the driver takes one with interrupts or preemption disabled, or under a raw lock",
          "Restructure it; don't convert locks to raw_spinlock_t only to silence the warning",
        ],
      },
      {
        id: "remaining",
        question: "Maximum is now 95 µs, with one peak of 240 µs per day that no tracer explains. What next?",
        keyPoints: [
          "Suspect something outside the kernel: firmware (on x86, SMIs), idle-state exit, frequency changes",
          "Use hwlatdetect, pin the frequency and limit idle states, and see whether the peak disappears",
          "The requirement is not met until it is explained or designed around",
        ],
      },
      {
        id: "cost",
        question: "What do you pay for all this?",
        keyPoints: [
          "Throughput: more context switches and heavier locks",
          "One core of four mostly reserved, and more power from shallow idle states",
        ],
      },
    ],
    lessons: ["preempt-rt-latency", "linux-processes-and-scheduler"],
  },
  // ─── System design ─────────────────────────────────────────────────────────
  {
    slug: "linux-mcu-split",
    title: "Split a controller between Linux and a Cortex-M",
    category: "system-design",
    level: "senior",
    minutes: 25,
    prompt: `Design the software split for a motor-drive controller on an SoC with two Cortex-A53 cores and one Cortex-M7.

- Current control at 10 kHz, at most 5 µs of jitter. A missed cycle must lead to a safe torque-off within 1 ms.
- A web interface, cloud telemetry, logging and remote updates.
- The drive must keep controlling, or stop safely, whatever Linux does, including a kernel panic.
- Commands from the user (speed set-point, limits) must reach the control loop within 20 ms.

Cover what runs where, the interface between the two sides, start-up, failure behaviour, updates, and how you would verify it.`,
    rubric: [
      { id: "split", label: "Control loop and torque-off on the M7; web, cloud, logging and updates on Linux, justified by the 5 µs jitter", critical: true },
      { id: "independent", label: "The M7 stays safe without Linux: own limits, a heartbeat timeout, and its own watchdog", critical: true },
      { id: "memory", label: "Shared memory reserved with no-map, and non-cached or cache-maintained; Linux can't use the M7's memory" },
      { id: "protocol", label: "A versioned message layout: fixed-size types, size, sequence number, copy then validate" },
      { id: "startup", label: "Start-up order and what the M7 does before Linux is up, or when Linux reboots" },
      { id: "update", label: "Updates: signed images for both sides, compatible versions, A/B with fallback, only with the motor stopped" },
      { id: "verify", label: "Verification: measured jitter under full Linux load, a forced panic, and corrupted messages" },
    ],
    modelAnswer: `**Split.** PREEMPT_RT brings Linux to tens of microseconds on good hardware, so 5 µs of jitter at 10 kHz isn't a Linux task. The **M7** runs the current loop from a timer interrupt, reads the sensors, checks the limits and owns safe torque-off. **Linux** runs everything that needs a network, a file system or frequent updates.

\`\`\`text
Linux (2x A53)                      shared memory              Cortex-M7
web, cloud, logs, updater  ──► command queue + doorbell ──►  10 kHz loop, limits
                           ◄── status, telemetry, events ◄──  safe torque-off, watchdog
\`\`\`

**Interface.** \`remoteproc\` loads, starts and stops the M7, and RPMsg carries messages over shared memory with a mailbox interrupt. The memory is a \`reserved-memory\` region with \`no-map\`, so Linux never uses it for anything else. It is non-cached on both sides, or has explicit cache maintenance. Messages have fixed-size types, a type, a size, a sequence number and an interface version. The M7 copies a message first and then validates its private copy: range-check the set-point, reject unknown types.

**Independence is the core of the design.** The M7 treats Linux as an untrusted source of wishes:

- Its own limits always win over a commanded value.
- Linux sends a heartbeat, for example every 5 ms. After 100 ms without one, the M7 ramps down and stops. The exact value comes from the hazard analysis.
- Its own hardware watchdog, and torque-off that also works when the M7 itself fails.
- The control loop never waits for Linux: telemetry goes into a ring, and if the ring is full the M7 drops data and counts it.

The M7 needs its own clock, power domain and pins, so that Linux power management can't switch them off. A firewall or MPU setting keeps Linux out of its memory and peripherals.

**Start-up.** The boot loader starts the M7 first. It holds torque off, checks itself, and accepts commands only after a version handshake. If Linux reboots, the M7 applies the heartbeat rule, and Linux attaches to the running core again instead of restarting it.

**The 20 ms.** Web handler, queue, doorbell, next control cycle: a few milliseconds typically. Linux gives no guarantee here, which is acceptable because lateness is safe. The heartbeat covers the bad case.

**Updates.** Both images are signed and shipped together with compatible interface versions, written to the inactive slot, activated only with torque off, with automatic fallback if the new pair doesn't report healthy.

**Verification.** Jitter measured on a pin with a scope while Linux runs at full load. \`echo c > /proc/sysrq-trigger\` with the motor turning. Corrupted, repeated and out-of-order messages. Missing heartbeats. Power loss during an update.`,
    pitfalls: [
      "Running the current loop on Linux because the average latency looks fine",
      "Letting Linux command torque-off as the only way to stop",
      "Sharing C structures with implicit padding between two compilers",
      "Sharing DDR and forgetting that Linux traffic can delay the M7: keep its code and data in tightly coupled memory",
    ],
    followUps: [
      {
        id: "ddr",
        question: "The jitter is 2 µs on the bench and 30 µs with heavy Linux traffic. What happened?",
        keyPoints: [
          "The M7 fetches code or data from memory it shares with Linux, and waits behind its traffic",
          "Move the loop to tightly coupled memory or dedicated SRAM, and check the interconnect's QoS",
        ],
      },
      {
        id: "toctou",
        question: "Why must the M7 copy a message before it checks it?",
        keyPoints: [
          "Linux, or an attacker who controls it, can change shared memory between the check and the use",
          "Validate the private copy and use only that",
        ],
      },
      {
        id: "cert",
        question: "The customer wants a safety rating for torque-off. How does your split help?",
        keyPoints: [
          "The safety function and its evidence stay on the small, analysable M7 side",
          "You must show freedom from interference: memory, timing, clocks and power",
          "Linux is treated as unable to cause a hazard, not as certified",
        ],
      },
    ],
    lessons: ["preempt-rt-latency", "arm-profiles-a-r-m", "gpu-microcontrollers", "memory-for-drivers"],
  },
  // ─── Debugging ─────────────────────────────────────────────────────────────
  {
    slug: "spi-capture-analysis",
    title: "The read that became a write (logic capture)",
    category: "debugging",
    level: "intermediate",
    minutes: 12,
    prompt: `A driver reads register \`0x0F\` of a motion sensor over SPI. Convention: the first byte is the address, and bit 7 set means read, so the command is \`0x8F\`, followed by one dummy byte \`0x00\`. The sensor's datasheet allows **mode 0 or mode 3**.

The driver always gets \`0x00\`. Worse, the sensor's configuration changes after every attempt. A logic analyser on the sensor's pins exported the first byte (only changes are listed):

\`\`\`text
time_us,CS,SCK,MOSI
 0.000,1,0,0
 2.000,0,0,0
10.000,0,1,0
10.020,0,1,1
10.500,0,0,1
11.000,0,1,1
11.020,0,1,0
11.500,0,0,0
12.000,0,1,0
12.500,0,0,0
13.000,0,1,0
13.500,0,0,0
14.000,0,1,0
14.020,0,1,1
14.500,0,0,1
15.000,0,1,1
15.500,0,0,1
16.000,0,1,1
16.500,0,0,1
17.000,0,1,1
17.500,0,0,1
\`\`\`

1. Which SPI mode does the controller use? How can you tell?
2. Which byte does the sensor receive?
3. Explain both symptoms, and fix it.`,
    rubric: [
      { id: "mode", label: "SCK idles low and MOSI changes just after the rising edge: mode 1 (CPOL 0, CPHA 1)", critical: true },
      { id: "decode", label: "Samples MOSI at each rising edge, before the change: 0100 0111 = 0x47", critical: true },
      { id: "write", label: "Bit 7 is now 0, so the sensor sees a write to register 0x47" },
      { id: "data", label: "The next byte also arrives shifted by one: 0x80 is written there" },
      { id: "fix", label: "Sets CPHA = 0 (mode 0), then checks the capture and a known ID register" },
      { id: "damage", label: "Restores the sensor: reset it or rewrite the configuration that the stray writes changed" },
    ],
    modelAnswer: `**1. Mode 1.** SCK is low while idle, so CPOL = 0. MOSI changes 20 ns *after each rising edge* (10.020, 11.020, 14.020), so the controller puts data out on the rising edge and expects sampling on the falling edge: CPHA = 1.

**2. What the sensor sees.** In mode 0 it samples at the rising edge, just *before* MOSI changes:

| Rising edge (µs) | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 |
|---|---|---|---|---|---|---|---|---|
| MOSI at the edge | 0 | 1 | 0 | 0 | 0 | 1 | 1 | 1 |

That is \`0100 0111\` = **0x47**: the intended \`1000 1111\` (0x8F) shifted right by one, with the idle level in front. At the falling edges the line does carry 0x8F, which is why an analyser set to mode 1 decodes "perfect" data.

**3. Symptoms.** Bit 7 of 0x47 is 0, so the read has become a **write to register 0x47**. The second byte arrives as the last bit of the first (1) followed by seven zeros: **0x80** is written there, on every attempt. A sensor that is being written drives no answer, hence 0x00.

**Fix.** Set CPHA = 0 (mode 0). In Linux, the \`spi-cpha\` property or \`SPI_MODE_1\` has to go. On an STM32, clear \`CPHA\` in \`CR1\`, with the peripheral disabled. Then:

- Capture again: MOSI must be stable around each rising edge.
- Read a register with a known value, such as the device ID, before trusting any other.
- Reset the sensor, or rewrite its configuration, because the stray writes are still in there.

**Lesson for bring-up:** read an ID register first, and configure the analyser from the *device's* datasheet, not from the driver.`,
    pitfalls: [
      "Trusting the analyser's decoder, which was set to the controller's mode",
      "Lowering the clock rate: the mode mismatch is there at any speed",
      "Fixing the mode and leaving the sensor misconfigured",
    ],
    followUps: [
      {
        id: "mode3",
        question: "Why do many devices accept both mode 0 and mode 3?",
        keyPoints: [
          "Both sample on the rising edge and change data on the falling edge",
          "Only the idle level of the clock differs",
        ],
      },
      {
        id: "speed",
        question: "The mode is right now. At 40 MHz the reads fail although the analyser decodes them correctly. What do you suspect?",
        keyPoints: [
          "The analyser samples at its own threshold and time; the controller's sampling is marginal",
          "Clock-to-output delay plus trace delay plus set-up time no longer fit in half a period",
          "Scope at the controller's pin, then delayed sampling or a lower clock",
        ],
      },
      {
        id: "marker",
        question: "How would you capture a failure like this that happens once an hour?",
        keyPoints: [
          "Raise a GPIO when the driver sees a wrong ID or CRC and trigger on it",
          "Use pre-trigger capture to see the transaction before the marker",
        ],
      },
    ],
    lessons: ["spi", "hw-sw-co-debugging"],
  },
];
