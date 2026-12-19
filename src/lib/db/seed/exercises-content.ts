// Hand-written coding exercises. Each is a C function the learner implements; `tests` is a C
// harness (with main) compiled together with the learner's code by the isolated runner
// (runner/, see docs/EXECUTION.md). The harness prints one line per check:
//   "PASS <name>" or "FAIL <name>: <detail>"
// and the runner reports the counts. Tests enforce that every `solution` passes all checks and
// every `starter` compiles but fails at least one.
export type SeedExercise = {
  slug: string;
  lessonSlug: string;
  title: string;
  difficulty: "core" | "stretch";
  /** Markdown task description shown to the learner. */
  promptMd: string;
  /** Code the editor starts with. Must compile and fail the tests as-is. */
  starter: string;
  /** Test harness with main(); declares the learner's functions itself. */
  tests: string;
  /** Reference solution, revealed on request. */
  solution: string;
  hints: string[];
};

const HARNESS = `#include <stdio.h>
#include <stdint.h>
#include <stdbool.h>
#include <stddef.h>
#define CHECK(name, cond) do { if (cond) printf("PASS %s\\n", name); else printf("FAIL %s\\n", name); } while (0)
#define CHECK_EQ(name, got, want) do { unsigned long long g_ = (unsigned long long)(got), w_ = (unsigned long long)(want); \\
  if (g_ == w_) printf("PASS %s\\n", name); else printf("FAIL %s: got 0x%llx, want 0x%llx\\n", name, g_, w_); } while (0)
`;

export const seedExercises: SeedExercise[] = [
  {
    slug: "field-insert-extract",
    lessonSlug: "bit-manipulation",
    title: "Insert and extract register fields",
    difficulty: "core",
    promptMd: `Implement two helpers used by every register driver:

- \`field_insert(reg, pos, width, value)\` returns \`reg\` with bits \`[pos + width - 1 : pos]\` replaced by
  the low \`width\` bits of \`value\`. Other bits must be unchanged, and extra high bits in \`value\` must be ignored.
- \`field_extract(reg, pos, width)\` returns the field as a right-aligned value.

\`width\` is 1–32 and \`pos + width <= 32\`. Watch out for \`width == 32\`: \`1u << 32\` is undefined behaviour.`,
    starter: `#include <stdint.h>

uint32_t field_insert(uint32_t reg, unsigned pos, unsigned width, uint32_t value) {
    (void)pos; (void)width; (void)value;
    return reg; /* TODO */
}

uint32_t field_extract(uint32_t reg, unsigned pos, unsigned width) {
    (void)reg; (void)pos; (void)width;
    return 0; /* TODO */
}
`,
    tests:
      HARNESS +
      `uint32_t field_insert(uint32_t reg, unsigned pos, unsigned width, uint32_t value);
uint32_t field_extract(uint32_t reg, unsigned pos, unsigned width);
int main(void) {
    CHECK_EQ("insert 3-bit field at 4", field_insert(0x00000000u, 4, 3, 5), 0x50u);
    CHECK_EQ("insert keeps other bits", field_insert(0xFFFFFFFFu, 4, 3, 0), 0xFFFFFF8Fu);
    CHECK_EQ("insert masks oversized value", field_insert(0x0u, 0, 4, 0xFFu), 0xFu);
    CHECK_EQ("insert single bit 31", field_insert(0x0u, 31, 1, 1), 0x80000000u);
    CHECK_EQ("insert full width", field_insert(0x12345678u, 0, 32, 0xCAFEF00Du), 0xCAFEF00Du);
    CHECK_EQ("extract 3-bit field", field_extract(0x50u, 4, 3), 5u);
    CHECK_EQ("extract top byte", field_extract(0xAB000000u, 24, 8), 0xABu);
    CHECK_EQ("extract full width", field_extract(0xDEADBEEFu, 0, 32), 0xDEADBEEFu);
    CHECK_EQ("round trip", field_extract(field_insert(0xA5A5A5A5u, 9, 7, 0x3Cu), 9, 7), 0x3Cu);
    return 0;
}
`,
    solution: `#include <stdint.h>

static uint32_t mask_of(unsigned width) {
    return width >= 32 ? 0xFFFFFFFFu : ((1u << width) - 1u);
}

uint32_t field_insert(uint32_t reg, unsigned pos, unsigned width, uint32_t value) {
    uint32_t m = mask_of(width) << pos;
    return (reg & ~m) | ((value << pos) & m);
}

uint32_t field_extract(uint32_t reg, unsigned pos, unsigned width) {
    return (reg >> pos) & mask_of(width);
}
`,
    hints: [
      "Build the mask first: width ones, shifted to pos.",
      "Clear the field with reg & ~mask, then OR in (value << pos) & mask.",
      "For width 32 the mask is 0xFFFFFFFF; special-case it instead of shifting by 32.",
    ],
  },
  {
    slug: "power-of-two-and-popcount",
    lessonSlug: "bit-manipulation",
    title: "Power-of-two test and bit counting",
    difficulty: "core",
    promptMd: `Implement:

- \`is_power_of_two(x)\` — true for 1, 2, 4, …, 2³¹; false for 0 and everything else. No loops.
- \`count_bits(x)\` — the number of set bits, **without** \`__builtin_popcount\`.
- \`lowest_set_bit(x)\` — a value with only the lowest set bit of \`x\` (0 for 0).`,
    starter: `#include <stdbool.h>
#include <stdint.h>

bool is_power_of_two(uint32_t x) { (void)x; return false; }
unsigned count_bits(uint32_t x) { (void)x; return 0; }
uint32_t lowest_set_bit(uint32_t x) { (void)x; return 0; }
`,
    tests:
      HARNESS +
      `bool is_power_of_two(uint32_t x);
unsigned count_bits(uint32_t x);
uint32_t lowest_set_bit(uint32_t x);
int main(void) {
    CHECK("zero is not a power of two", !is_power_of_two(0));
    CHECK("1 is a power of two", is_power_of_two(1));
    CHECK("2^31 is a power of two", is_power_of_two(0x80000000u));
    CHECK("6 is not", !is_power_of_two(6));
    CHECK("0xFFFFFFFF is not", !is_power_of_two(0xFFFFFFFFu));
    CHECK_EQ("count 0", count_bits(0), 0);
    CHECK_EQ("count 0xF0F0", count_bits(0xF0F0u), 8);
    CHECK_EQ("count all ones", count_bits(0xFFFFFFFFu), 32);
    CHECK_EQ("lowest of 0b101000", lowest_set_bit(0x28u), 0x8u);
    CHECK_EQ("lowest of 0", lowest_set_bit(0), 0);
    CHECK_EQ("lowest of 2^31", lowest_set_bit(0x80000000u), 0x80000000u);
    return 0;
}
`,
    solution: `#include <stdbool.h>
#include <stdint.h>

bool is_power_of_two(uint32_t x) { return x && !(x & (x - 1u)); }

unsigned count_bits(uint32_t x) {
    unsigned n = 0;
    while (x) {
        x &= x - 1u; /* clear the lowest set bit */
        n++;
    }
    return n;
}

uint32_t lowest_set_bit(uint32_t x) { return x & (~x + 1u); }
`,
    hints: ["x & (x - 1) clears the lowest set bit.", "For unsigned x, -x equals ~x + 1."],
  },
  {
    slug: "tick-timeouts",
    lessonSlug: "integer-types-and-promotion",
    title: "Wrap-safe timeouts and saturating add",
    difficulty: "core",
    promptMd: `A free-running 32-bit tick counter wraps from 0xFFFFFFFF to 0. Implement:

- \`timed_out(now, start, timeout)\` — true when at least \`timeout\` ticks have elapsed since \`start\`,
  **including across the wrap**.
- \`sat_add_u8(a, b)\` — \`a + b\` clamped to 255 (remember integer promotion).`,
    starter: `#include <stdbool.h>
#include <stdint.h>

bool timed_out(uint32_t now, uint32_t start, uint32_t timeout) {
    return now >= start + timeout; /* breaks at the wrap */
}

uint8_t sat_add_u8(uint8_t a, uint8_t b) {
    return (uint8_t)(a + b); /* wraps instead of saturating */
}
`,
    tests:
      HARNESS +
      `bool timed_out(uint32_t now, uint32_t start, uint32_t timeout);
uint8_t sat_add_u8(uint8_t a, uint8_t b);
int main(void) {
    CHECK("not yet", !timed_out(150, 100, 100));
    CHECK("exactly elapsed", timed_out(200, 100, 100));
    CHECK("across the wrap, elapsed", timed_out(0x00000010u, 0xFFFFFFF0u, 0x20u));
    CHECK("across the wrap, not yet", !timed_out(0x00000005u, 0xFFFFFFF0u, 0x20u));
    CHECK("start + timeout overflows", !timed_out(0xFFFFFFFFu, 0xFFFFFF00u, 0x200u));
    CHECK_EQ("sat 100+100", sat_add_u8(100, 100), 200);
    CHECK_EQ("sat 200+100", sat_add_u8(200, 100), 255);
    CHECK_EQ("sat 255+1", sat_add_u8(255, 1), 255);
    CHECK_EQ("sat 0+0", sat_add_u8(0, 0), 0);
    return 0;
}
`,
    solution: `#include <stdbool.h>
#include <stdint.h>

bool timed_out(uint32_t now, uint32_t start, uint32_t timeout) {
    return (uint32_t)(now - start) >= timeout; /* modular subtraction = elapsed ticks */
}

uint8_t sat_add_u8(uint8_t a, uint8_t b) {
    unsigned sum = (unsigned)a + b; /* promoted: cannot overflow */
    return sum > 255u ? 255u : (uint8_t)sum;
}
`,
    hints: ["Compare the elapsed time, not absolute tick values.", "Do the addition in a wider type, then clamp."],
  },
  {
    slug: "endian-serialization",
    lessonSlug: "pointers-and-memory-layout",
    title: "Portable big- and little-endian serialization",
    difficulty: "core",
    promptMd: `Implement byte-order helpers that work on any host and any alignment — no casts of the buffer to
wider pointer types, no \`memcpy\` of integers:

- \`put_be32(p, v)\` / \`get_be32(p)\` — big-endian 32-bit.
- \`put_le16(p, v)\` / \`get_le16(p)\` — little-endian 16-bit.

The tests call them on **odd** buffer addresses.`,
    starter: `#include <stdint.h>

void put_be32(uint8_t *p, uint32_t v) { (void)p; (void)v; }
uint32_t get_be32(const uint8_t *p) { (void)p; return 0; }
void put_le16(uint8_t *p, uint16_t v) { (void)p; (void)v; }
uint16_t get_le16(const uint8_t *p) { (void)p; return 0; }
`,
    tests:
      HARNESS +
      `void put_be32(uint8_t *p, uint32_t v);
uint32_t get_be32(const uint8_t *p);
void put_le16(uint8_t *p, uint16_t v);
uint16_t get_le16(const uint8_t *p);
int main(void) {
    uint8_t buf[16] = {0};
    put_be32(buf + 1, 0x11223344u);
    CHECK("be32 byte order", buf[1] == 0x11 && buf[2] == 0x22 && buf[3] == 0x33 && buf[4] == 0x44);
    CHECK_EQ("be32 round trip (odd address)", get_be32(buf + 1), 0x11223344u);
    put_le16(buf + 7, 0xBEEFu);
    CHECK("le16 byte order", buf[7] == 0xEF && buf[8] == 0xBE);
    CHECK_EQ("le16 round trip", get_le16(buf + 7), 0xBEEFu);
    const uint8_t wire[4] = {0xFF, 0x00, 0x00, 0x01};
    CHECK_EQ("be32 high bit set", get_be32(wire), 0xFF000001u);
    CHECK("untouched neighbours", buf[0] == 0 && buf[5] == 0 && buf[6] == 0 && buf[9] == 0);
    return 0;
}
`,
    solution: `#include <stdint.h>

void put_be32(uint8_t *p, uint32_t v) {
    p[0] = (uint8_t)(v >> 24);
    p[1] = (uint8_t)(v >> 16);
    p[2] = (uint8_t)(v >> 8);
    p[3] = (uint8_t)v;
}

uint32_t get_be32(const uint8_t *p) {
    return ((uint32_t)p[0] << 24) | ((uint32_t)p[1] << 16) | ((uint32_t)p[2] << 8) | (uint32_t)p[3];
}

void put_le16(uint8_t *p, uint16_t v) {
    p[0] = (uint8_t)v;
    p[1] = (uint8_t)(v >> 8);
}

uint16_t get_le16(const uint8_t *p) {
    return (uint16_t)(p[0] | (p[1] << 8));
}
`,
    hints: ["Write one byte at a time with shifts.", "Cast each byte to uint32_t before shifting left by 24 — a promoted int would overflow."],
  },
  {
    slug: "uart-ring-buffer",
    lessonSlug: "uart-basics",
    title: "Single-producer ring buffer for UART RX",
    difficulty: "core",
    promptMd: `Implement the ring buffer an RX interrupt fills and the main loop drains. Capacity is
\`RB_SIZE\` = 8 slots; like the lesson's version it keeps one slot empty to tell *full* from *empty*,
so it holds **7** bytes.

- \`rb_init(rb)\` — empty the buffer.
- \`rb_put(rb, byte)\` — store a byte; return \`false\` (and drop the byte) when full.
- \`rb_get(rb, &byte)\` — remove the oldest byte; return \`false\` when empty.
- \`rb_count(rb)\` — bytes currently stored.

Indices must wrap with a mask (\`RB_SIZE\` is a power of two).`,
    starter: `#include <stdbool.h>
#include <stdint.h>

#define RB_SIZE 8u
typedef struct {
    volatile uint8_t buf[RB_SIZE];
    volatile uint16_t head; /* written by the producer (ISR) */
    volatile uint16_t tail; /* written by the consumer (main loop) */
} ring_t;

void rb_init(ring_t *rb) { (void)rb; }
bool rb_put(ring_t *rb, uint8_t b) { (void)rb; (void)b; return false; }
bool rb_get(ring_t *rb, uint8_t *out) { (void)rb; (void)out; return false; }
unsigned rb_count(const ring_t *rb) { (void)rb; return 0; }
`,
    tests:
      HARNESS +
      `#define RB_SIZE 8u
typedef struct { volatile uint8_t buf[RB_SIZE]; volatile uint16_t head; volatile uint16_t tail; } ring_t;
void rb_init(ring_t *rb);
bool rb_put(ring_t *rb, uint8_t b);
bool rb_get(ring_t *rb, uint8_t *out);
unsigned rb_count(const ring_t *rb);
int main(void) {
    ring_t rb; uint8_t b = 0;
    rb_init(&rb);
    CHECK("starts empty", rb_count(&rb) == 0 && !rb_get(&rb, &b));
    CHECK("put one", rb_put(&rb, 0x41) && rb_count(&rb) == 1);
    CHECK("get returns it", rb_get(&rb, &b) && b == 0x41 && rb_count(&rb) == 0);
    unsigned stored = 0;
    for (int i = 0; i < 10; i++) stored += rb_put(&rb, (uint8_t)i);
    CHECK_EQ("holds RB_SIZE - 1 bytes", stored, 7);
    CHECK_EQ("count when full", rb_count(&rb), 7);
    bool fifo = true;
    for (int i = 0; i < 7; i++) fifo = fifo && rb_get(&rb, &b) && b == (uint8_t)i;
    CHECK("FIFO order", fifo);
    bool wraps = true;
    for (int round = 0; round < 20; round++) {
        wraps = wraps && rb_put(&rb, (uint8_t)round) && rb_put(&rb, (uint8_t)(round + 100));
        wraps = wraps && rb_get(&rb, &b) && b == (uint8_t)round && rb_get(&rb, &b) && b == (uint8_t)(round + 100);
    }
    CHECK("wraps around many times", wraps && rb_count(&rb) == 0);
    return 0;
}
`,
    solution: `#include <stdbool.h>
#include <stdint.h>

#define RB_SIZE 8u
typedef struct {
    volatile uint8_t buf[RB_SIZE];
    volatile uint16_t head;
    volatile uint16_t tail;
} ring_t;

void rb_init(ring_t *rb) { rb->head = rb->tail = 0; }

bool rb_put(ring_t *rb, uint8_t b) {
    uint16_t next = (uint16_t)((rb->head + 1u) & (RB_SIZE - 1u));
    if (next == rb->tail) return false; /* full */
    rb->buf[rb->head] = b;
    rb->head = next; /* publish after the data is written */
    return true;
}

bool rb_get(ring_t *rb, uint8_t *out) {
    if (rb->tail == rb->head) return false; /* empty */
    *out = rb->buf[rb->tail];
    rb->tail = (uint16_t)((rb->tail + 1u) & (RB_SIZE - 1u));
    return true;
}

unsigned rb_count(const ring_t *rb) { return (rb->head - rb->tail) & (RB_SIZE - 1u); }
`,
    hints: [
      "Full means (head + 1) & mask == tail; empty means head == tail.",
      "Write the byte before advancing head, so the consumer never reads a slot that isn't ready.",
      "Count is (head - tail) & mask.",
    ],
  },
  {
    slug: "crc8-frame-check",
    lessonSlug: "uart-basics",
    title: "CRC-8 for a serial frame",
    difficulty: "stretch",
    promptMd: `UART has no integrity check beyond optional parity, so protocols add a CRC. Implement CRC-8 with
polynomial **0x07** (x⁸ + x² + x + 1), initial value 0x00, no reflection, no final XOR (CRC-8/SMBUS).

\`crc8(data, len)\` returns the CRC of \`len\` bytes. The check value for the ASCII string
\`"123456789"\` is **0xF4**.`,
    starter: `#include <stddef.h>
#include <stdint.h>

uint8_t crc8(const uint8_t *data, size_t len) {
    (void)data; (void)len;
    return 0; /* TODO */
}
`,
    tests:
      HARNESS +
      `uint8_t crc8(const uint8_t *data, size_t len);
int main(void) {
    const uint8_t check[] = "123456789";
    CHECK_EQ("check value", crc8(check, 9), 0xF4);
    CHECK_EQ("empty input", crc8(check, 0), 0x00);
    const uint8_t one[] = {0x01};
    CHECK_EQ("single byte 0x01", crc8(one, 1), 0x07);
    uint8_t frame[5] = {0xA5, 0x10, 0x20, 0x30, 0};
    frame[4] = crc8(frame, 4);
    CHECK_EQ("frame with appended CRC checks to zero", crc8(frame, 5), 0x00);
    frame[2] ^= 0x01;
    CHECK("single-bit error detected", crc8(frame, 5) != 0x00);
    return 0;
}
`,
    solution: `#include <stddef.h>
#include <stdint.h>

uint8_t crc8(const uint8_t *data, size_t len) {
    uint8_t crc = 0x00;
    for (size_t i = 0; i < len; i++) {
        crc ^= data[i];
        for (int bit = 0; bit < 8; bit++)
            crc = (crc & 0x80u) ? (uint8_t)((crc << 1) ^ 0x07u) : (uint8_t)(crc << 1);
    }
    return crc;
}
`,
    hints: [
      "XOR each byte into the CRC, then process 8 bits.",
      "If the top bit is set, shift left and XOR with the polynomial; otherwise just shift.",
      "Cast back to uint8_t after shifting: the shift happens in int.",
    ],
  },
  {
    slug: "nested-critical-sections",
    lessonSlug: "nvic-and-isrs",
    title: "Nest-safe critical sections",
    difficulty: "core",
    promptMd: `The test provides a fake interrupt controller:

\`\`\`c
extern unsigned fake_primask;        /* 1 = interrupts masked */
unsigned get_primask(void);
void disable_irq(void);              /* sets fake_primask = 1 */
void set_primask(unsigned v);
\`\`\`

Implement \`critical_enter()\` returning a state token and \`critical_exit(token)\` so that sections can
**nest** and a section entered while interrupts were already masked does **not** unmask them on exit.`,
    starter: `unsigned get_primask(void);
void disable_irq(void);
void set_primask(unsigned v);

unsigned critical_enter(void) {
    disable_irq();
    return 0;
}

void critical_exit(unsigned token) {
    (void)token;
    set_primask(0); /* always re-enables: wrong when nested */
}
`,
    tests:
      HARNESS +
      `unsigned fake_primask = 0;
unsigned get_primask(void) { return fake_primask; }
void disable_irq(void) { fake_primask = 1; }
void set_primask(unsigned v) { fake_primask = v; }
unsigned critical_enter(void);
void critical_exit(unsigned token);
int main(void) {
    fake_primask = 0;
    unsigned a = critical_enter();
    CHECK("enter masks interrupts", fake_primask == 1);
    unsigned b = critical_enter();
    critical_exit(b);
    CHECK("inner exit keeps interrupts masked", fake_primask == 1);
    critical_exit(a);
    CHECK("outer exit restores unmasked", fake_primask == 0);
    fake_primask = 1;
    unsigned c = critical_enter();
    critical_exit(c);
    CHECK("section entered while masked stays masked", fake_primask == 1);
    return 0;
}
`,
    solution: `unsigned get_primask(void);
void disable_irq(void);
void set_primask(unsigned v);

unsigned critical_enter(void) {
    unsigned saved = get_primask();
    disable_irq();
    return saved;
}

void critical_exit(unsigned token) {
    set_primask(token); /* restore, don't blindly enable */
}
`,
    hints: ["Save PRIMASK before disabling.", "On exit, restore the saved value instead of clearing it."],
  },
  {
    slug: "priority-grouping",
    lessonSlug: "nvic-and-isrs",
    title: "Decode NVIC priority grouping",
    difficulty: "stretch",
    promptMd: `An MCU implements 4 priority bits (values 0–15, stored in the top nibble of an 8-bit priority
field). With a grouping of \`preempt_bits\` (0–4), the top \`preempt_bits\` bits of the 4-bit value are the
**preempt** priority and the remaining bits are the **sub-priority**.

Implement:

- \`encode_priority(preempt_bits, preempt, sub)\` → the 8-bit register value (4-bit priority << 4).
- \`can_preempt(preempt_bits, running_reg, pending_reg)\` → true only when the pending interrupt's
  **preempt** priority is numerically lower (more urgent) than the running one's. Sub-priority never preempts.`,
    starter: `#include <stdbool.h>
#include <stdint.h>

uint8_t encode_priority(unsigned preempt_bits, unsigned preempt, unsigned sub) {
    (void)preempt_bits; (void)sub;
    return (uint8_t)(preempt << 4);
}

bool can_preempt(unsigned preempt_bits, uint8_t running_reg, uint8_t pending_reg) {
    (void)preempt_bits;
    return pending_reg < running_reg; /* ignores grouping */
}
`,
    tests:
      HARNESS +
      `uint8_t encode_priority(unsigned preempt_bits, unsigned preempt, unsigned sub);
bool can_preempt(unsigned preempt_bits, uint8_t running_reg, uint8_t pending_reg);
int main(void) {
    CHECK_EQ("4 preempt bits", encode_priority(4, 5, 0), 0x50);
    CHECK_EQ("2+2 split", encode_priority(2, 1, 3), 0x70);
    CHECK_EQ("0 preempt bits: all sub", encode_priority(0, 0, 9), 0x90);
    CHECK("more urgent group preempts", can_preempt(2, encode_priority(2, 2, 0), encode_priority(2, 1, 3)));
    CHECK("same group, better sub does not preempt", !can_preempt(2, encode_priority(2, 1, 3), encode_priority(2, 1, 0)));
    CHECK("less urgent group does not preempt", !can_preempt(2, encode_priority(2, 1, 0), encode_priority(2, 3, 0)));
    CHECK("no preemption with 0 preempt bits", !can_preempt(0, encode_priority(0, 0, 15), encode_priority(0, 0, 0)));
    return 0;
}
`,
    solution: `#include <stdbool.h>
#include <stdint.h>

#define PRIO_BITS 4u

uint8_t encode_priority(unsigned preempt_bits, unsigned preempt, unsigned sub) {
    unsigned sub_bits = PRIO_BITS - preempt_bits;
    unsigned value = (preempt << sub_bits) | (sub & ((1u << sub_bits) - 1u));
    return (uint8_t)((value & 0xFu) << (8u - PRIO_BITS));
}

static unsigned preempt_of(unsigned preempt_bits, uint8_t reg) {
    unsigned value = (unsigned)reg >> (8u - PRIO_BITS);
    return value >> (PRIO_BITS - preempt_bits);
}

bool can_preempt(unsigned preempt_bits, uint8_t running_reg, uint8_t pending_reg) {
    if (preempt_bits == 0) return false;
    return preempt_of(preempt_bits, pending_reg) < preempt_of(preempt_bits, running_reg);
}
`,
    hints: [
      "sub_bits = 4 - preempt_bits; value = (preempt << sub_bits) | sub.",
      "Compare only the preempt part: shift the 4-bit value right by sub_bits.",
    ],
  },
];
