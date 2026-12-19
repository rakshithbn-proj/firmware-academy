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
  {
    slug: "arinc429-decode",
    lessonSlug: "arinc-429",
    title: "Decode ARINC 429 words",
    difficulty: "core",
    promptMd: `Implement a receiver's word decoder. \`w\` holds the 32-bit word with **bit 1 (first transmitted) in the
integer's bit 0**.

- \`a429_label(w)\`: the label as a number, so that printing it with \`%o\` gives the octal label from
  the ICD. Remember that the label bits arrive MSB first, so the low byte is **bit-reversed**.
- \`a429_ssm(w)\`: bits 30–31 as 0–3.
- \`a429_parity_ok(w)\`: true when the word has **odd** parity over all 32 bits.
- \`a429_bnr(w, sigbits, range)\`: a BNR value. Bit 29 is the sign (two's complement over bits 11–29), the
  MSB of the magnitude is bit 28, and only the top \`sigbits\` bits below the sign are significant (1–18). The
  value is \`aligned × range / 2^sigbits\`.`,
    starter: `#include <stdbool.h>
#include <stdint.h>

uint8_t a429_label(uint32_t w) { (void)w; return 0; }
uint8_t a429_ssm(uint32_t w) { (void)w; return 0; }
bool a429_parity_ok(uint32_t w) { (void)w; return true; }
double a429_bnr(uint32_t w, unsigned sigbits, double range) { (void)w; (void)sigbits; (void)range; return 0.0; }
`,
    tests:
      HARNESS +
      `#include <math.h>
uint8_t a429_label(uint32_t w);
uint8_t a429_ssm(uint32_t w);
bool a429_parity_ok(uint32_t w);
double a429_bnr(uint32_t w, unsigned sigbits, double range);
static uint8_t rev8(uint8_t b) { uint8_t r = 0; for (int i = 0; i < 8; i++) if (b & (1u << i)) r |= (uint8_t)(1u << (7 - i)); return r; }
/* Encoder used only by the tests: label in octal, data19 = bits 11-29, odd parity in bit 32. */
static uint32_t make_word(uint8_t label, unsigned sdi, uint32_t data19, unsigned ssm) {
    uint32_t w = rev8(label) | ((uint32_t)(sdi & 3u) << 8) | ((data19 & 0x7FFFFu) << 10) | ((uint32_t)(ssm & 3u) << 29);
    unsigned ones = 0; for (int i = 0; i < 31; i++) ones += (w >> i) & 1u;
    if (ones % 2 == 0) w |= 0x80000000u;
    return w;
}
#define NEAR(a, b) (fabs((a) - (b)) < 1e-6)
int main(void) {
    uint32_t alt = make_word(0203, 0, 1000u << 6, 3);   /* 12 significant bits, range 4096, 1 ft/bit */
    CHECK_EQ("label 203 octal", a429_label(alt), 0203);
    CHECK_EQ("label 310 octal", a429_label(make_word(0310, 1, 0, 3)), 0310);
    CHECK_EQ("ssm normal", a429_ssm(alt), 3);
    CHECK_EQ("ssm NCD", a429_ssm(make_word(0203, 0, 0, 1)), 1);
    CHECK("parity ok", a429_parity_ok(alt));
    CHECK("parity error detected", !a429_parity_ok(alt ^ 0x00000400u));
    CHECK("BNR positive (1000 ft)", NEAR(a429_bnr(alt, 12, 4096.0), 1000.0));
    CHECK("BNR +45 deg, 18 bits, range 180", NEAR(a429_bnr(make_word(0310, 0, 0x10000u, 3), 18, 180.0), 45.0));
    CHECK("BNR -90 deg (two's complement)", NEAR(a429_bnr(make_word(0310, 0, 0x60000u, 3), 18, 180.0), -90.0));
    CHECK("BNR ignores pad bits", NEAR(a429_bnr(make_word(0203, 0, (1000u << 6) | 0x3Fu, 3), 12, 4096.0), 1000.0));
    return 0;
}
`,
    solution: `#include <stdbool.h>
#include <stdint.h>

uint8_t a429_label(uint32_t w) {
    uint8_t b = (uint8_t)(w & 0xFFu), r = 0;
    for (int i = 0; i < 8; i++)
        if (b & (1u << i)) r |= (uint8_t)(1u << (7 - i));
    return r;
}

uint8_t a429_ssm(uint32_t w) { return (uint8_t)((w >> 29) & 3u); }

bool a429_parity_ok(uint32_t w) {
    unsigned ones = 0;
    for (int i = 0; i < 32; i++) ones += (w >> i) & 1u;
    return (ones & 1u) == 1u;
}

double a429_bnr(uint32_t w, unsigned sigbits, double range) {
    uint32_t field = (w >> 10) & 0x7FFFFu;              /* bits 11-29 */
    int32_t raw = (field & 0x40000u) ? (int32_t)field - 0x80000 : (int32_t)field;   /* sign-extend 19 bits */
    int32_t aligned = raw / (1 << (18 - sigbits));      /* exact for in-range values once pad bits are removed */
    if (raw < 0 && (raw % (1 << (18 - sigbits))) != 0) aligned -= 1;   /* floor, like an arithmetic shift */
    return aligned * (range / (double)(1u << sigbits));
}
`,
    hints: [
      "Reverse the low 8 bits to get the label: bit 0 of the word is the label's MSB.",
      "Count the ones in all 32 bits; odd parity means the count is odd.",
      "Extract bits 11–29 with (w >> 10) & 0x7FFFF, then sign-extend from bit 18 of that field.",
      "Drop the 18 - sigbits pad bits with an arithmetic (floor) shift before scaling.",
    ],
  },
  {
    slug: "can-frame-timing",
    lessonSlug: "can-fd-and-xl",
    title: "CAN frame lengths, FD DLC codes and bus load",
    difficulty: "core",
    promptMd: `Implement the arithmetic behind a CAN network budget:

- \`can_worst_case_bits(n)\`: worst-case length in bits (with stuffing and the 3-bit inter-frame space) of a
  classic frame with an 11-bit ID and \`n\` data bytes (0–8): \`47 + 8n + floor((34 + 8n - 1) / 4)\`.
- \`canfd_dlc_to_len(dlc)\`: payload length for a CAN FD DLC (0–8 → 0–8; 9–15 → 12, 16, 20, 24, 32, 48, 64;
  anything else → 0).
- \`canfd_len_to_dlc(len)\`: the **smallest** DLC whose payload fits \`len\` bytes (0–64), or 255 if \`len > 64\`.
- \`can_bus_load(len, period_ms, count, bitrate)\`: the worst-case load (0.0–1.0+) of \`count\` classic frames,
  where frame \`i\` has \`len[i]\` bytes and is sent every \`period_ms[i]\` milliseconds.`,
    starter: `#include <stddef.h>
#include <stdint.h>

unsigned can_worst_case_bits(unsigned n) { (void)n; return 0; }
unsigned canfd_dlc_to_len(unsigned dlc) { return dlc; }
unsigned canfd_len_to_dlc(unsigned len) { return len; }
double can_bus_load(const uint8_t *len, const uint32_t *period_ms, size_t count, uint32_t bitrate) {
    (void)len; (void)period_ms; (void)count; (void)bitrate;
    return 0.0;
}
`,
    tests:
      HARNESS +
      `#include <math.h>
unsigned can_worst_case_bits(unsigned n);
unsigned canfd_dlc_to_len(unsigned dlc);
unsigned canfd_len_to_dlc(unsigned len);
double can_bus_load(const uint8_t *len, const uint32_t *period_ms, size_t count, uint32_t bitrate);
int main(void) {
    CHECK_EQ("8-byte frame is 135 bits", can_worst_case_bits(8), 135);
    CHECK_EQ("0-byte frame is 55 bits", can_worst_case_bits(0), 55);
    CHECK_EQ("1-byte frame is 65 bits", can_worst_case_bits(1), 65);
    CHECK_EQ("DLC 8 is 8 bytes", canfd_dlc_to_len(8), 8);
    CHECK_EQ("DLC 9 is 12 bytes", canfd_dlc_to_len(9), 12);
    CHECK_EQ("DLC 13 is 32 bytes", canfd_dlc_to_len(13), 32);
    CHECK_EQ("DLC 15 is 64 bytes", canfd_dlc_to_len(15), 64);
    CHECK_EQ("invalid DLC is 0", canfd_dlc_to_len(16), 0);
    CHECK_EQ("10 bytes need DLC 9", canfd_len_to_dlc(10), 9);
    CHECK_EQ("33 bytes need DLC 14", canfd_len_to_dlc(33), 14);
    CHECK_EQ("64 bytes need DLC 15", canfd_len_to_dlc(64), 15);
    CHECK_EQ("65 bytes don't fit", canfd_len_to_dlc(65), 255);
    uint8_t len[30]; uint32_t per[30];
    for (int i = 0; i < 20; i++) { len[i] = 8; per[i] = 10; }
    CHECK("20 x 8 bytes @10 ms at 500k = 54%", fabs(can_bus_load(len, per, 20, 500000) - 0.54) < 1e-9);
    for (int i = 20; i < 30; i++) { len[i] = 8; per[i] = 100; }
    CHECK("plus 10 x 8 bytes @100 ms = 56.7%", fabs(can_bus_load(len, per, 30, 500000) - 0.567) < 1e-9);
    return 0;
}
`,
    solution: `#include <stddef.h>
#include <stdint.h>

unsigned can_worst_case_bits(unsigned n) {
    return 47u + 8u * n + (34u + 8u * n - 1u) / 4u;
}

static const unsigned fd_len[16] = {0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 16, 20, 24, 32, 48, 64};

unsigned canfd_dlc_to_len(unsigned dlc) {
    return dlc < 16u ? fd_len[dlc] : 0u;
}

unsigned canfd_len_to_dlc(unsigned len) {
    for (unsigned dlc = 0; dlc < 16u; dlc++)
        if (fd_len[dlc] >= len) return dlc;
    return 255u;
}

double can_bus_load(const uint8_t *len, const uint32_t *period_ms, size_t count, uint32_t bitrate) {
    double load = 0.0;
    for (size_t i = 0; i < count; i++) {
        double frame_s = can_worst_case_bits(len[i]) / (double)bitrate;
        load += frame_s / (period_ms[i] / 1000.0);
    }
    return load;
}
`,
    hints: [
      "Plug n into the formula with integer division for the floor.",
      "A 16-entry lookup table answers both DLC questions.",
      "Frame time in seconds = bits / bitrate; load = sum of frame time / period.",
    ],
  },
  {
    slug: "uds-request-handler",
    lessonSlug: "uds-diagnostics",
    title: "A minimal UDS request handler",
    difficulty: "stretch",
    promptMd: `Implement \`uds_handle(req, len, resp)\`: it parses one UDS request and writes the response into
\`resp\` (64 bytes available), returning the response length (0 = send nothing).

Support:

| Request | Response |
|---|---|
| \`10 01\` / \`10 03\` (DiagnosticSessionControl default/extended) | \`50 <sub> 00 32 01 F4\` (P2 = 50 ms, P2* = 5000 ms) |
| \`22 F1 90\` (read VIN) | \`62 F1 90\` + the 17 ASCII characters of \`1FA0EMBEDDED00042\` |
| \`3E 00\` (TesterPresent) | \`7E 00\` |
| \`3E 80\` (TesterPresent, suppress positive response) | nothing (return 0) |

Negative responses are \`7F <SID> <NRC>\`:

- an unsupported SID → NRC \`0x11\`;
- an unsupported sub-function → \`0x12\`;
- a wrong length → \`0x13\`;
- an unsupported DID → \`0x31\`.

Check the length before reading parameters. An empty request gets no response.`,
    starter: `#include <stddef.h>
#include <stdint.h>

size_t uds_handle(const uint8_t *req, size_t len, uint8_t *resp) {
    (void)req; (void)len; (void)resp;
    return 0; /* TODO */
}
`,
    tests:
      HARNESS +
      `#include <string.h>
size_t uds_handle(const uint8_t *req, size_t len, uint8_t *resp);
static int resp_is(const uint8_t *req, size_t len, const uint8_t *want, size_t wlen) {
    uint8_t r[64]; memset(r, 0xEE, sizeof r);
    size_t n = uds_handle(req, len, r);
    return n == wlen && memcmp(r, want, wlen) == 0;
}
int main(void) {
    const uint8_t s1[] = {0x10, 0x03}, s1r[] = {0x50, 0x03, 0x00, 0x32, 0x01, 0xF4};
    CHECK("extended session", resp_is(s1, 2, s1r, 6));
    const uint8_t s2[] = {0x10, 0x02}, s2r[] = {0x7F, 0x10, 0x12};
    CHECK("programming session not supported here", resp_is(s2, 2, s2r, 3));
    const uint8_t vin[] = {0x22, 0xF1, 0x90};
    uint8_t vinr[20] = {0x62, 0xF1, 0x90}; memcpy(vinr + 3, "1FA0EMBEDDED00042", 17);
    CHECK("read VIN", resp_is(vin, 3, vinr, 20));
    const uint8_t did[] = {0x22, 0x12, 0x34}, didr[] = {0x7F, 0x22, 0x31};
    CHECK("unknown DID", resp_is(did, 3, didr, 3));
    const uint8_t shrt[] = {0x22, 0xF1}, shrtr[] = {0x7F, 0x22, 0x13};
    CHECK("short 0x22 request", resp_is(shrt, 2, shrtr, 3));
    const uint8_t tp[] = {0x3E, 0x00}, tpr[] = {0x7E, 0x00};
    CHECK("tester present", resp_is(tp, 2, tpr, 2));
    const uint8_t tps[] = {0x3E, 0x80};
    CHECK("suppressed positive response", resp_is(tps, 2, tps, 0));
    const uint8_t unk[] = {0x85, 0x01}, unkr[] = {0x7F, 0x85, 0x11};
    CHECK("unsupported service", resp_is(unk, 2, unkr, 3));
    const uint8_t sesl[] = {0x10}, seslr[] = {0x7F, 0x10, 0x13};
    CHECK("session request too short", resp_is(sesl, 1, seslr, 3));
    CHECK("empty request: no response", resp_is(unk, 0, unk, 0));
    return 0;
}
`,
    solution: `#include <stddef.h>
#include <stdint.h>
#include <string.h>

static size_t nrc(uint8_t sid, uint8_t code, uint8_t *resp) {
    resp[0] = 0x7F; resp[1] = sid; resp[2] = code;
    return 3;
}

size_t uds_handle(const uint8_t *req, size_t len, uint8_t *resp) {
    if (len == 0) return 0;
    uint8_t sid = req[0];
    switch (sid) {
    case 0x10:
        if (len != 2) return nrc(sid, 0x13, resp);
        if (req[1] != 0x01 && req[1] != 0x03) return nrc(sid, 0x12, resp);
        resp[0] = 0x50; resp[1] = req[1];
        resp[2] = 0x00; resp[3] = 0x32;      /* P2 = 50 ms */
        resp[4] = 0x01; resp[5] = 0xF4;      /* P2* = 500 x 10 ms */
        return 6;
    case 0x22:
        if (len != 3) return nrc(sid, 0x13, resp);
        if (req[1] != 0xF1 || req[2] != 0x90) return nrc(sid, 0x31, resp);
        resp[0] = 0x62; resp[1] = 0xF1; resp[2] = 0x90;
        memcpy(resp + 3, "1FA0EMBEDDED00042", 17);
        return 20;
    case 0x3E:
        if (len != 2) return nrc(sid, 0x13, resp);
        if ((req[1] & 0x7F) != 0x00) return nrc(sid, 0x12, resp);
        if (req[1] & 0x80) return 0;         /* suppressPosRspMsgIndicationBit */
        resp[0] = 0x7E; resp[1] = 0x00;
        return 2;
    default:
        return nrc(sid, 0x11, resp);
    }
}
`,
    hints: [
      "Switch on req[0]; positive responses are SID + 0x40.",
      "Validate len for each service before touching req[1] and beyond.",
      "Mask the suppress bit (0x80) off the sub-function before comparing it.",
    ],
  },
];
