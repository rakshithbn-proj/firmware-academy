// Drill bank, part 1: coding, DSA, memory debugging, Linux drivers, multithreading, architecture.
// Every factual claim here is taught (with sources or verified code) in the lessons each drill links.
import {
  bitmapAllocCode,
  blockPoolCode,
  fixedPointPiCode,
  initOrderCode,
  mergeRegionsCode,
  registerFieldCode,
  ringBufferCode,
} from "./drill-code";
import type { Drill } from "./drills";

export const drillsPart1: Drill[] = [
  // ─── Coding ────────────────────────────────────────────────────────────────
  {
    slug: "register-field-macros",
    title: "Register field helpers in C",
    category: "coding",
    level: "foundation",
    minutes: 8,
    prompt: `A peripheral has a 32-bit control register at \`0x40021000\`. Bits 7:4 are a 4-bit \`MODE\` field, bit 31 is \`EN\`.

Write C to (1) read \`MODE\`, (2) set \`MODE\` to a new value without disturbing other bits, and (3) set \`EN\`. The functions get the register's address, so they can be tested on a host. Explain every keyword and cast you use, and show how the driver would name the real register.`,
    rubric: [
      { id: "volatile", label: "Accesses through a `volatile uint32_t *` (or equivalent) and explains why", critical: true },
      { id: "rmw", label: "Read-modify-write: clear the field with a mask, then OR the shifted, masked value", critical: true },
      { id: "unsigned", label: "Uses unsigned constants (`1u << 31`), noting `1 << 31` overflows a signed int (undefined behaviour)" },
      { id: "macro", label: "Macros (if used) parenthesise arguments and the whole expression, or uses static inline functions" },
      { id: "atomicity", label: "Mentions that read-modify-write is not atomic against an ISR or another core touching the same register" },
    ],
    modelAnswer: `\`\`\`c
#include <stdint.h>
#define CTRL        ((volatile uint32_t *)0x40021000u)   /* mode_set(CTRL, 5) */
#define MODE_SHIFT  4u
#define MODE_MASK   (0xFu << MODE_SHIFT)
#define EN          (1u << 31)

uint32_t mode_get(volatile const uint32_t *ctrl) { return (*ctrl & MODE_MASK) >> MODE_SHIFT; }
void mode_set(volatile uint32_t *ctrl, uint32_t m) {
    uint32_t v = *ctrl;                 /* one read */
    v = (v & ~MODE_MASK) | ((m << MODE_SHIFT) & MODE_MASK);
    *ctrl = v;                          /* one write */
}
void enable(volatile uint32_t *ctrl) { *ctrl |= EN; }
\`\`\`

- \`volatile\` tells the compiler every access is observable, so it must not cache, merge or drop reads and writes. It does **not** order accesses against other cores or DMA, and it does not make them atomic.
- \`1u << 31\`: with a 32-bit \`int\`, \`1 << 31\` overflows a signed type, which is undefined behaviour.
- Masking the new value stops an out-of-range \`m\` from corrupting neighbouring fields.
- The read-modify-write is three steps. If an ISR also writes \`CTRL\`, mask interrupts around it, or use the hardware's set/clear registers or bit-banding where available.`,
    pitfalls: [
      "Forgetting `volatile`, then wondering why a polling loop compiles to an infinite loop",
      "Writing `*ctrl = m << 4;`, which wipes every other field",
      "Using `1 << 31`, which is undefined behaviour with a 32-bit signed int",
      "Claiming `volatile` gives atomicity or inter-core ordering",
    ],
    followUps: [
      {
        id: "w1c",
        question: "The status register next to it has write-1-to-clear bits. What goes wrong if you clear one flag with `STATUS |= FLAG_A;`?",
        keyPoints: [
          "`|=` reads all flags and writes back every 1 it read, so it clears every pending flag, not just FLAG_A",
          "Write only the bit to clear: `STATUS = FLAG_A;`",
          "Events can be lost silently, which shows up as missed interrupts",
        ],
      },
      {
        id: "bitfield",
        question: "Why do many teams forbid C bit-fields for describing hardware registers?",
        keyPoints: [
          "Bit order and allocation of bit-fields are implementation-defined",
          "The access width the compiler emits is not guaranteed (it may use byte accesses the peripheral does not support)",
          "Every bit-field write is a hidden read-modify-write",
        ],
      },
      {
        id: "order",
        question: "You write a DMA descriptor in normal RAM, then set `EN` to start the DMA. Is a `volatile` control register enough to guarantee the device sees the descriptor first?",
        keyPoints: [
          "No: volatile orders only volatile accesses as seen by the compiler; the descriptor is a normal store",
          "A barrier is needed (e.g. `__DMB()`/`DSB` on Arm, `wmb()` in Linux) before the doorbell write",
          "If the cache is not coherent with DMA, the descriptor must also be cleaned from the cache",
        ],
      },
    ],
    lessons: ["bit-manipulation", "volatile-and-mmio", "integer-types-and-promotion"],
    code: registerFieldCode,
  },
  {
    slug: "integer-promotion-review",
    title: "Code review: integer promotion traps",
    category: "coding",
    level: "advanced",
    minutes: 10,
    prompt: `Platform: 32-bit \`int\`. For each line, state the result and whether the behaviour is defined. Then say how you would catch these in a code base.

\`\`\`c
uint16_t a = 65535, b = 1;
uint32_t s = a + b;                 /* (1) */
uint8_t  len = 200; int8_t off = -56;
int ok = (len + off) > 100;         /* (2) */
unsigned u = 1; int i = -1;
int lt = i < u;                     /* (3) */
uint16_t x = 0xFFFF;
uint32_t sq = x * x;                /* (4) */
uint8_t  c = 0x80;
uint32_t sh = c << 24;              /* (5) */
\`\`\``,
    rubric: [
      { id: "promote", label: "States the rule: operands narrower than int are promoted to int before arithmetic", critical: true },
      { id: "l1l2", label: "(1) is 65536 and (2) is 144 > 100, so 1: both computed in int, no wrap" },
      { id: "l3", label: "(3) is 0: i is converted to unsigned (UINT_MAX), the usual arithmetic conversions", critical: true },
      { id: "l4", label: "(4) is undefined: 65535 × 65535 overflows signed int; fix by casting to uint32_t first" },
      { id: "l5", label: "(5) is undefined: 0x80 promoted to int, 0x80 << 24 is not representable in int" },
      { id: "tools", label: "Tools: -Wconversion/-Wsign-compare, UBSan in host tests, MISRA C essential type rules, static analysis" },
    ],
    modelAnswer: `The rule behind all five: integer promotion converts \`uint8_t\`/\`uint16_t\`/\`int8_t\` operands to \`int\` (because \`int\` can hold all their values), **then** the usual arithmetic conversions apply.

1. \`a + b\` is \`int\` 65536, stored in \`uint32_t\`: **65536**, defined. (Programmers often expect 0.)
2. \`len + off\` is \`int\` 200 + (−56) = 144 > 100: **1**, defined.
3. \`int\` vs \`unsigned\`: the \`int\` converts to \`unsigned\`, −1 becomes \`UINT_MAX\`, so \`i < u\` is **0**. Defined but wrong.
4. Both operands promote to \`int\`; 65535 × 65535 = 4 294 836 225 > \`INT_MAX\`: **signed overflow, undefined**. Fix: \`(uint32_t)x * x\`.
5. \`c\` promotes to \`int\` 128; 128 × 2^24 = 2^31 is not representable in a 32-bit \`int\`: **undefined**. Fix: \`(uint32_t)c << 24\`.

Catching them: \`-Wall -Wextra -Wconversion -Wsign-compare\`, UBSan (\`-fsanitize=undefined\`) on host-run unit tests, MISRA C:2012 essential type model rules (10.x), and a static analyser in CI. Code that ports between 16-bit and 32-bit \`int\` targets changes behaviour on exactly these lines.`,
    pitfalls: [
      "Saying (1) wraps to 0 because both operands are uint16_t",
      "Treating (4) as 'it just wraps' — signed overflow is undefined and optimisers exploit it",
      "Missing that (3) compiles silently without -Wsign-compare",
    ],
    followUps: [
      {
        id: "port16",
        question: "The same code moves to a 16-bit MCU (16-bit int). Which results change?",
        keyPoints: [
          "uint16_t no longer promotes to int (int cannot hold 65535); it promotes to unsigned int",
          "(1) a + b wraps to 0 in 16-bit unsigned arithmetic before the store",
          "(4) becomes defined unsigned wrap-around; behaviour silently differs between targets",
        ],
      },
      {
        id: "optimiser",
        question: "Why can an optimiser delete a check like `if (x + 1 < x)` when x is an int?",
        keyPoints: [
          "Signed overflow is undefined, so the compiler may assume it never happens",
          "Under that assumption x + 1 < x is always false and the branch is removed",
          "Use unsigned arithmetic or check against INT_MAX before adding",
        ],
      },
      {
        id: "char",
        question: "Is plain `char` signed or unsigned, and why does it matter when parsing a byte stream?",
        keyPoints: [
          "Implementation-defined: signed on x86 and usually unsigned on Arm Linux (AAPCS)",
          "A byte 0xFF in a signed char becomes −1 when promoted, breaking comparisons and table lookups",
          "Use uint8_t for raw bytes",
        ],
      },
    ],
    lessons: ["integer-types-and-promotion", "ub-aliasing-lifetime", "interview-c-questions"],
  },
  {
    slug: "spsc-ring-buffer",
    title: "Write an SPSC ring buffer",
    category: "coding",
    level: "intermediate",
    minutes: 15,
    prompt: `Write a single-producer single-consumer byte ring buffer for an ISR (producer) and the main loop (consumer) on a single-core Cortex-M. API: \`bool rb_put(rb_t *, uint8_t)\` and \`bool rb_get(rb_t *, uint8_t *)\`. Capacity is 256 bytes, and an \`rb_t\` that is all zeros is empty. No locks and no disabling interrupts.

Explain how you distinguish full from empty and why the code is safe without a lock.`,
    rubric: [
      { id: "indices", label: "Free-running head/tail counters masked with (N − 1), or one slot left empty; full/empty logic correct", critical: true },
      { id: "ownership", label: "Only the producer writes head and only the consumer writes tail", critical: true },
      { id: "order", label: "Data is written before head is published (and read before tail is published), with volatile/atomics so the compiler cannot reorder" },
      { id: "wrap", label: "Unsigned wrap-around of the counters is handled (head − tail works modulo 2^32)" },
      { id: "multicore", label: "Notes that on a multicore or weakly ordered system release/acquire atomics or barriers are needed" },
    ],
    modelAnswer: `\`\`\`c
#include <stdatomic.h>
#include <stdbool.h>
#include <stdint.h>
#define RB_N 256u                         /* power of two */
typedef struct {
    uint8_t buf[RB_N];
    _Atomic uint32_t head;                /* written only by producer */
    _Atomic uint32_t tail;                /* written only by consumer */
} rb_t;

bool rb_put(rb_t *r, uint8_t b) {
    uint32_t h = atomic_load_explicit(&r->head, memory_order_relaxed);
    uint32_t t = atomic_load_explicit(&r->tail, memory_order_acquire);
    if (h - t == RB_N) return false;      /* full */
    r->buf[h & (RB_N - 1)] = b;
    atomic_store_explicit(&r->head, h + 1, memory_order_release);
    return true;
}
bool rb_get(rb_t *r, uint8_t *out) {
    uint32_t t = atomic_load_explicit(&r->tail, memory_order_relaxed);
    uint32_t h = atomic_load_explicit(&r->head, memory_order_acquire);
    if (h == t) return false;             /* empty */
    *out = r->buf[t & (RB_N - 1)];
    atomic_store_explicit(&r->tail, t + 1, memory_order_release);
    return true;
}
\`\`\`

- Free-running 32-bit counters: \`head − tail\` is the fill level, correct across wrap-around because unsigned subtraction is modulo 2^32, so all N slots are usable. The alternative is masked indices with one slot always empty.
- Safe without a lock because each index has exactly one writer, and the 32-bit load and store are single-copy atomic on Cortex-M.
- The release store of \`head\` publishes the byte. The consumer's acquire load guarantees it sees the byte. On a single core the main requirement is stopping the compiler reordering; on multicore the same code is correct because of the release/acquire pair.`,
    pitfalls: [
      "Both sides writing a shared `count` variable — a read-modify-write race",
      "Publishing head before writing the data",
      "Using `%` with a non-power-of-two size and free-running counters (breaks at wrap-around)",
    ],
    followUps: [
      {
        id: "dma",
        question: "The producer becomes a DMA engine writing into the buffer. What changes?",
        keyPoints: [
          "The head index comes from the DMA's remaining-count register rather than software",
          "With a data cache, the consumer must invalidate the lines before reading DMA-written data",
          "Buffer alignment to cache lines avoids invalidating unrelated data",
        ],
      },
      {
        id: "falsesharing",
        question: "On a multicore Linux system the same queue is slow. Why might head and tail sharing a cache line matter?",
        keyPoints: [
          "False sharing: each write to head invalidates the consumer's cached copy of tail and vice versa",
          "Pad or align head and tail to separate cache lines (e.g. 64 bytes)",
          "Cache the other side's index locally and re-read it only when the queue looks full/empty",
        ],
      },
      {
        id: "mpsc",
        question: "Two ISRs at different priorities now produce. Is the code still correct?",
        keyPoints: [
          "No: two writers of head race (read h, preempted, both write the same slot)",
          "Options: a queue per producer, a short critical section, or CAS-based slot reservation",
          "A CAS reservation needs a per-slot ready flag so the consumer does not read a reserved-but-unwritten slot",
        ],
      },
    ],
    lessons: ["lock-free-programming", "memory-model-and-atomics", "queues-and-semaphores"],
    code: ringBufferCode,
  },

  {
    slug: "fixed-point-pi",
    title: "Fixed-point PI controller with anti-windup",
    category: "coding",
    level: "senior",
    minutes: 15,
    prompt: `A motor controller on a Cortex-M0+ (no FPU) needs a PI current loop. Inputs and output are Q15 (\`int16_t\`, −1.0 to just under +1.0); gains \`kp\` and \`ki\` are Q15 and not negative. Write \`int16_t pi_step(pi_q15 *c, int16_t setpoint, int16_t meas)\` with output saturation and integrator anti-windup. Explain every width and rounding choice.`,
    rubric: [
      { id: "error-width", label: "Computes the error in 32 bits: setpoint − meas spans ±65534, which overflows int16_t", critical: true },
      { id: "products", label: "Q15 × Q15 products in a wider type, shifted by 15 back to Q15, with rounding (add 1 << 14) rather than truncation" },
      { id: "saturate", label: "Saturates the output to its limits instead of letting the cast wrap (wrap flips full positive to full negative)", critical: true },
      { id: "windup", label: "Anti-windup: clamps the integrator and/or stops integrating while the output is saturated in the same direction" },
      { id: "test", label: "Tests: extreme opposite inputs, long saturation then reversal (recovery time), small-error rounding, UBSan on host" },
    ],
    modelAnswer: `\`\`\`c
#include <stdint.h>
typedef struct {
    int16_t kp, ki;            /* Q15 gains */
    int32_t integ;             /* Q15, kept inside [out_min, out_max] */
    int16_t out_min, out_max;
} pi_q15;

static int16_t sat16(int32_t v, int16_t lo, int16_t hi) { return v < lo ? lo : v > hi ? hi : (int16_t)v; }

int16_t pi_step(pi_q15 *c, int16_t setpoint, int16_t meas) {
    int32_t err = (int32_t)setpoint - meas;                         /* ±65534: needs 32 bits */
    int32_t p = (int32_t)(((int64_t)c->kp * err + (1 << 14)) >> 15);  /* Q15, rounded */
    int32_t i_inc = (int32_t)(((int64_t)c->ki * err + (1 << 14)) >> 15);
    int32_t integ = c->integ + i_inc;
    if (integ > c->out_max) integ = c->out_max;                     /* clamp: anti-windup */
    if (integ < c->out_min) integ = c->out_min;
    int32_t out = p + integ;
    int16_t y = sat16(out, c->out_min, c->out_max);
    if (out == y || (out > y) != (i_inc > 0)) c->integ = integ;     /* no integrating deeper into saturation */
    return y;
}
\`\`\`

- **Widths.** The error of two Q15 values needs 17 bits, so it is computed in \`int32_t\`. A Q15 gain times a 17-bit error needs about 33 bits, so the product uses \`int64_t\`. On a Cortex-M0+ that costs a library multiply; keeping the error in range (pre-saturating it to Q15) allows a 32-bit product instead. The trade-off is stated, not hidden.
- **Rounding.** Adding \`1 << 14\` before \`>> 15\` rounds to nearest rather than always towards −∞, avoiding a steady bias in the loop. Right-shifting a negative value is implementation-defined in C11 (arithmetic on GCC/Clang for Arm); document the assumption or use a helper.
- **Saturation.** A plain \`(int16_t)\` cast of 40000 wraps to a large negative command: full reverse torque. Saturation is mandatory.
- **Anti-windup.** Without it, a long saturation charges the integrator far past the limit, and the output stays saturated long after the error reverses (overshoot). Clamping the integrator plus conditional integration bounds recovery to a few steps.
- **Tests.** Opposite full-scale inputs, 10,000 saturated steps then a reversal (output must leave saturation within a few steps), ±1 LSB rounding cases, all under UBSan on the host.`,
    pitfalls: [
      "Computing setpoint − meas in int16_t (overflows at the extremes)",
      "Casting the result to int16_t without saturation",
      "No anti-windup, so the loop overshoots badly after saturation",
    ],
    followUps: [
      {
        id: "scaling",
        question: "The plant needs kp = 2.5, which Q15 cannot represent. What do you do?",
        keyPoints: [
          "Use a different Q format for the gain (e.g. Q12, range ±8) and adjust the shift to 12",
          "Or split into a shift and a Q15 mantissa (2.5 = 0.625 × 4)",
          "Document the Q format of every variable; mixing formats silently is a classic bug",
        ],
      },
      {
        id: "derivative",
        question: "You add a derivative term. What practical problems appear and how do you handle them?",
        keyPoints: [
          "Derivative amplifies measurement noise: filter it (first-order low-pass)",
          "Derivative kick on setpoint steps: differentiate the measurement, not the error",
          "Quantisation of small differences in fixed point; may need more fractional bits",
        ],
      },
      {
        id: "float",
        question: "The next product has a Cortex-M4F. Would you switch to float? What changes?",
        keyPoints: [
          "Single-precision float simplifies scaling and dynamic range; the FPU makes it fast",
          "Costs: FPU context saving in ISRs (lazy stacking), and float accumulators lose precision for long sums",
          "Deterministic timing and bit-exact behaviour across targets are easier with fixed point",
        ],
      },
    ],
    lessons: ["fixed-and-floating-point", "integer-types-and-promotion", "timers-and-pwm"],
    code: fixedPointPiCode,
  },

  // ─── Data structures and algorithms ────────────────────────────────────────
  {
    slug: "fixed-block-pool",
    title: "Design an O(1) fixed-block allocator",
    category: "dsa",
    level: "intermediate",
    minutes: 15,
    prompt: `Safety rules forbid \`malloc\` after initialisation. Design an allocator for 64 message buffers of 128 bytes each with O(1) allocate and free. Write \`pool_init\`, \`pool_alloc\` (NULL when empty) and \`pool_free\` (0 on success, negative for a pointer it must refuse), and say how you detect a double free.`,
    rubric: [
      { id: "freelist", label: "Intrusive free list: the link pointer is stored inside each free block, so no extra memory", critical: true },
      { id: "o1", label: "Alloc pops and free pushes the list head: O(1), deterministic time" },
      { id: "align", label: "Block size and pool alignment satisfy the strictest alignment needed (e.g. alignas(max_align_t))" },
      { id: "safety", label: "Double free / foreign pointer detection: range and alignment check, plus a per-block allocated bitmap or canary", critical: true },
      { id: "concurrency", label: "States the concurrency rule (ISR use needs a critical section or a lock-free stack with ABA care)" },
    ],
    modelAnswer: `\`\`\`c
#include <stdalign.h>
#include <stddef.h>
#include <stdint.h>
#define BLK 128u
#define NBLK 64u
typedef union blk { union blk *next; alignas(max_align_t) uint8_t data[BLK]; } blk_t;
static blk_t pool[NBLK];
static blk_t *free_head;
static uint64_t in_use;                    /* one bit per block */

void pool_init(void) {
    for (unsigned i = 0; i < NBLK - 1; i++) pool[i].next = &pool[i + 1];
    pool[NBLK - 1].next = NULL;
    free_head = &pool[0];
    in_use = 0;
}
void *pool_alloc(void) {
    blk_t *b = free_head;
    if (!b) return NULL;                   /* exhausted: caller must handle */
    free_head = b->next;
    in_use |= 1ull << (b - pool);
    return b;
}
int pool_free(void *p) {
    uintptr_t off = (uintptr_t)p - (uintptr_t)pool;
    if ((uintptr_t)p < (uintptr_t)pool || off >= sizeof pool || off % sizeof(blk_t)) return -1; /* foreign */
    unsigned i = off / sizeof(blk_t);
    if (!(in_use & (1ull << i))) return -2;                       /* double free */
    in_use &= ~(1ull << i);
    pool[i].next = free_head;
    free_head = &pool[i];
    return 0;
}
\`\`\`

O(1) both ways with no fragmentation. Worst-case time is constant, which matters for WCET. Exhaustion is a design-time sizing question: track a low-water mark of free blocks in testing. Guarded by a critical section if ISRs allocate. A lock-free Treiber stack works but needs ABA protection (tagged pointer).`,
    pitfalls: [
      "A separate array of pointers for the free list (wastes memory, misses the intrusive trick)",
      "Ignoring alignment, so a block holding a double faults on some cores",
      "No exhaustion strategy — returning NULL that nobody checks",
    ],
    followUps: [
      {
        id: "sizes",
        question: "Messages now range from 16 to 1024 bytes. How do you extend the design?",
        keyPoints: [
          "Several pools of size classes (e.g. 32/128/512/1024); pick the smallest that fits",
          "Internal fragmentation trade-off versus number of classes",
          "Size each pool from measured high-water marks with margin",
        ],
      },
      {
        id: "aba",
        question: "You make alloc lock-free with compare-and-swap on free_head. Describe the ABA problem here.",
        keyPoints: [
          "Thread A reads head = X and next = Y, is preempted; others pop X and Y, push X back",
          "A's CAS still sees X and installs Y, which is now in use: list corrupted",
          "Fix with a version tag beside the pointer (double-width CAS) or by avoiding reuse",
        ],
      },
      {
        id: "usefree",
        question: "How would you catch a use-after-free of a pool block in testing?",
        keyPoints: [
          "Poison freed blocks with a pattern and check it on the next allocation",
          "Delay reuse (FIFO free list) so stale writes land in poisoned blocks",
          "Host builds can map the pool through ASan's manual poisoning API",
        ],
      },
    ],
    lessons: ["cpp-without-heap-or-exceptions", "pointers-and-memory-layout", "memory-corruption-debugging"],
    code: blockPoolCode,
  },
  {
    slug: "timer-management",
    title: "Timers for 10,000 connections",
    category: "dsa",
    level: "advanced",
    minutes: 15,
    prompt: `A gateway tracks 10,000 TCP connections, each with a retransmit timer (10 ms to 2 s) and an idle timer (60 s). Timers are started and cancelled far more often than they expire. Compare data structures for the timer set and pick one, with complexities for start, cancel and expiry processing.`,
    rubric: [
      { id: "options", label: "Compares at least sorted list O(n) insert, binary heap O(log n), and a hashed timing wheel O(1)", critical: true },
      { id: "cancel", label: "Recognises cancel dominates; heap cancel needs an index into the heap; a wheel cancel is O(1) list unlink" },
      { id: "granularity", label: "Explains the wheel's granularity/range trade-off (hierarchical wheels or coarser buckets for long timeouts)" },
      { id: "choice", label: "Makes a justified choice tied to the workload, not a generic answer", critical: true },
      { id: "linux", label: "Relates to practice, e.g. the Linux timer wheel trades precision for O(1); hrtimers use a red-black tree" },
    ],
    modelAnswer: `| Structure | Start | Cancel | Next expiry |
|---|---|---|---|
| Sorted linked list | O(n) | O(1) with node pointer | O(1) |
| Binary heap | O(log n) | O(log n) with stored heap index | O(1) peek, O(log n) pop |
| Balanced tree (rb-tree) | O(log n) | O(log n) | O(1) leftmost cached |
| Hashed timing wheel | O(1) | O(1) unlink | O(1) amortised per tick |

The workload: 20,000 timers, mostly cancelled before expiry, millisecond-ish precision acceptable. A **timing wheel** fits: an array of buckets indexed by expiry tick modulo wheel size, each a doubly linked list. Start is an append, cancel an unlink. The tick handler only visits one bucket. Long timeouts either go in a second, coarser wheel (hierarchical) or are allowed to be imprecise.

That is the Linux kernel's choice for \`timer_list\`: the timer wheel trades precision (coarser granularity for longer timeouts) for O(1) operations, because networking timeouts are usually cancelled. Precise timers use \`hrtimer\`, backed by a red-black tree, where O(log n) is acceptable and expiry precision matters.`,
    pitfalls: [
      "Picking a heap without addressing cancel cost",
      "Ignoring that most timers never fire, which drives the choice",
      "Calling the wheel O(1) without mentioning granularity or the cascade cost of hierarchical wheels",
    ],
    followUps: [
      {
        id: "tickless",
        question: "The device must sleep as long as possible (tickless). How does that affect the timer design?",
        keyPoints: [
          "Need the earliest expiry quickly to program a one-shot hardware timer",
          "A wheel must find the next non-empty bucket (bitmap of occupied buckets helps)",
          "Coalescing timers with slack reduces wake-ups",
        ],
      },
      {
        id: "context",
        question: "Where should expiry callbacks run, and why?",
        keyPoints: [
          "Not in the hard timer ISR if they are long or can sleep",
          "Defer to a softirq/worker or a high-priority task; bound callback execution time",
          "Callback may race with cancel; need del_timer_sync-style synchronisation",
        ],
      },
      {
        id: "math",
        question: "With a 1 ms tick and 256 buckets, how is a 2 s timeout handled in a single-level wheel?",
        keyPoints: [
          "2000 ticks wrap the 256-bucket wheel about 7.8 times",
          "Store remaining rounds in the timer and decrement on each visit (or use a higher-level wheel)",
          "Each pass over a bucket then costs time for timers not yet due",
        ],
      },
    ],
    lessons: ["kernel-timers-and-workqueues", "performance-math", "tasks-and-scheduling"],
  },
  {
    slug: "bitmap-allocator",
    title: "Contiguous allocation in a bitmap",
    category: "dsa",
    level: "senior",
    minutes: 15,
    prompt: `A DMA engine needs physically contiguous runs of 4 KB pages from a 64 MB carve-out (16,384 pages). Write \`int alloc_run(uint64_t *map, unsigned nwords, unsigned npages)\` which finds the lowest free run of \`npages\` pages (0 bits are free, \`npages\` ≥ 1), marks it used and returns its first page, or −1. Then discuss complexity, fragmentation, and how you would make it fast.`,
    rubric: [
      { id: "correct", label: "Correct first-fit scan that handles runs crossing word boundaries", critical: true },
      { id: "wordskip", label: "Skips full words (all ones) in one step; uses count-trailing-zeros (__builtin_ctzll) to jump", critical: true },
      { id: "complexity", label: "States O(N/64) word scans worst case, and that first-fit fragments over time" },
      { id: "frag", label: "Discusses fragmentation mitigations: alignment of runs, size classes, buddy allocator, or IOMMU to avoid needing contiguity" },
      { id: "test", label: "Describes tests: boundaries at word edges, full map, exact fit at the end, randomised alloc/free against a reference" },
    ],
    modelAnswer: `\`\`\`c
#include <stdint.h>
static int bit(const uint64_t *m, unsigned i) { return (m[i >> 6] >> (i & 63)) & 1; }

int alloc_run(uint64_t *map, unsigned nwords, unsigned npages) {
    unsigned total = nwords * 64, i = 0;
    while (i + npages <= total) {
        uint64_t w = map[i >> 6] >> (i & 63);
        if (w == UINT64_MAX >> (i & 63)) { i = (i | 63) + 1; continue; }   /* rest of word used */
        if (w & 1) { i += __builtin_ctzll(~w); continue; }               /* skip used bits */
        unsigned run = 0;
        while (run < npages && !bit(map, i + run)) run++;
        if (run == npages) {
            for (unsigned k = 0; k < npages; k++) map[(i + k) >> 6] |= 1ull << ((i + k) & 63);
            return (int)i;
        }
        i += run + 1;                      /* bit i + run is used: restart after it */
    }
    return -1;
}
\`\`\`

Worst case is a linear scan. Skipping full words and using \`ctz\` makes typical cost O(N/64) word reads: 256 words for 16,384 pages. The inner loop can also be word-wise.

First-fit fragments: after random frees, a free total of 8 MB may contain no 1 MB run. Mitigations: align runs to their size (power-of-two buddy allocation keeps free space coalescable), separate regions for large and small requests, or remove the need for contiguity with an IOMMU or scatter-gather DMA. In Linux this is what CMA plus the IOMMU/scatterlist APIs provide. Test word-edge runs, exact fits at the end, a full map, and a randomised alloc/free sequence checked against a simple reference model.`,
    pitfalls: [
      "Off-by-one at the end of the map (`i + npages <= total`)",
      "Scanning bit by bit with no word skipping, then claiming it is fast",
      "Ignoring fragmentation, which is the real production failure",
    ],
    followUps: [
      {
        id: "buddy",
        question: "Explain how a buddy allocator limits fragmentation and what it costs.",
        keyPoints: [
          "Blocks are powers of two; a freed block merges with its buddy (address XOR size) when both are free",
          "O(log N) split/merge, fast coalescing",
          "Internal fragmentation up to ~50% for sizes just above a power of two",
        ],
      },
      {
        id: "iommu",
        question: "How does an IOMMU change whether you need contiguous physical memory?",
        keyPoints: [
          "The device sees I/O virtual addresses; scattered physical pages can be mapped contiguous in IOVA space",
          "Costs: IOTLB misses, map/unmap overhead, IOVA allocator",
          "Also gives isolation: a buggy device cannot write arbitrary memory",
        ],
      },
      {
        id: "concurrent",
        question: "Allocation now happens from several CPUs. How do you scale it?",
        keyPoints: [
          "A single spinlock is the simple correct baseline; measure contention first",
          "Per-CPU caches of small runs, or partition the map into regions with their own locks",
          "Atomic bit operations alone cannot claim a multi-bit run safely without a lock or CAS loop",
        ],
      },
    ],
    lessons: ["bit-manipulation", "iommu-and-dma-remapping", "linux-dma-api"],
    code: bitmapAllocCode,
  },
  {
    slug: "merge-memory-regions",
    title: "Clean up a boot memory map",
    category: "dsa",
    level: "advanced",
    minutes: 15,
    prompt: `Early boot code collects memory regions from several tables. They arrive unsorted and may overlap, touch or be empty, and one may end exactly at the top of the 64-bit address space. Write

\`\`\`c
struct region { uint64_t base, size; };
unsigned merge_regions(struct region *r, unsigned n);
\`\`\`

which rewrites the array in place as sorted, disjoint regions with a gap between any two (regions that touch become one), drops empty ones and returns the new count. There is no allocator and little stack yet; \`n\` is at most 64. A region never wraps past the top, and together they never cover the whole space. State the complexity and defend your choice of sort.`,
    rubric: [
      { id: "sweep", label: "Sort by base, then one pass that extends the last output region or starts a new one", critical: true },
      { id: "overflow", label: "Avoids `base + size`, which wraps to 0 for a region ending at the top; compares inclusive last addresses instead", critical: true },
      { id: "contained", label: "Handles a region fully inside the previous one (takes the maximum end, never shrinks)" },
      { id: "sort", label: "Justifies the sort: insertion sort is in place, needs no recursion and is fine for 64 entries; O(n²) worst case, the merge itself is O(n)" },
      { id: "test", label: "Names tests: touching, contained, empty, top of address space, random maps compared with a bitmap" },
    ],
    modelAnswer: `\`\`\`c
#include <stdint.h>
struct region { uint64_t base, size; };

unsigned merge_regions(struct region *r, unsigned n) {
    unsigned k = 0;
    for (unsigned i = 0; i < n; i++)             /* drop empty regions */
        if (r[i].size) r[k++] = r[i];
    n = k;
    for (unsigned i = 1; i < n; i++) {           /* insertion sort by base */
        struct region x = r[i];
        unsigned j = i;
        for (; j > 0 && r[j - 1].base > x.base; j--) r[j] = r[j - 1];
        r[j] = x;
    }
    k = 0;
    for (unsigned i = 0; i < n; i++) {
        uint64_t last = r[i].base + (r[i].size - 1);            /* inclusive: can't wrap */
        if (k > 0) {
            struct region *p = &r[k - 1];
            uint64_t plast = p->base + (p->size - 1);
            if (plast == UINT64_MAX || r[i].base <= plast + 1) {  /* overlaps or touches */
                if (last > plast) p->size = last - p->base + 1;
                continue;
            }
        }
        r[k++] = r[i];
    }
    return k;
}
\`\`\`

After sorting by base, a region can only overlap or touch the last region written, so one pass is enough. The output index never passes the input index, so working in place is safe.

**The trap is the end address.** A region at \`0xFFFF_FFFF_FFFF_F000\` of size \`0x1000\` has \`base + size == 0\`, and a comparison with that end silently drops or duplicates memory. Inclusive last addresses can't wrap for a region that isn't empty. The one remaining \`+ 1\` is guarded by the \`UINT64_MAX\` test.

**Cost.** Insertion sort is O(n²), at most about 2,000 moves for 64 entries, and close to O(n) for the nearly sorted tables firmware produces. It needs no recursion and no second array. For thousands of regions, heapsort keeps both properties at O(n log n).`,
    pitfalls: [
      "Comparing `base + size`, which wraps for the topmost region",
      "Setting the end to that of the later region, which shrinks the result when it was contained in the earlier one",
      "Calling the library's `qsort`, which may recurse or allocate, before there is a heap",
    ],
    followUps: [
      {
        id: "types",
        question: "Regions now carry a type: usable or reserved. Reserved must win where they overlap. What changes?",
        keyPoints: [
          "Merge only regions of the same type; an overlap splits a usable region into up to two pieces",
          "The output can have more entries than the input, so the array needs spare capacity or a separate output",
          "Simple approach: merge each type on its own, then subtract the reserved list from the usable list in one sweep",
        ],
      },
      {
        id: "pages",
        question: "The page allocator wants whole 4 KB pages. How do you round usable and reserved regions?",
        keyPoints: [
          "Usable regions shrink: base rounded up, end rounded down; a region may vanish",
          "Reserved regions grow: base rounded down, end rounded up",
          "Round before the final merge, because rounding can create new contacts and overlaps",
        ],
      },
      {
        id: "mpu",
        question: "The merged list has to be programmed into an MPU with 8 regions, and there are 11. What are your options?",
        keyPoints: [
          "Merge neighbours with the same attributes, or with attributes that can safely be the stricter of the two",
          "Use a background region plus exceptions, where higher-numbered regions take priority (Armv7-M), or subregion disable bits",
          "Fail at boot rather than leave memory unprotected; better, change the linker layout so that fewer regions are needed",
        ],
      },
    ],
    lessons: ["systems-data-structures", "integer-types-and-promotion", "memory-map-and-buses"],
    code: mergeRegionsCode,
  },
  {
    slug: "driver-init-order",
    title: "Order drivers by their dependencies",
    category: "dsa",
    level: "intermediate",
    minutes: 12,
    prompt: `A firmware image has up to 64 drivers. Bit \`j\` of \`dep[i]\` is set if driver \`i\` needs driver \`j\` to be initialised first. Write

\`\`\`c
int init_order(const uint64_t *dep, unsigned n, uint8_t *order);
\`\`\`

which fills \`order\` with a valid sequence and returns 0, or returns −1 if there is none. When several drivers are ready, take the lowest number, so the order never changes between builds. Name the algorithm, give its complexity, and say what the firmware should do on −1.`,
    rubric: [
      { id: "topo", label: "Topological sort (Kahn): repeatedly take a driver whose dependencies are all done", critical: true },
      { id: "cycle", label: "Detects a cycle: drivers remain but none is ready; includes a driver that needs itself or one that doesn't exist", critical: true },
      { id: "bitmask", label: "Uses the bit masks: ready means `(dep[i] & ~done) == 0`, one operation per driver" },
      { id: "shift", label: "Shifts a 64-bit one (`1ull << i`); `1 << i` is undefined from bit 31 upwards" },
      { id: "policy", label: "Policy for −1: catch it at build time; at run time report the drivers involved, start only what is safe" },
    ],
    modelAnswer: `\`\`\`c
#include <stdint.h>

int init_order(const uint64_t *dep, unsigned n, uint8_t *order) {
    uint64_t done = 0;
    for (unsigned k = 0; k < n; k++) {
        unsigned i = 0;
        while (i < n && (((done >> i) & 1) || (dep[i] & ~done))) i++;  /* done already, or not ready */
        if (i == n) return -1;                                         /* none is ready: a cycle */
        order[k] = (uint8_t)i;
        done |= 1ull << i;
    }
    return 0;
}
\`\`\`

This is Kahn's topological sort with sets as bit masks. Each round scans for the lowest driver that isn't done and has no missing dependency. If a round finds none, the remaining drivers wait for each other, or for a driver that doesn't exist.

**Cost.** n rounds of at most n checks: 64 × 64 = 4,096 steps, a few tens of microseconds on a Cortex-M at boot, with no memory beyond one mask. For thousands of nodes, use adjacency lists with in-degree counts and a queue: O(V + E), or a heap in place of the queue to keep the lowest-first rule.

**On −1.** The dependency table is fixed at build time, so check it there and fail the build. If it can depend on the hardware, log which drivers are left (\`~done\`), start the ones that were ordered, and enter a degraded mode instead of hanging.`,
    pitfalls: [
      "Looping forever when no driver is ready",
      "Using `1 << i` for up to 64 drivers",
      "Recursive depth-first search without a visited state, which never returns on a cycle",
    ],
    followUps: [
      {
        id: "parallel",
        question: "Some drivers take 50 ms to initialise, and you have two cores. How do you shorten the boot?",
        keyPoints: [
          "Start every ready driver as soon as a core is free, not in one fixed sequence",
          "The limit is the longest dependency chain (critical path), whatever the number of cores",
          "Prefer the driver with the longest remaining path; split waiting from work so one core can overlap hardware delays",
        ],
      },
      {
        id: "defer",
        question: "Linux has no table like this for device drivers. How does it cope with a missing dependency?",
        keyPoints: [
          "A probe that finds a resource missing returns `-EPROBE_DEFER`; the driver core retries it after other drivers have bound",
          "Device links (`fw_devlink`) derived from firmware tables order suppliers before consumers and avoid many of the retries",
          "A dependency that never appears leaves the device in the deferred list, visible in debugfs `devices_deferred`",
        ],
      },
      {
        id: "shutdown",
        question: "What order do you use for shutdown or suspend, and why?",
        keyPoints: [
          "The reverse of the initialisation order: consumers stop before the services they use",
          "Reversing the actual sequence is safer than sorting again",
          "If initialisation failed halfway, undo only the drivers that were started",
        ],
      },
    ],
    lessons: ["systems-data-structures", "bit-manipulation", "platform-drivers"],
    code: initOrderCode,
  },

  // ─── Memory debugging ──────────────────────────────────────────────────────
  {
    slug: "corrupted-global",
    title: "A configuration variable changes by itself",
    category: "memory-debugging",
    level: "intermediate",
    minutes: 10,
    prompt: `On a bare-metal Cortex-M4 product, a global \`g_config.gain\` occasionally changes from 12 to 0 during operation. Nobody writes it after start-up. How do you find the culprit? Be concrete about tools and the order you would use them.`,
    rubric: [
      { id: "map", label: "Checks the linker map file for what sits immediately before g_config (likely an overflowing buffer)", critical: true },
      { id: "watch", label: "Sets a hardware data watchpoint (DWT comparator / GDB `watch`) on the address to catch the writer's PC", critical: true },
      { id: "host", label: "Runs the logic on the host under AddressSanitizer / Valgrind if it can be built there" },
      { id: "dma", label: "Considers non-CPU writers: DMA with a wrong address/length, which a CPU watchpoint will not catch" },
      { id: "fix", label: "Fixes the root cause (bounds check) and adds a regression test, not just moving the variable" },
    ],
    modelAnswer: `1. **Look at the neighbours.** The map file (or \`nm -n\`) shows what is allocated just before \`g_config\`. A receive buffer there is the prime suspect: an overflow by a few bytes lands in \`gain\`.
2. **Catch the writer.** Set a hardware watchpoint on \`&g_config.gain\`: \`watch -l g_config.gain\` in GDB over SWD, or program a DWT comparator directly to trap via DebugMonitor in the field. The stop shows the exact PC and call stack of the bad write. Watchpoints cost nothing at run time, unlike software checks.
3. **Reproduce on the host.** If the parser or buffer code builds natively, run it under AddressSanitizer with recorded input: it reports the overflowing write with a stack trace.
4. **If the watchpoint never fires but the value still changes,** the writer is not the CPU: check DMA descriptors (length, destination) and cache maintenance that could write back stale lines.
5. **Fix the cause** (missing length check), add a unit test with the oversized input, and consider guard words or MPU regions around critical data to turn silent corruption into an immediate fault.`,
    pitfalls: [
      "Adding printf everywhere — it changes timing and memory layout and may hide the bug",
      "Moving g_config elsewhere so the symptom disappears",
      "Not considering DMA as the writer",
    ],
    followUps: [
      {
        id: "mpu",
        question: "How could the MPU turn this into an immediate, diagnosable fault?",
        keyPoints: [
          "Place a small no-access region (guard) between buffers and critical data, or make config read-only after init",
          "The overflowing write then raises a MemManage fault with MMFAR holding the address",
          "MPU region size/alignment constraints (e.g. power-of-two on Armv7-M) shape the layout",
        ],
      },
      {
        id: "stack",
        question: "The variable is a local in a task instead of a global. What changes in your approach?",
        keyPoints: [
          "Suspect stack overflow of that task or a neighbouring one",
          "Stack painting and high-water marks, RTOS stack overflow checks",
          "Watchpoints still work but the address differs per call; break at entry and set it then",
        ],
      },
      {
        id: "release",
        question: "The bug only appears in the -O2 release build. Name two likely reasons.",
        keyPoints: [
          "Undefined behaviour (out-of-bounds, uninitialised read) the optimiser exploits differently",
          "Different layout or inlining moves which variable gets overwritten",
          "Timing changes expose a race (missing volatile/atomic)",
        ],
      },
    ],
    lessons: ["memory-corruption-debugging", "linker-scripts", "swd-and-gdb"],
  },
  {
    slug: "rtos-stack-overflow",
    title: "Sporadic HardFault under load",
    category: "memory-debugging",
    level: "advanced",
    minutes: 15,
    prompt: `An RTOS-based controller HardFaults roughly once a day under heavy network traffic. The fault handler only resets the board. Describe how you would instrument the product to find the cause, and what evidence would point to a stack overflow versus a wild pointer.`,
    rubric: [
      { id: "capture", label: "Fault handler captures the stacked frame (PC, LR, xPSR) and CFSR/HFSR/MMFAR/BFAR to non-volatile or no-init RAM before reset", critical: true },
      { id: "decode", label: "Decodes CFSR bits (e.g. STKERR/MSTKERR for stacking faults, IACCVIOL/DACCVIOL, PRECISERR with BFARVALID)", critical: true },
      { id: "watermark", label: "Stack painting/high-water marks per task, RTOS overflow hooks, and -fstack-usage / call-graph worst case" },
      { id: "guard", label: "MPU guard region at the bottom of each task stack (or PSPLIM on Armv8-M) to fault at the overflow, not later" },
      { id: "evidence", label: "Distinguishes: SP near/below stack limit, stacking errors, recursion or big locals → overflow; random PC/BFAR in unrelated memory → wild pointer" },
    ],
    modelAnswer: `**Capture before reset.** In the HardFault handler (naked, first instructions), pick MSP or PSP from EXC_RETURN bit 2, copy the stacked R0–R3, R12, LR, PC and xPSR, plus CFSR, HFSR, MMFAR and BFAR, into a \`.noinit\` RAM section with a magic number. Log it after the next boot. That turns "it resets once a day" into a PC and a fault type.

**Read the evidence.**
- CFSR stacking errors (MSTKERR or STKERR) mean the core faulted while pushing the exception frame: the stack pointer was outside valid memory, a strong sign of overflow.
- PRECISERR with BFARVALID gives the exact bad data address. Address 0 plus a small offset suggests a NULL struct pointer. An address in another task's stack or a freed buffer suggests a wild or stale pointer.
- A PC that is not in \`.text\` suggests a corrupted return address: stack smashing or overflow.

**Instrument stacks.** Paint each task stack with a pattern at creation, report high-water marks under the heavy-traffic test, and enable the RTOS overflow check. Compile with \`-fstack-usage\` and compute the worst path including ISR nesting on the main stack. Put an MPU no-access guard (or PSPLIM on Armv8-M) at each stack's limit so an overflow faults at the first bad push, not a day later.

The network-load correlation suggests a deep call path in the stack's receive code or a large local buffer: measure before resizing.`,
    pitfalls: [
      "Only increasing all stack sizes without measuring",
      "Reading the fault registers after the handler already did more stacking or a reset",
      "Ignoring that ISRs use the main stack and add to it at the worst moment",
    ],
    followUps: [
      {
        id: "imprecise",
        question: "CFSR shows IMPRECISERR. Why is the stacked PC misleading, and what can you do?",
        keyPoints: [
          "A buffered write faulted later, after the PC had moved on; BFAR is not valid",
          "Temporarily disable write buffering (e.g. DISDEFWBUF in ACTLR on Cortex-M3/M4) to make faults precise",
          "Costs performance, so debugging builds only",
        ],
      },
      {
        id: "fpu",
        question: "Why can enabling the FPU in a task suddenly cause stack overflows?",
        keyPoints: [
          "The extended exception frame adds the FP registers (S0–S15, FPSCR) to each stacking",
          "Lazy stacking reserves the space even if not saved",
          "Context switch also saves S16–S31; stack budgets must include it",
        ],
      },
      {
        id: "field",
        question: "How do you get this data from units already deployed?",
        keyPoints: [
          "Persist a fault record (no-init RAM or flash) and upload it with telemetry or read it at service",
          "Include firmware build ID so addresses map to the right ELF",
          "Rate-limit and protect the logging path so it cannot fault itself",
        ],
      },
    ],
    lessons: ["hardfault-analysis", "memory-corruption-debugging", "tasks-and-scheduling"],
  },
  {
    slug: "dma-use-after-free",
    title: "Random slab corruption after a device timeout",
    category: "memory-debugging",
    level: "senior",
    minutes: 20,
    prompt: `On an embedded Linux product, kernel crashes appear in unrelated subsystems: corrupted list pointers in random slab objects. They began after a driver change that, on a command timeout, frees the receive buffer and returns an error. KASAN builds have not reported anything. Explain the probable mechanism, why KASAN is silent, and how you would prove and fix it.`,
    rubric: [
      { id: "mech", label: "Device still owns the buffer: it DMAs into memory after the driver freed it and the slab reused it", critical: true },
      { id: "kasan", label: "KASAN instruments CPU accesses only; device DMA writes bypass it", critical: true },
      { id: "prove", label: "Evidence tools: CONFIG_DMA_API_DEBUG, slab poisoning (slub_debug), an IOMMU to fault late device writes, a pattern check in freed buffers" },
      { id: "fix", label: "Fix: quiesce/reset the device or abort the transfer and wait for completion before unmapping and freeing" },
      { id: "lifecycle", label: "States the ownership rule of the DMA API: unmap only after the device is done; CPU must not touch while device owns" },
    ],
    modelAnswer: `**Mechanism.** On timeout the driver unmaps and frees the buffer, but the command was not aborted, so the device still holds the DMA address. When the device eventually completes, it writes into memory the slab allocator has handed to someone else. The corruption appears in whatever object now lives there, which is why crashes look random.

**Why KASAN is silent.** KASAN instruments loads and stores the CPU executes. A device writing over PCIe or the SoC interconnect never runs instrumented code, so a DMA use-after-free is invisible to it.

**Proving it.**
- Enable \`CONFIG_DMA_API_DEBUG\`: it tracks mappings and warns on API misuse such as freeing or syncing incorrectly.
- Boot with slab poisoning (\`slub_debug=P\` or more for the cache in question): freed objects are filled with a poison pattern and checked on reallocation. Late DMA writes show up as poison overwritten, with the cache and object identified.
- With an IOMMU enabled, unmapping removes the translation: the late device write becomes an IOMMU fault naming the device and IOVA, which is direct proof.
- Correlate crash timing with driver timeout logs.

**Fix.** On timeout, take the device out of the transfer first: issue its abort or reset, wait for the completion or a quiescent status, then \`dma_unmap_*\` and free. If the device cannot be guaranteed stopped, keep the buffer allocated (leak it or park it) rather than free memory a device may write. Add a fault-injection test that forces the timeout path.`,
    pitfalls: [
      "Blaming another subsystem because the crash stack is there",
      "Assuming KASAN coverage means memory safety for DMA",
      "Increasing the timeout instead of fixing the ownership bug",
    ],
    followUps: [
      {
        id: "coherent",
        question: "Would using dma_alloc_coherent instead of streaming mappings have avoided the bug?",
        keyPoints: [
          "No: coherency is about cache visibility, not lifetime; freeing while the device writes is still wrong",
          "Coherent buffers suit long-lived descriptor rings; streaming suits per-transfer data",
          "The fix is ordering: stop device, then free",
        ],
      },
      {
        id: "sync",
        question: "With streaming DMA on a non-coherent SoC, what goes wrong if you read the buffer before dma_sync_single_for_cpu?",
        keyPoints: [
          "Stale cache lines: the CPU may see old data, not what the device wrote",
          "The sync invalidates (or bounces) so the CPU sees device data",
          "Writing to the buffer while the device owns it can also be overwritten by a later cache eviction",
        ],
      },
      {
        id: "iommu-cost",
        question: "The team says IOMMU is disabled for performance. How would you argue for or against enabling it?",
        keyPoints: [
          "Isolation turns silent corruption into attributable faults; security against malicious or buggy devices",
          "Cost: map/unmap overhead and IOTLB misses; measure on the real workload",
          "Mitigations: batching, long-lived mappings, larger pages, or enabling it only for less-trusted devices",
        ],
      },
    ],
    lessons: ["linux-dma-api", "iommu-and-dma-remapping", "kernel-debugging-tracing"],
  },

  // ─── Linux drivers ─────────────────────────────────────────────────────────
  {
    slug: "platform-probe",
    title: "Write a robust platform driver probe",
    category: "linux-drivers",
    level: "intermediate",
    minutes: 15,
    prompt: `Write the \`probe\` function for a platform device described in the device tree with one MMIO region, one interrupt, a clock and a reset line. Show resource acquisition, error handling, and where you register the interrupt. Explain what happens if the clock provider has not probed yet.`,
    rubric: [
      { id: "devm", label: "Uses devm_* APIs (devm_platform_ioremap_resource, devm_clk_get, devm_request_irq) so unwinding is automatic", critical: true },
      { id: "defer", label: "Propagates -EPROBE_DEFER (e.g. via dev_err_probe) when a supplier is not ready; the core retries later", critical: true },
      { id: "order", label: "Initialises driver state and quiesces the hardware before requesting the IRQ, since the handler can run immediately" },
      { id: "errors", label: "Checks every return (IS_ERR/PTR_ERR, irq < 0) and returns errors rather than continuing" },
      { id: "remove", label: "Explains devm teardown order is reverse of acquisition and what still needs manual cleanup" },
    ],
    modelAnswer: `\`\`\`c
static int foo_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	struct foo *f;
	int irq, ret;

	f = devm_kzalloc(dev, sizeof(*f), GFP_KERNEL);
	if (!f)
		return -ENOMEM;

	f->base = devm_platform_ioremap_resource(pdev, 0);
	if (IS_ERR(f->base))
		return PTR_ERR(f->base);

	f->clk = devm_clk_get_enabled(dev, NULL);
	if (IS_ERR(f->clk))
		return dev_err_probe(dev, PTR_ERR(f->clk), "clock\\n");

	f->rst = devm_reset_control_get_exclusive(dev, NULL);
	if (IS_ERR(f->rst))
		return dev_err_probe(dev, PTR_ERR(f->rst), "reset\\n");
	reset_control_deassert(f->rst);

	foo_hw_init(f);                       /* interrupts masked in hardware */
	platform_set_drvdata(pdev, f);

	irq = platform_get_irq(pdev, 0);
	if (irq < 0)
		return irq;
	ret = devm_request_irq(dev, irq, foo_irq, 0, dev_name(dev), f);
	if (ret)
		return ret;

	foo_hw_unmask(f);
	return 0;
}
\`\`\`

If the clock provider has not probed, \`devm_clk_get_enabled\` returns \`-EPROBE_DEFER\`. Returning it puts the device on the deferred list, and the core retries probing after other drivers bind. \`dev_err_probe\` records the reason (visible in \`/sys/kernel/debug/devices_deferred\`) without spamming the log. devm resources are released in reverse order when probe fails or the device is removed. The reset line deasserted above has no devm undo here, so production code would add one with \`devm_add_action_or_reset\`.`,
    pitfalls: [
      "Requesting the IRQ before the private data the handler uses is set up",
      "Printing an error and failing permanently on -EPROBE_DEFER",
      "Mixing devm and manual frees, causing double frees in remove",
    ],
    followUps: [
      {
        id: "shared",
        question: "The interrupt line is shared with another device. What must change in the handler?",
        keyPoints: [
          "Request with IRQF_SHARED and a unique dev_id",
          "Handler reads its own status and returns IRQ_NONE if its device did not interrupt",
          "Returning IRQ_HANDLED wrongly hides a stuck line; repeated IRQ_NONE lets the kernel detect it",
        ],
      },
      {
        id: "pm",
        question: "How would you add runtime power management so the clock is off when idle?",
        keyPoints: [
          "pm_runtime_enable in probe; runtime_suspend/resume callbacks gate clock and power",
          "pm_runtime_resume_and_get before hardware access, pm_runtime_put_autosuspend after",
          "Register accesses while suspended can hang the bus or read garbage",
        ],
      },
      {
        id: "devm-irq-race",
        question: "Why can devm_request_irq cause a use-after-free at remove time?",
        keyPoints: [
          "devm frees the IRQ late (reverse order), after remove() may have torn down state the handler uses",
          "If the device can still interrupt, the handler runs on freed or disabled resources",
          "Mask the hardware interrupt in remove, or order devm actions so the IRQ is freed first",
        ],
      },
    ],
    lessons: ["platform-drivers", "devm-managed-resources", "device-tree-fundamentals"],
  },
  {
    slug: "threaded-irq-i2c",
    title: "Interrupt handling for an I2C sensor",
    category: "linux-drivers",
    level: "advanced",
    minutes: 15,
    prompt: `An accelerometer on I2C asserts a level-triggered, active-low interrupt when a FIFO has data. Reading the FIFO and clearing the interrupt takes about 300 µs of I2C transfers. Design the interrupt handling in the Linux driver and justify each choice.`,
    rubric: [
      { id: "sleep", label: "I2C transfers can sleep, so they cannot run in hard IRQ context", critical: true },
      { id: "threaded", label: "Uses request_threaded_irq (or devm_) with a NULL primary handler and a thread function", critical: true },
      { id: "oneshot", label: "IRQF_ONESHOT keeps the level-triggered line masked until the thread finishes, avoiding an interrupt storm" },
      { id: "dt", label: "Trigger type comes from the device tree (IRQ_TYPE_LEVEL_LOW), not hard-coded" },
      { id: "latency", label: "Discusses latency: thread scheduling delay, priority (SCHED_FIFO 50 by default), and FIFO depth sizing to cover it" },
    ],
    modelAnswer: `- **No I2C in hard IRQ.** I2C controller drivers wait for transfer completion and may sleep; sleeping in hard interrupt context is a bug.
- **Threaded IRQ:** \`devm_request_threaded_irq(dev, irq, NULL, accel_thread, IRQF_ONESHOT, "accel", st)\`. With a NULL primary handler, the core's default primary just wakes the thread.
- **IRQF_ONESHOT** is required here (the core refuses a NULL primary handler without it). The line stays masked until the thread returns. For a level-triggered interrupt this is essential: the line stays asserted until the FIFO is read over I2C, and unmasking earlier would re-fire continuously.
- **Trigger type from DT:** \`interrupts = <17 IRQ_TYPE_LEVEL_LOW>\`. Level is preferable to edge here because an edge can be missed while masked; a level stays asserted until serviced.
- **The thread:** read the FIFO count, burst-read the samples, push them to the IIO buffer, then return \`IRQ_HANDLED\`.
- **Latency:** IRQ threads run as SCHED_FIFO priority 50 by default, so a scheduling delay adds to the 300 µs transfer. Size the FIFO watermark so the data arriving during the worst-case delay does not overflow. On PREEMPT_RT, all handlers are threaded anyway, and priorities can be tuned with \`chrt\`.`,
    pitfalls: [
      "Calling i2c_transfer from the hard IRQ handler",
      "Omitting IRQF_ONESHOT with a level-triggered line (interrupt storm)",
      "Using a workqueue without masking the level interrupt first",
    ],
    followUps: [
      {
        id: "timestamp",
        question: "You need accurate sample timestamps. Where do you take them?",
        keyPoints: [
          "In the primary (hard) handler, which runs at interrupt time: capture ktime/iio_get_time_ns there",
          "The thread runs later by a variable delay; timestamps taken there carry that jitter",
          "Hard handler returns IRQ_WAKE_THREAD after storing the timestamp",
        ],
      },
      {
        id: "spurious",
        question: "Logs show 'nobody cared' and the IRQ gets disabled. What does that mean and what are likely causes?",
        keyPoints: [
          "The kernel saw many interrupts that every handler answered IRQ_NONE, so it disabled the line",
          "Wrong trigger polarity/type, or handler not clearing the source",
          "Shared line where the real owner has no handler registered",
        ],
      },
      {
        id: "suspend",
        question: "The sensor should wake the system from suspend on motion. What is needed?",
        keyPoints: [
          "device_init_wakeup and enable_irq_wake on the interrupt in suspend",
          "The interrupt controller and pin must support wake; configured in DT",
          "Handle the interrupt that arrives during resume without losing it",
        ],
      },
    ],
    lessons: ["linux-interrupt-handling", "i2c-spi-client-drivers", "iio-and-input"],
  },
  {
    slug: "rx-ring-driver",
    title: "Design a DMA receive ring driver",
    category: "linux-drivers",
    level: "senior",
    minutes: 25,
    prompt: `Design the receive path of a Linux driver for a PCIe device that writes packets into host memory through a descriptor ring (512 descriptors, each with a buffer address, length and an OWN bit). Cover memory allocation, ownership hand-off, ordering, interrupt mitigation, and what you do when buffers run out.`,
    rubric: [
      { id: "alloc", label: "Descriptor ring in coherent memory (dma_alloc_coherent); packet buffers via streaming mappings or a page pool", critical: true },
      { id: "own", label: "Ownership protocol: driver sets OWN=device after filling the address; device clears it after writing; driver reads status first", critical: true },
      { id: "barriers", label: "Ordering: dma_rmb() between reading OWN/status and reading length/data; dma_wmb() before giving a descriptor back; doorbell after wmb", critical: true },
      { id: "napi", label: "Interrupt mitigation with NAPI: disable device interrupt, poll with a budget, re-enable when done; or hardware coalescing" },
      { id: "refill", label: "Refill strategy: allocate replacements before passing buffers up; on allocation failure drop the packet and reuse the buffer" },
      { id: "sync", label: "dma_sync_single_for_cpu before reading a streaming buffer (non-coherent platforms)" },
    ],
    modelAnswer: `**Memory.** The 512-entry descriptor ring lives in \`dma_alloc_coherent\` memory, because both sides read and write it continuously. Packet buffers are streaming mappings, today usually from the \`page_pool\` API, which keeps pages DMA-mapped and recycles them.

**Ownership.** Initially the driver fills each descriptor with a buffer's DMA address, then sets OWN=device. The device writes a packet, writes length and status, then clears OWN. The driver's poll loop checks OWN at the next-to-clean index; if it is still device-owned, the ring is drained.

**Ordering.** After seeing OWN cleared, call \`dma_rmb()\` before reading length/status, so those reads cannot be satisfied with values older than the OWN read. When returning a descriptor, write the new address, then \`dma_wmb()\`, then set OWN, so the device never sees OWN with a stale address. After a batch, a \`writel()\` to the tail/doorbell register; \`writel\` includes the barrier needed to order prior memory writes before the MMIO write.

**Interrupt mitigation.** The interrupt handler masks the device's RX interrupt and calls \`napi_schedule\`. The NAPI poll processes up to its budget (typically 64 packets): sync each buffer for the CPU, build an skb (or XDP), and hand it up with \`napi_gro_receive\`. If it finishes under budget, call \`napi_complete_done\` and unmask. Hardware interrupt coalescing (timer or packet count) further cuts interrupt rate at the cost of latency.

**Running out of buffers.** Never pass a buffer up the stack without a replacement for the slot. If allocation fails, drop that packet, count it (\`rx_dropped\`), and give the same buffer back to the device. The ring stays full and the device never stalls on an empty ring.`,
    pitfalls: [
      "No dma_rmb between the OWN check and reading the length (works on x86, fails on Arm)",
      "Setting OWN before writing the buffer address",
      "Processing an unbounded number of packets in the interrupt handler (livelock under load)",
    ],
    followUps: [
      {
        id: "xdp",
        question: "Where would XDP hook into this path and what constraint does it put on buffers?",
        keyPoints: [
          "XDP runs in the NAPI poll on the raw buffer before an skb is allocated",
          "Needs headroom in the buffer and usually one packet per page (or page fragment rules)",
          "Actions (drop, pass, redirect, tx) must be handled, including recycling for drops",
        ],
      },
      {
        id: "wrap",
        question: "How do head and tail indices avoid confusing a full ring with an empty one?",
        keyPoints: [
          "Leave one slot empty, or use free-running counters masked by ring size",
          "The OWN bit itself disambiguates per descriptor",
          "Some devices use a phase/generation bit that flips each wrap",
        ],
      },
      {
        id: "multiqueue",
        question: "Throughput is capped by one CPU. How do you scale receive?",
        keyPoints: [
          "Multiple RX queues with RSS hashing flows to queues, one NAPI and MSI-X vector per queue",
          "Pin vectors to CPUs (IRQ affinity) near the NUMA node of the device",
          "Keep a flow on one queue to preserve per-flow ordering",
        ],
      },
    ],
    lessons: ["linux-dma-api", "coherence-and-barriers", "pcie-driver-basics"],
  },

  // ─── Multithreading ────────────────────────────────────────────────────────
  {
    slug: "flag-handoff-ordering",
    title: "Why does the data arrive before the flag?",
    category: "multithreading",
    level: "intermediate",
    minutes: 10,
    prompt: `Core 0 runs \`data = compute(); ready = 1;\` and core 1 runs \`while (!ready) {} use(data);\`. Both variables are plain \`int\`. On a dual-core Arm Cortex-A system, core 1 sometimes uses stale \`data\`. Explain every reason this can fail and fix it portably in C11.`,
    rubric: [
      { id: "compiler", label: "Compiler may hoist the load of ready out of the loop or reorder stores (data race is undefined behaviour)", critical: true },
      { id: "hardware", label: "Arm is weakly ordered: stores can become visible, and loads can be satisfied, out of program order across cores", critical: true },
      { id: "fix", label: "Fix: ready as _Atomic with store-release on the writer and load-acquire on the reader" },
      { id: "volatile", label: "Explains why volatile alone is not enough (no inter-core ordering, still a data race)" },
      { id: "cost", label: "Mentions what release/acquire compile to (e.g. STLR/LDAR on AArch64, or DMB) and that seq_cst is stronger than needed" },
    ],
    modelAnswer: `Two independent failures:

1. **The compiler.** A data race on plain \`int\` is undefined behaviour in C11, so the compiler may assume \`ready\` does not change inside the loop: load it once, spin forever. It may also reorder the two stores on core 0, since they are unrelated as far as single-threaded semantics are concerned.
2. **The hardware.** Armv8-A is weakly ordered. Core 0's store to \`ready\` can become visible to core 1 before its store to \`data\`, and core 1 can satisfy the load of \`data\` early, before it sees \`ready\`.

\`volatile\` fixes neither properly: it forces the loads to happen but adds no inter-core ordering, and the race is still undefined.

\`\`\`c
#include <stdatomic.h>
int data;
atomic_int ready;
/* core 0 */ data = compute(); atomic_store_explicit(&ready, 1, memory_order_release);
/* core 1 */ while (!atomic_load_explicit(&ready, memory_order_acquire)) {} use(data);
\`\`\`

Release makes all earlier writes visible before \`ready\`. Acquire prevents later reads from moving before the load. Together they create a happens-before edge, so \`use(data)\` sees the computed value. On AArch64 these compile to \`STLR\` and \`LDAR\`; \`seq_cst\` would also be correct, but it is stronger than needed. In the Linux kernel the equivalents are \`smp_store_release()\` and \`smp_load_acquire()\`.`,
    pitfalls: [
      "Answering 'add volatile'",
      "Blaming only the cache — caches are coherent; the issue is ordering",
      "Using a full barrier everywhere without explaining why",
    ],
    followUps: [
      {
        id: "x86",
        question: "The same buggy code 'works' on x86. Why, and is it still a bug there?",
        keyPoints: [
          "x86-TSO keeps store-store and load-load order, so the hardware reordering does not happen",
          "Still a data race: the compiler can hoist or reorder, so it is still undefined and can fail after optimisation",
          "Porting to Arm exposes the latent bug",
        ],
      },
      {
        id: "dmb",
        question: "In bare-metal Cortex-M7 code without C11 atomics, how would you write it?",
        keyPoints: [
          "Use `__DMB()` between the data store and the flag store, and after the flag load before reading data",
          "Keep volatile (or a compiler barrier) to stop compiler reordering",
          "On a single core, cross-core ordering is moot but DMA or another bus master may still need barriers",
        ],
      },
      {
        id: "relaxed",
        question: "When is memory_order_relaxed correct?",
        keyPoints: [
          "When only atomicity of that variable matters, not ordering with other data (e.g. a statistics counter)",
          "Still guarantees no torn values and a single modification order per variable",
          "Wrong for publishing data, as here",
        ],
      },
    ],
    lessons: ["memory-model-and-atomics", "coherence-and-barriers", "volatile-and-mmio"],
  },
  {
    slug: "priority-inversion-explain",
    title: "Priority inversion",
    category: "multithreading",
    level: "foundation",
    minutes: 8,
    prompt: `Explain priority inversion with three tasks, what makes it unbounded, and two protocols that fix it. Give a real incident.`,
    rubric: [
      { id: "scenario", label: "Low task holds a mutex, high task blocks on it, medium task preempts low: high waits for medium", critical: true },
      { id: "unbounded", label: "Unbounded because any number of medium-priority tasks can run while low is starved" },
      { id: "pip", label: "Priority inheritance: low runs at high's priority while holding the lock", critical: true },
      { id: "pcp", label: "Priority ceiling (immediate or original): lock raises holder to the ceiling, bounds blocking to one critical section and prevents deadlock" },
      { id: "incident", label: "Mars Pathfinder (1997): watchdog resets on VxWorks, fixed by enabling priority inheritance on the mutex remotely" },
    ],
    modelAnswer: `**Scenario.** Low (L) takes mutex M. High (H) becomes ready, preempts L, and blocks on M. Medium (M-task) becomes ready and, being higher than L, runs. L cannot run to release M, so H waits for M-task, a task it should always beat.

**Unbounded.** H's delay is not limited to L's critical section: it includes all the medium-priority work that arrives, which has no bound.

**Fixes.**
- **Priority inheritance:** while L holds a lock that H wants, L inherits H's priority, so medium tasks cannot preempt it. Blocking is bounded, but chains of locks can still cause multiple blockings, and it does not prevent deadlock.
- **Priority ceiling:** each lock has a ceiling equal to the highest priority of its users. The immediate variant raises the holder to the ceiling on lock. A task is blocked at most once, by one critical section, and deadlock is impossible. This makes the blocking term in response-time analysis computable.

**Incident.** Mars Pathfinder, 1997. A low-priority meteorological task held a mutex on the information bus. The high-priority bus management task blocked on it, and medium-priority communication tasks ran. A watchdog detected the missed deadline and reset the system repeatedly. JPL reproduced it on the ground and enabled priority inheritance on that mutex in VxWorks by uploading a patch.`,
    pitfalls: [
      "Describing only bounded inversion (L simply holding the lock) and calling it the problem",
      "Saying inheritance prevents deadlock",
      "Using a semaphore (no owner) and expecting inheritance to work",
    ],
    followUps: [
      {
        id: "semaphore",
        question: "Why can't priority inheritance be applied to a counting semaphore used for signalling?",
        keyPoints: [
          "A semaphore has no owner, so there is no task to boost",
          "Mutexes track their owner, enabling inheritance",
          "Use a mutex for mutual exclusion, semaphores for signalling",
        ],
      },
      {
        id: "isr",
        question: "Can priority inversion involve an ISR?",
        keyPoints: [
          "ISRs cannot block on a mutex, but long ISRs or masked interrupt windows delay high-priority tasks",
          "Deferring work from ISR to a task at the wrong priority creates inversion",
          "Interrupt-disable sections act like a ceiling at the top priority",
        ],
      },
      {
        id: "linux",
        question: "How does PREEMPT_RT Linux handle this for kernel locks?",
        keyPoints: [
          "spinlock_t becomes an rt_mutex-based sleeping lock with priority inheritance",
          "raw_spinlock_t remains a true spinning lock for the few places that need it",
          "User space can request PI with PTHREAD_PRIO_INHERIT mutexes (futex PI)",
        ],
      },
    ],
    lessons: ["priority-inversion", "queues-and-semaphores", "rt-schedulability-analysis"],
  },
  {
    slug: "lock-free-queue-review",
    title: "Review a lock-free MPMC queue",
    category: "multithreading",
    level: "senior",
    minutes: 20,
    prompt: `A colleague submits a lock-free stack used by several producer and consumer threads:

\`\`\`c
typedef struct node { struct node *next; void *val; } node;
_Atomic(node *) top;
void push(node *n) {
    node *t;
    do { t = atomic_load(&top); n->next = t; }
    while (!atomic_compare_exchange_weak(&top, &t, n));
}
node *pop(void) {
    node *t, *nx;
    do { t = atomic_load(&top); if (!t) return NULL; nx = t->next; }
    while (!atomic_compare_exchange_weak(&top, &t, nx));
    return t;   /* caller frees t */
}
\`\`\`

Review it. What are the bugs, how would they show up, and what would you require before merging?`,
    rubric: [
      { id: "aba", label: "ABA in pop: top changes X→Y→X between reading nx and the CAS, so CAS succeeds with a stale next", critical: true },
      { id: "reclaim", label: "Use-after-free: pop reads t->next while another thread may have popped and freed t", critical: true },
      { id: "fixes", label: "Fixes: tagged pointer / double-width CAS, hazard pointers, epoch/RCU reclamation, or never freeing nodes (pool)" },
      { id: "test", label: "Testing: stress with many threads, TSan, and model checking or formal argument; lock-free bugs rarely show in unit tests" },
      { id: "judgement", label: "Questions whether lock-free is needed: a mutex-based queue may be simpler and fast enough; asks for measurements" },
    ],
    modelAnswer: `**Bug 1: ABA.** Thread A in \`pop\` reads \`t = X\` and \`nx = X->next = Y\`, then is preempted. Thread B pops X, pops Y, pushes X back (reused memory). Now \`top = X\` but \`X->next\` is something else. A's CAS compares only the pointer, sees X, succeeds, and sets \`top = Y\`, a node that is in use or freed. The stack is corrupted.

**Bug 2: unsafe memory reclamation.** Between reading \`t\` and reading \`t->next\`, another thread can pop \`t\` and free it. The read of \`t->next\` is then a use-after-free, which may even fault if the memory was unmapped.

**How they show up.** Rare, load-dependent corruption: lost nodes, nodes returned twice, crashes far from the queue. Usually only under heavy contention or on many-core machines, never in a unit test.

**Fixes.** For ABA: pair the pointer with a version counter and use a double-width CAS (\`cmpxchg16b\` on x86-64, \`CASP\` or LL/SC on AArch64), or rely on LL/SC semantics. For reclamation: hazard pointers, epoch-based reclamation or RCU, or allocate nodes from a pool that is never freed back to the OS (ABA protection is still needed).

**Before merging:** a reason it must be lock-free (an ISR or real-time thread that cannot block, or measured lock contention), a stress test across many threads under TSan, and ideally a model check (e.g. CDSChecker, GenMC) or a written correctness argument. Otherwise a mutex-protected queue is simpler, and uncontended mutexes are cheap.`,
    pitfalls: [
      "Finding ABA but missing the use-after-free on t->next",
      "Suggesting volatile or a memory barrier as the fix",
      "Approving because the stress test passed once",
    ],
    followUps: [
      {
        id: "ordering",
        question: "The code uses default seq_cst atomics. Which orderings are actually needed?",
        keyPoints: [
          "Push CAS needs release so n->next and n->val are visible before n is published",
          "Pop load needs acquire so reading t->next sees the pushed node's contents",
          "seq_cst is correct but may cost extra barriers on weak architectures",
        ],
      },
      {
        id: "progress",
        question: "Is this stack wait-free, lock-free, or obstruction-free? What does that mean for a real-time thread?",
        keyPoints: [
          "Lock-free: some thread always makes progress, but an individual thread can retry forever under contention",
          "Wait-free bounds every thread's steps; rarer and more complex",
          "For hard real time, lock-free retry loops still need a bound on contention to compute WCET",
        ],
      },
      {
        id: "kernel",
        question: "How does the Linux kernel commonly solve the reclamation problem for read-mostly structures?",
        keyPoints: [
          "RCU: readers run without locks inside rcu_read_lock sections",
          "Writers publish with rcu_assign_pointer and free after a grace period (synchronize_rcu / call_rcu)",
          "A grace period guarantees no reader still holds the old pointer",
        ],
      },
    ],
    lessons: ["lock-free-programming", "memory-model-and-atomics", "concurrency-bug-debugging"],
  },

  // ─── Architecture ──────────────────────────────────────────────────────────
  {
    slug: "dma-cache-maintenance",
    title: "DMA and the data cache",
    category: "architecture",
    level: "intermediate",
    minutes: 10,
    prompt: `On a Cortex-M7 with the data cache enabled (write-back), a UART receives through DMA into a buffer and transmits from another buffer. Received data is sometimes stale and transmitted data is sometimes old. Explain why and the cache maintenance needed for each direction, including buffer alignment.`,
    rubric: [
      { id: "tx", label: "TX: CPU writes sit in the cache; clean (write back) the buffer range before starting DMA", critical: true },
      { id: "rx", label: "RX: invalidate the buffer range before reading after DMA completes (and before starting, to avoid dirty evictions)", critical: true },
      { id: "align", label: "Buffers aligned to and sized in multiples of the 32-byte cache line, or invalidation destroys neighbouring data" },
      { id: "alt", label: "Alternatives: MPU region marked non-cacheable for DMA buffers, or DTCM which is not cached" },
      { id: "barrier", label: "DSB after maintenance so it completes before the DMA is started" },
    ],
    modelAnswer: `The M7's data cache is not coherent with the DMA controller. The DMA reads and writes main memory; the CPU may read and write cached copies.

- **TX (memory to peripheral):** the CPU's writes to the TX buffer may still be dirty in the cache, so DMA transmits old memory contents. Before starting the DMA: \`SCB_CleanDCache_by_Addr(buf, len)\`, then \`__DSB()\`.
- **RX (peripheral to memory):** after DMA writes memory, the CPU may still hit stale lines from an earlier read. After completion and before reading: \`SCB_InvalidateDCache_by_Addr(buf, len)\`. Also invalidate (or clean-invalidate) before starting, so a dirty line from earlier CPU use is not evicted over the DMA's fresh data mid-transfer.
- **Alignment:** maintenance works on whole 32-byte lines. If the RX buffer shares a line with another variable, invalidating it discards that variable's pending write, or a CPU write to the variable dirties the line and its eviction overwrites DMA data. Align buffers with \`__attribute__((aligned(32)))\` and round sizes up to 32.
- **Simpler alternatives:** place DMA buffers in a region the MPU marks non-cacheable or shareable, or in DTCM (uncached; check the DMA can reach it on the specific part). This trades CPU access speed for simplicity.`,
    pitfalls: [
      "Swapping clean and invalidate",
      "Ignoring alignment, causing corruption of variables next to the buffer",
      "Disabling the whole data cache as the fix",
    ],
    followUps: [
      {
        id: "linux",
        question: "How does Linux hide this from drivers?",
        keyPoints: [
          "The DMA API: dma_map_single/dma_unmap_single and dma_sync_* perform the cache maintenance per architecture",
          "dma_alloc_coherent returns memory that is coherent (uncached mapping on non-coherent systems)",
          "Drivers must follow ownership rules but never issue cache instructions directly",
        ],
      },
      {
        id: "coherent",
        question: "What does a hardware-coherent interconnect (e.g. ACE-Lite / CCI) change?",
        keyPoints: [
          "DMA masters snoop CPU caches, so explicit clean/invalidate is unnecessary for coherent devices",
          "The device must be marked dma-coherent (in DT) so the kernel skips maintenance",
          "Snooping adds latency and interconnect traffic",
        ],
      },
      {
        id: "speculative",
        question: "Why must you invalidate after the DMA completes even if you invalidated before starting?",
        keyPoints: [
          "The CPU can speculatively prefetch lines of the buffer into the cache during the transfer",
          "Those lines hold pre-DMA data and would be read as stale",
          "Hence the invalidate after completion is mandatory on cores that speculate (Cortex-M7, Cortex-A)",
        ],
      },
    ],
    lessons: ["caches-and-coherency", "dma", "coherence-and-barriers"],
  },
  {
    slug: "exception-levels-boot",
    title: "Exception levels, TrustZone and the boot chain",
    category: "architecture",
    level: "advanced",
    minutes: 15,
    prompt: `Walk me through an Armv8-A SoC from reset to a running Linux kernel. Name what runs at each exception level and security state, what each stage verifies, and how Linux later asks the secure world to power a core on.`,
    rubric: [
      { id: "els", label: "EL0 apps, EL1 kernel, EL2 hypervisor, EL3 secure monitor; Secure vs Non-secure states", critical: true },
      { id: "chain", label: "Boot ROM (EL3) → BL2/SPL → BL31 (EL3 runtime, TF-A) + optional BL32 (secure OS, S-EL1) → BL33 (U-Boot/UEFI, NS-EL2/EL1) → Linux", critical: true },
      { id: "verify", label: "Chain of trust: each stage verifies the next stage's signature, rooted in a ROM key / fused key hash" },
      { id: "psci", label: "PSCI via SMC to EL3 for CPU_ON/CPU_OFF/SYSTEM_RESET; enable-method = \"psci\" in DT" },
      { id: "el2", label: "Notes Linux may boot at EL2 (to support KVM) and drops to EL1 or runs with VHE" },
    ],
    modelAnswer: `**Exception levels:** EL0 user applications, EL1 OS kernel, EL2 hypervisor, EL3 secure monitor. The security state is Secure or Non-secure; EL3 is always secure and switches between them.

**Boot chain** (Trusted Firmware-A naming):
1. **Boot ROM (BL1, EL3, secure):** immutable code. It loads the next stage from flash and verifies its signature against a public key whose hash is fused into the SoC (root of trust).
2. **BL2 (secure, often EL1 or EL3 depending on platform):** initialises DRAM, then loads and verifies BL31, an optional BL32 and BL33.
3. **BL31 (EL3 runtime):** stays resident as the secure monitor, handling SMCs, PSCI and world switches.
4. **BL32 (optional, S-EL1):** a trusted OS such as OP-TEE.
5. **BL33 (Non-secure EL2 or EL1):** U-Boot or UEFI firmware, which loads and verifies the kernel, device tree and initramfs (FIT image signatures or UEFI Secure Boot).
6. **Linux** enters at NS-EL2 if available, so KVM can use it (or VHE runs the kernel at EL2), otherwise EL1.

**Powering a secondary core.** The device tree says \`enable-method = "psci"\`. Linux issues an \`SMC\` with the PSCI \`CPU_ON\` function ID, the target MPIDR and an entry point. BL31 at EL3 powers the core through the platform's power controller and releases it at the given entry in the non-secure world. The same interface handles \`CPU_OFF\`, \`SYSTEM_SUSPEND\` and \`SYSTEM_RESET\`.`,
    pitfalls: [
      "Putting the kernel at EL2 'because it is privileged' without explaining virtualisation",
      "Describing secure boot as one signature check instead of a chain",
      "Not knowing how secondary CPUs are started",
    ],
    followUps: [
      {
        id: "rollback",
        question: "An attacker reflashes an older, signed firmware with a known vulnerability. How is that prevented?",
        keyPoints: [
          "Anti-rollback: a monotonic security version in the image compared against fuses or an RPMB counter",
          "Increment the counter only after the new image is proven good",
          "Signature alone does not stop downgrade",
        ],
      },
      {
        id: "tee",
        question: "Why would a product run OP-TEE in S-EL1 and what talks to it?",
        keyPoints: [
          "To isolate keys and sensitive operations from a compromised Linux (e.g. DRM, key storage, attestation)",
          "Linux talks to it through the TEE driver via SMC calls routed by the EL3 monitor",
          "Secure memory is protected by TZASC/TZC so non-secure masters cannot read it",
        ],
      },
      {
        id: "gic",
        question: "How are interrupts split between the secure and non-secure worlds?",
        keyPoints: [
          "GIC interrupt groups: Group 0 and Secure Group 1 for the secure world, Non-secure Group 1 for Linux",
          "Delivered as FIQ or IRQ depending on group and current state, routed to EL3 when required",
          "Secure peripherals' interrupts are configured by secure firmware",
        ],
      },
    ],
    lessons: ["exception-levels-and-trustzone", "soc-boot-flow", "firmware-signing-and-security"],
  },
  {
    slug: "interrupt-latency-budget",
    title: "Worst-case interrupt latency budget",
    category: "architecture",
    level: "senior",
    minutes: 15,
    prompt: `A Cortex-M4 at 168 MHz must start responding to a motor-fault interrupt within 5 µs. The firmware has an RTOS with interrupts disabled for up to 3 µs inside its kernel, two higher-priority ISRs of 0.8 µs and 0.5 µs, and code runs from flash with wait states. Build the worst-case latency budget and say whether it meets 5 µs. What would you change?`,
    rubric: [
      { id: "entry", label: "Hardware entry about 12 cycles (≈71 ns at 168 MHz) with zero-wait-state memory; more with flash wait states or FPU stacking", critical: true },
      { id: "sum", label: "Sums masked time + higher-priority ISR execution + entry: about 3 + 0.8 + 0.5 + entry ≈ 4.4 µs", critical: true },
      { id: "margin", label: "Notes the result is marginal and depends on unmodelled terms (flash wait states, bus contention, lazy FPU)" },
      { id: "fix", label: "Fixes: make the fault interrupt highest priority and above the RTOS's BASEPRI threshold (zero-latency), run handler from RAM/ITCM, shorten critical sections" },
      { id: "measure", label: "Validates by measurement: GPIO toggle + oscilloscope or DWT cycle counter, under worst-case load" },
    ],
    modelAnswer: `**Budget (worst case at the motor-fault interrupt's priority):**

| Term | Time |
|---|---|
| Interrupts masked in RTOS kernel | 3.0 µs |
| Higher-priority ISR 1 | 0.8 µs |
| Higher-priority ISR 2 | 0.5 µs |
| Exception entry: 12 cycles at 168 MHz (zero wait states) | ≈ 0.07 µs |
| Flash wait states on vector fetch and first instructions, possible FPU stacking | some 0.1 µs, platform-specific |
| **Total** | **≈ 4.4–4.5 µs** |

Tail-chaining (about 6 cycles) between the ISRs helps a little. On paper it meets 5 µs with roughly 10% margin, which is thin given the unmodelled terms. Higher-priority ISRs may also fire more than once in the window if their rate allows.

**Changes that make it robust:**
- Give the motor-fault interrupt the highest priority, **above** the RTOS's \`configMAX_SYSCALL_INTERRUPT_PRIORITY\` (BASEPRI threshold). The RTOS's critical sections then do not mask it. The cost: that ISR must not call RTOS APIs, so it signals through a lower-priority interrupt or a register write.
- With that, the 3 µs and both ISRs drop out of its worst case: latency becomes entry plus memory effects, well under 1 µs.
- Put the vector table and handler in RAM or ITCM to remove flash wait states. Keep the handler FPU-free.

**Validate:** toggle a GPIO at the start of the handler and measure fault-pin-to-GPIO on a scope, or use the DWT cycle counter, under worst-case load, for long runs.`,
    pitfalls: [
      "Quoting 12 cycles as the whole answer",
      "Forgetting that critical sections inside the RTOS mask the interrupt",
      "Not validating with measurement",
    ],
    followUps: [
      {
        id: "basepri",
        question: "How does BASEPRI differ from PRIMASK for critical sections?",
        keyPoints: [
          "PRIMASK masks all configurable-priority exceptions",
          "BASEPRI masks only priorities numerically at or above a threshold, leaving more urgent ones enabled",
          "RTOSes use BASEPRI so zero-latency interrupts stay live",
        ],
      },
      {
        id: "jitter",
        question: "The motor control loop cares about jitter, not just worst case. What contributes?",
        keyPoints: [
          "Variable masked windows and ISR preemption",
          "Flash cache/ART accelerator hits vs misses",
          "Instruction completion (multi-cycle instructions), bus contention with DMA",
        ],
      },
      {
        id: "hwcut",
        question: "Is 5 µs firmware response the right safety mechanism for a motor fault at all?",
        keyPoints: [
          "A hardware path (comparator to timer break input) can shut down PWM in nanoseconds without software",
          "Firmware then handles the aftermath",
          "Safety mechanisms with short fault-tolerant time intervals belong in hardware where possible",
        ],
      },
    ],
    lessons: ["interrupt-latency", "nvic-and-isrs", "timers-and-pwm"],
  },
];
