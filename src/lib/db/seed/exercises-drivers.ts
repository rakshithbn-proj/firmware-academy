// Embedded Linux and bus-driver logic labs (C). Hardware and kernel services are simulated by each harness, so everything runs on the host.
import { HARNESS } from "./exercise-harness";
import type { SeedExercise } from "./exercises-content";

export const driverExercises: SeedExercise[] = [
  {
    slug: "linux-threaded-irq",
    lessonSlug: "linux-interrupt-handling",
    title: "Threaded interrupt on a shared line",
    difficulty: "core",
    promptMd: `An I/O expander shares a level-triggered interrupt line with other devices. Write both halves of its threaded handler.

**\`xp_hardirq\`** (hard-IRQ context, must not sleep): if this device is not driving the line (\`xp_raised_irq()\`), return
\`IRQ_NONE\` and leave it alone. Otherwise silence it with \`xp_mask()\` and return \`IRQ_WAKE_THREAD\`.

**\`xp_thread_fn\`** (may sleep): take events with \`xp_pop_event()\` (it returns -1 when the queue is empty) and pass each to
\`xp_handle_event()\`, until the queue is empty, including events that arrive while you work. Then \`xp_ack()\`, then
\`xp_unmask()\`, and return \`IRQ_HANDLED\`.

In the device, \`xp_ack()\` clears the interrupt only if the queue is empty; otherwise the interrupt stays pending.

The handler is registered with \`IRQF_SHARED\` but without \`IRQF_ONESHOT\`, so the line is enabled again as soon as the hard
handler returns. **Simplification:** this device's status and mask are reachable from hard-IRQ context, as with
memory-mapped registers. A real I²C expander needs sleeping bus transfers for that, so its driver passes a \`NULL\` hard
handler with \`IRQF_ONESHOT\` and does the check in the thread.`,
    starter: `#include <stdbool.h>
typedef enum { IRQ_NONE = 0, IRQ_HANDLED = 1, IRQ_WAKE_THREAD = 2 } irqreturn_t;
struct xp;
bool xp_raised_irq(struct xp *x);
void xp_mask(struct xp *x);
void xp_unmask(struct xp *x);
int xp_pop_event(struct xp *x);
void xp_handle_event(struct xp *x, int event);
void xp_ack(struct xp *x);

irqreturn_t xp_hardirq(int irq, void *dev_id) {
    (void)irq; (void)dev_id;
    return IRQ_NONE; /* TODO */
}

irqreturn_t xp_thread_fn(int irq, void *dev_id) {
    (void)irq; (void)dev_id;
    return IRQ_HANDLED; /* TODO */
}
`,
    tests:
      HARNESS +
      `#include <string.h>
typedef enum { IRQ_NONE = 0, IRQ_HANDLED = 1, IRQ_WAKE_THREAD = 2 } irqreturn_t;
struct xp;
bool xp_raised_irq(struct xp *x);
void xp_mask(struct xp *x);
void xp_unmask(struct xp *x);
int xp_pop_event(struct xp *x);
void xp_handle_event(struct xp *x, int event);
void xp_ack(struct xp *x);
irqreturn_t xp_hardirq(int irq, void *dev_id);
irqreturn_t xp_thread_fn(int irq, void *dev_id);

struct xp { int queue[32]; int head, tail; bool latch, masked; };
static char log_[256];
static int handled[32], nhandled;
static int during_handle, before_ack; /* events that arrive at these moments */
static void put(char c) { size_t n = strlen(log_); if (n + 1 < sizeof log_) { log_[n] = c; log_[n + 1] = 0; } }
static void arrive(struct xp *x, int ev) { if (x->tail < 32) { x->queue[x->tail++] = ev; x->latch = true; } }
bool xp_raised_irq(struct xp *x) { return x->latch && !x->masked; }
void xp_mask(struct xp *x) { put('M'); x->masked = true; }
void xp_unmask(struct xp *x) { put('U'); x->masked = false; }
int xp_pop_event(struct xp *x) { put('P'); return x->head < x->tail ? x->queue[x->head++] : -1; }
void xp_handle_event(struct xp *x, int ev) {
    put('H');
    if (nhandled < 32) handled[nhandled++] = ev;
    if (during_handle) { int e = during_handle; during_handle = 0; arrive(x, e); }
}
void xp_ack(struct xp *x) {
    put('A');
    if (before_ack) { int e = before_ack; before_ack = 0; arrive(x, e); }
    if (x->head == x->tail) x->latch = false;
}
static void reset(struct xp *x) {
    memset(x, 0, sizeof *x);
    log_[0] = 0; nhandled = 0; during_handle = 0; before_ack = 0;
}
/* The interrupt core: while the line is asserted, run the hard handler and then the thread. */
static int service(struct xp *x) {
    int runs = 0;
    while (xp_raised_irq(x) && runs < 4) {
        if (xp_hardirq(7, x) != IRQ_WAKE_THREAD) break;
        xp_thread_fn(7, x);
        runs++;
    }
    return runs;
}
static int count(char c) { int n = 0; for (const char *p = log_; *p; p++) n += *p == c; return n; }
int main(void) {
    struct xp x;
    reset(&x);
    irqreturn_t r = xp_hardirq(7, &x);
    CHECK("another device's interrupt: IRQ_NONE, device untouched", r == IRQ_NONE && !x.masked && log_[0] == 0 && (arrive(&x, 1), xp_hardirq(7, &x) != IRQ_NONE));

    reset(&x);
    arrive(&x, 10); arrive(&x, 11); arrive(&x, 12);
    r = xp_hardirq(7, &x);
    CHECK("our interrupt wakes the thread", r == IRQ_WAKE_THREAD);
    CHECK("the hard handler masks the device and does nothing else", !strcmp(log_, "M") && x.masked);
    CHECK("while masked, a neighbour's interrupt is not claimed", x.masked && xp_hardirq(7, &x) == IRQ_NONE);
    log_[0] = 0;
    r = xp_thread_fn(7, &x);
    CHECK("the thread handles every queued event in order", nhandled == 3 && handled[0] == 10 && handled[1] == 11 && handled[2] == 12);
    CHECK("the thread returns IRQ_HANDLED after doing the work", r == IRQ_HANDLED && nhandled == 3);
    CHECK("order: drain, then acknowledge, then unmask", !strcmp(log_, "PHPHPHPAU"));
    CHECK("afterwards the device is quiet and unmasked", count('U') == 1 && !x.masked && !x.latch);

    reset(&x);
    arrive(&x, 20);
    during_handle = 21;
    xp_hardirq(7, &x);
    xp_thread_fn(7, &x);
    CHECK("an event arriving while draining is handled in the same run", nhandled == 2 && handled[1] == 21 && !x.latch && !x.masked);

    reset(&x);
    arrive(&x, 30);
    before_ack = 31;
    int runs = service(&x);
    CHECK("an event arriving just before the ack is not lost", nhandled == 2 && handled[1] == 31 && runs <= 2 && !x.latch && !x.masked);
    return 0;
}
`,
    solution: `#include <stdbool.h>
typedef enum { IRQ_NONE = 0, IRQ_HANDLED = 1, IRQ_WAKE_THREAD = 2 } irqreturn_t;
struct xp;
bool xp_raised_irq(struct xp *x);
void xp_mask(struct xp *x);
void xp_unmask(struct xp *x);
int xp_pop_event(struct xp *x);
void xp_handle_event(struct xp *x, int event);
void xp_ack(struct xp *x);

irqreturn_t xp_hardirq(int irq, void *dev_id) {
    struct xp *x = dev_id;
    (void)irq;
    if (!xp_raised_irq(x))
        return IRQ_NONE;          /* shared line: not ours */
    xp_mask(x);                   /* drop the level, or it fires again at once */
    return IRQ_WAKE_THREAD;
}

irqreturn_t xp_thread_fn(int irq, void *dev_id) {
    struct xp *x = dev_id;
    int event;
    (void)irq;
    while ((event = xp_pop_event(x)) >= 0)
        xp_handle_event(x, event);
    xp_ack(x);                    /* stays pending if something slipped in */
    xp_unmask(x);                 /* last: now it may interrupt again */
    return IRQ_HANDLED;
}
`,
    hints: [
      "The hard handler has one question (is it mine?) and one job (stop the level). Everything slow belongs in the thread.",
      "Don't decide up front how many events there are. Keep popping until the queue says it is empty.",
      "Unmasking is the moment the device may interrupt again, so nothing should come after it.",
    ],
  },
  {
    slug: "linux-regmap-update-bits",
    lessonSlug: "gpio-pinctrl-regmap",
    title: "regmap_update_bits() with a register cache",
    difficulty: "core",
    promptMd: `Implement the read-modify-write at the heart of regmap for a chip with \`NREG\` 8-bit registers.

\`my_update_bits(map, reg, mask, val)\` replaces the bits of register \`reg\` selected by \`mask\` with the same bits of \`val\`.
It returns 0 or the negative errno from the bus.

- A non-volatile register is read from the bus only if it is not cached yet. Remember what you read.
- A volatile register (\`reg_volatile()\`) is read from the bus every time and never served from the cache.
- If the new value equals the old one, do not write at all.
- On a bus error return it, and never let the cache hold a value the chip may not have. A failed read must not write or
  cache anything; after a failed write the cache must not claim the new value.

\`reg\` is always below \`NREG\`. **Simplifications:** real regmap also takes its lock around the whole operation. It can also
leave the new value in the cache when the bus write fails; this lab asks for the stricter behaviour.`,
    starter: `#include <stdbool.h>
#include <stdint.h>
#define NREG 16
#define EIO 5
struct regmap { uint8_t cache[NREG]; bool cached[NREG]; };
bool reg_volatile(unsigned reg);
int bus_read(unsigned reg, uint8_t *val);
int bus_write(unsigned reg, uint8_t val);

int my_update_bits(struct regmap *map, unsigned reg, uint8_t mask, uint8_t val) {
    (void)map; (void)reg; (void)mask; (void)val;
    return 0; /* TODO */
}
`,
    tests:
      HARNESS +
      `#include <string.h>
#define NREG 16
#define EIO 5
struct regmap { uint8_t cache[NREG]; bool cached[NREG]; };
bool reg_volatile(unsigned reg);
int bus_read(unsigned reg, uint8_t *val);
int bus_write(unsigned reg, uint8_t val);
int my_update_bits(struct regmap *map, unsigned reg, uint8_t mask, uint8_t val);

#define VREG 9
static uint8_t hw[NREG];
static int reads, writes, fail_read, fail_write;
bool reg_volatile(unsigned reg) { return reg == VREG; }
int bus_read(unsigned reg, uint8_t *val) {
    reads++;
    if (fail_read) { *val = 0x5A; return -EIO; }
    *val = hw[reg % NREG];
    return 0;
}
int bus_write(unsigned reg, uint8_t val) {
    writes++;
    if (fail_write) return -110;
    hw[reg % NREG] = val;
    return 0;
}
static struct regmap map;
static void reset(void) {
    memset(&map, 0, sizeof map);
    memset(hw, 0, sizeof hw);
    reads = writes = fail_read = fail_write = 0;
}
int main(void) {
    reset();
    hw[2] = 0xA5;
    int ret = my_update_bits(&map, 2, 0x0F, 0x03);
    CHECK("changes only the masked bits and returns 0", ret == 0 && hw[2] == 0xA3);
    my_update_bits(&map, 2, 0x30, 0xDF);
    CHECK("bits of val outside the mask are ignored", hw[2] == 0x93);
    CHECK("a cached register is read from the bus only once", reads == 1 && writes == 2);
    my_update_bits(&map, 2, 0x0F, 0x03);
    CHECK("no bus write when nothing changes", writes == 2 && reads == 1 && hw[2] == 0x93);

    reset();
    my_update_bits(&map, VREG, 0x01, 0x01);
    hw[VREG] = 0x81; /* the chip changes it on its own */
    my_update_bits(&map, VREG, 0x02, 0x02);
    CHECK("a volatile register is read from hardware every time", reads == 2 && hw[VREG] == 0x83);
    writes = 0;
    ret = my_update_bits(&map, VREG, 0x02, 0x02);
    CHECK("an unchanged volatile register is not written", ret == 0 && reads == 3 && writes == 0);

    reset();
    hw[4] = 0xF0;
    fail_read = 1;
    ret = my_update_bits(&map, 4, 0x01, 0x01);
    CHECK("a read error is returned and nothing is written", ret == -EIO && writes == 0);
    fail_read = 0;
    ret = my_update_bits(&map, 4, 0x01, 0x01);
    CHECK("a failed read leaves nothing in the cache", ret == 0 && hw[4] == 0xF1);

    reset();
    hw[5] = 0x10;
    fail_write = 1;
    ret = my_update_bits(&map, 5, 0x0F, 0x07);
    CHECK("a write error is returned unchanged", ret == -110 && hw[5] == 0x10);
    fail_write = 0;
    ret = my_update_bits(&map, 5, 0x0F, 0x07);
    CHECK("after a failed write, the same update writes again", ret == 0 && writes == 2 && hw[5] == 0x17);
    my_update_bits(&map, 5, 0x20, 0x20);
    CHECK("a successful write updates the cache", hw[5] == 0x37 && reads <= 2 && writes == 3);
    return 0;
}
`,
    solution: `#include <stdbool.h>
#include <stdint.h>
#define NREG 16
#define EIO 5
struct regmap { uint8_t cache[NREG]; bool cached[NREG]; };
bool reg_volatile(unsigned reg);
int bus_read(unsigned reg, uint8_t *val);
int bus_write(unsigned reg, uint8_t val);

int my_update_bits(struct regmap *map, unsigned reg, uint8_t mask, uint8_t val) {
    bool vol = reg_volatile(reg);
    uint8_t old;

    if (!vol && map->cached[reg]) {
        old = map->cache[reg];
    } else {
        int ret = bus_read(reg, &old);
        if (ret)
            return ret;
        if (!vol) {
            map->cache[reg] = old;
            map->cached[reg] = true;
        }
    }

    uint8_t new_val = (uint8_t)((old & ~mask) | (val & mask));
    if (new_val == old)
        return 0;

    int ret = bus_write(reg, new_val);
    if (ret)
        return ret;                 /* the cache still holds the old value */
    if (!vol)
        map->cache[reg] = new_val;
    return 0;
}
`,
    hints: [
      "Split it into three steps: get the old value, compute the new one, write it only if it differs.",
      "Ask reg_volatile() twice: before trusting the cache and before filling it.",
      "Update the cache only after the bus call has succeeded.",
    ],
  },
  {
    slug: "linux-i2c-transfer-retry",
    lessonSlug: "i2c-spi-client-drivers",
    title: "I²C register read with bounded retry",
    difficulty: "core",
    promptMd: `Write \`sensor_read16(client, reg, val)\`: read a 16-bit big-endian register as **one transfer of two messages**, first a
write of the register number (1 byte), then a read of 2 bytes (\`I2C_M_RD\`), both to \`client->addr\`.

\`i2c_transfer()\` returns the number of messages completed, or a negative errno.

- Success is exactly 2: store the value in \`*val\` and return 0.
- A smaller count (0 or 1) is a failure: return \`-EIO\`.
- \`-EAGAIN\` (arbitration lost) is worth another try: make at most \`MAX_TRIES\` attempts in total, then return \`-EAGAIN\`.
- Return every other negative errno at once, unchanged.
- On failure leave \`*val\` untouched.

**Simplification:** the real I²C core can already retry \`-EAGAIN\` itself (\`adapter->retries\`). Here the loop is yours.`,
    starter: `#include <stdint.h>
#define EIO 5
#define EAGAIN 11
#define I2C_M_RD 0x0001
#define MAX_TRIES 3
struct i2c_msg { uint16_t addr; uint16_t flags; uint16_t len; uint8_t *buf; };
struct i2c_adapter;
struct i2c_client { uint16_t addr; struct i2c_adapter *adapter; };
int i2c_transfer(struct i2c_adapter *adap, struct i2c_msg *msgs, int num);

int sensor_read16(struct i2c_client *client, uint8_t reg, uint16_t *val) {
    (void)client; (void)reg; (void)val;
    return -EIO; /* TODO */
}
`,
    tests:
      HARNESS +
      `#include <string.h>
#define EIO 5
#define EAGAIN 11
#define I2C_M_RD 0x0001
#define MAX_TRIES 3
struct i2c_msg { uint16_t addr; uint16_t flags; uint16_t len; uint8_t *buf; };
struct i2c_adapter;
struct i2c_client { uint16_t addr; struct i2c_adapter *adapter; };
int i2c_transfer(struct i2c_adapter *adap, struct i2c_msg *msgs, int num);
int sensor_read16(struct i2c_client *client, uint8_t reg, uint16_t *val);

struct i2c_adapter { int unused; };
static struct i2c_adapter bus;
static int script[16], nscript, calls, shape_ok;
static uint8_t data[2], want_reg;
int i2c_transfer(struct i2c_adapter *adap, struct i2c_msg *m, int num) {
    int ret = calls < nscript ? script[calls] : -121;
    calls++;
    if (adap != &bus || num != 2 || m[0].addr != 0x48 || m[1].addr != 0x48 || m[0].flags != 0 || m[1].flags != I2C_M_RD ||
        m[0].len != 1 || m[1].len != 2 || m[0].buf[0] != want_reg) {
        shape_ok = 0;
        return -22;
    }
    m[1].buf[0] = ret == 2 ? data[0] : 0xEE;
    m[1].buf[1] = ret == 2 ? data[1] : 0xEE;
    return ret;
}
static uint16_t out;
static int run(const int *s, int n, uint8_t hi, uint8_t lo) {
    struct i2c_client client = { 0x48, &bus };
    memcpy(script, s, (size_t)n * sizeof *s);
    nscript = n; calls = 0; shape_ok = 1;
    data[0] = hi; data[1] = lo;
    want_reg = 0x0C;
    out = 0x1234;
    return sensor_read16(&client, want_reg, &out);
}
#define RUN(hi, lo, ...) run((const int[]){ __VA_ARGS__ }, (int)(sizeof((int[]){ __VA_ARGS__ }) / sizeof(int)), hi, lo)
int main(void) {
    int ret = RUN(0xAB, 0xCD, 2);
    CHECK("one transfer: register write, then 2-byte read", calls == 1 && shape_ok);
    CHECK("the bytes are combined big-endian", ret == 0 && out == 0xABCD);
    ret = RUN(0x80, 0xFF, 2);
    CHECK("the top bit and a 0xFF low byte survive", ret == 0 && out == 0x80FF);
    ret = RUN(0, 1, 1);
    CHECK("one message of two is -EIO", ret == -EIO && calls == 1 && shape_ok && out == 0x1234);
    ret = RUN(0, 1, 0);
    CHECK("zero messages is not success", ret == -EIO && calls == 1 && shape_ok && out == 0x1234);
    ret = RUN(0, 1, -6, 2);
    CHECK("-ENXIO is passed through without a retry", ret == -6 && calls == 1 && shape_ok && out == 0x1234);
    ret = RUN(0, 1, -110, 2);
    CHECK("-ETIMEDOUT is passed through without a retry", ret == -110 && calls == 1 && shape_ok);
    ret = RUN(0x01, 0x02, -EAGAIN, -EAGAIN, 2);
    CHECK("-EAGAIN is retried until it succeeds", ret == 0 && calls == 3 && shape_ok && out == 0x0102);
    ret = RUN(0, 1, -EAGAIN, -EAGAIN, -EAGAIN, 2);
    CHECK("after MAX_TRIES attempts it gives up with -EAGAIN", ret == -EAGAIN && calls == MAX_TRIES && shape_ok && out == 0x1234);
    ret = RUN(0, 1, -EAGAIN, -6, 2);
    CHECK("a different error during retries ends them", ret == -6 && calls == 2 && shape_ok);
    ret = RUN(0, 1, -EAGAIN, 1, 2);
    CHECK("a short transfer after a retry is -EIO", ret == -EIO && calls == 2 && shape_ok && out == 0x1234);
    return 0;
}
`,
    solution: `#include <stdint.h>
#define EIO 5
#define EAGAIN 11
#define I2C_M_RD 0x0001
#define MAX_TRIES 3
struct i2c_msg { uint16_t addr; uint16_t flags; uint16_t len; uint8_t *buf; };
struct i2c_adapter;
struct i2c_client { uint16_t addr; struct i2c_adapter *adapter; };
int i2c_transfer(struct i2c_adapter *adap, struct i2c_msg *msgs, int num);

int sensor_read16(struct i2c_client *client, uint8_t reg, uint16_t *val) {
    uint8_t buf[2];
    struct i2c_msg msgs[2] = {
        { .addr = client->addr, .flags = 0,        .len = 1, .buf = &reg },
        { .addr = client->addr, .flags = I2C_M_RD, .len = 2, .buf = buf },
    };
    int ret = -EAGAIN;

    for (int i = 0; i < MAX_TRIES && ret == -EAGAIN; i++)
        ret = i2c_transfer(client->adapter, msgs, 2);

    if (ret < 0)
        return ret;
    if (ret != 2)
        return -EIO;                 /* partial transfer */
    *val = (uint16_t)((buf[0] << 8) | buf[1]);
    return 0;
}
`,
    hints: [
      "Build the two struct i2c_msg entries once; the same array can be sent again.",
      "Loop only while the result is -EAGAIN and attempts remain, then classify the final result in one place.",
      "A positive return is a message count, not a byte count and not a success flag.",
    ],
  },
  {
    slug: "linux-dma-map-unwind",
    lessonSlug: "linux-dma-api",
    title: "Map buffers into a descriptor ring, and unwind",
    difficulty: "stretch",
    promptMd: `Write \`ring_map(dev, bufs, n, ring, dir)\`: map \`n\` buffers (1 to \`RING_SIZE\`) for the device and describe them in
\`ring[0..n-1]\`. All descriptors are zero on entry. The device is idle; once started it reads \`ring[0]\`, \`ring[1]\`, …
and stops at the first one without \`DESC_OWN\`.

1. Map each buffer with \`dma_map_single()\` and the given direction, and check each result with \`dma_mapping_error()\`.
   No particular address value, not even 0, means failure.
2. Each descriptor gets the DMA address, the length and \`DESC_OWN\` in \`flags\`.
3. Hand over \`ring[0]\` **last**: everything else must be written, then \`dma_wmb()\`, then \`ring[0].flags\`.
4. If a mapping fails, unmap exactly the buffers already mapped (same length and direction), leave no descriptor owned,
   and return \`-ENOMEM\`. Otherwise return 0.

**Simplifications:** real descriptors use fixed-endian fields (\`__le32\`), and a driver would ring a doorbell afterwards.`,
    starter: `#include <stddef.h>
#include <stdint.h>
#define ENOMEM 12
#define RING_SIZE 8
#define DESC_OWN (1u << 31)
typedef uint64_t dma_addr_t;
enum dma_data_direction { DMA_BIDIRECTIONAL = 0, DMA_TO_DEVICE = 1, DMA_FROM_DEVICE = 2 };
struct device;
struct buf { void *data; size_t len; };
struct desc { dma_addr_t addr; uint32_t len; uint32_t flags; };
dma_addr_t dma_map_single(struct device *dev, void *ptr, size_t size, enum dma_data_direction dir);
int dma_mapping_error(struct device *dev, dma_addr_t addr);
void dma_unmap_single(struct device *dev, dma_addr_t addr, size_t size, enum dma_data_direction dir);
void dma_wmb(void);

int ring_map(struct device *dev, const struct buf *bufs, int n, struct desc *ring, enum dma_data_direction dir) {
    (void)dev; (void)bufs; (void)n; (void)ring; (void)dir;
    return -ENOMEM; /* TODO */
}
`,
    tests:
      HARNESS +
      `#include <string.h>
#define ENOMEM 12
#define RING_SIZE 8
#define DESC_OWN (1u << 31)
typedef uint64_t dma_addr_t;
enum dma_data_direction { DMA_BIDIRECTIONAL = 0, DMA_TO_DEVICE = 1, DMA_FROM_DEVICE = 2 };
struct device;
struct buf { void *data; size_t len; };
struct desc { dma_addr_t addr; uint32_t len; uint32_t flags; };
dma_addr_t dma_map_single(struct device *dev, void *ptr, size_t size, enum dma_data_direction dir);
int dma_mapping_error(struct device *dev, dma_addr_t addr);
void dma_unmap_single(struct device *dev, dma_addr_t addr, size_t size, enum dma_data_direction dir);
void dma_wmb(void);
int ring_map(struct device *dev, const struct buf *bufs, int n, struct desc *ring, enum dma_data_direction dir);

struct device { int unused; };
static struct device the_dev;
static struct { dma_addr_t addr; void *ptr; size_t size; enum dma_data_direction dir; int live, checked; } maps[64];
static int nmaps, attempts, fail_at, bad_unmap, unmaps, wmbs;
static struct desc ring[RING_SIZE], at_wmb[RING_SIZE];
static char mem[RING_SIZE][64];
static struct buf bufs[RING_SIZE];
dma_addr_t dma_map_single(struct device *dev, void *ptr, size_t size, enum dma_data_direction dir) {
    if (dev != &the_dev || attempts++ == fail_at || nmaps >= 64) return ~(dma_addr_t)0;
    maps[nmaps].addr = (dma_addr_t)nmaps * 0x1000; /* bus address 0 is valid */
    maps[nmaps].ptr = ptr; maps[nmaps].size = size; maps[nmaps].dir = dir;
    maps[nmaps].live = 1; maps[nmaps].checked = 0;
    return maps[nmaps++].addr;
}
int dma_mapping_error(struct device *dev, dma_addr_t addr) {
    (void)dev;
    if (addr == ~(dma_addr_t)0) return -ENOMEM;
    for (int i = 0; i < nmaps; i++) if (maps[i].addr == addr) maps[i].checked = 1;
    return 0;
}
void dma_unmap_single(struct device *dev, dma_addr_t addr, size_t size, enum dma_data_direction dir) {
    unmaps++;
    for (int i = 0; i < nmaps; i++)
        if (dev == &the_dev && maps[i].live && maps[i].addr == addr && maps[i].size == size && maps[i].dir == dir) {
            maps[i].live = 0;
            return;
        }
    bad_unmap++;
}
void dma_wmb(void) { wmbs++; memcpy(at_wmb, ring, sizeof ring); }
static int run(int n, int fail, enum dma_data_direction dir) {
    memset(ring, 0, sizeof ring); memset(at_wmb, 0, sizeof at_wmb);
    nmaps = attempts = bad_unmap = unmaps = wmbs = 0;
    fail_at = fail;
    for (int i = 0; i < RING_SIZE; i++) { bufs[i].data = mem[i]; bufs[i].len = 10u + (size_t)i; }
    return ring_map(&the_dev, bufs, n, ring, dir);
}
static int live(void) { int c = 0; for (int i = 0; i < nmaps; i++) c += maps[i].live; return c; }
static int owned(void) { int c = 0; for (int i = 0; i < RING_SIZE; i++) c += (ring[i].flags & DESC_OWN) != 0; return c; }
static int mapped_right(int n, enum dma_data_direction dir) {
    if (nmaps != n) return 0;
    for (int i = 0; i < n; i++) if (maps[i].ptr != mem[i] || maps[i].size != bufs[i].len || maps[i].dir != dir) return 0;
    return 1;
}
static int described(const struct desc *r, int n) {
    if (nmaps != n) return 0;
    for (int i = 0; i < n; i++) if (r[i].addr != maps[i].addr || r[i].len != bufs[i].len) return 0;
    return 1;
}
int main(void) {
    int ret = run(4, -1, DMA_TO_DEVICE);
    CHECK("success: 0 returned and every buffer stays mapped", ret == 0 && live() == 4 && unmaps == 0);
    CHECK("each descriptor has its buffer's address and length", ret == 0 && described(ring, 4));
    CHECK("exactly the n descriptors are handed to the device", ret == 0 && owned() == 4 && (ring[0].flags & ring[3].flags & DESC_OWN));
    CHECK("buffers are mapped with their length and DMA_TO_DEVICE", mapped_right(4, DMA_TO_DEVICE));
    int checked = 1;
    for (int i = 0; i < nmaps; i++) checked &= maps[i].checked;
    CHECK("every mapping is checked with dma_mapping_error()", nmaps == 4 && checked);
    CHECK("ring[0] is handed over last, after dma_wmb()", wmbs >= 1 && described(at_wmb, 4) && !(at_wmb[0].flags & DESC_OWN) &&
          (at_wmb[1].flags & at_wmb[2].flags & at_wmb[3].flags & DESC_OWN) && (ring[0].flags & DESC_OWN));
    ret = run(1, -1, DMA_FROM_DEVICE);
    CHECK("the given direction is used, also for one buffer", ret == 0 && mapped_right(1, DMA_FROM_DEVICE) && owned() == 1 &&
          wmbs >= 1 && !(at_wmb[0].flags & DESC_OWN));
    ret = run(5, 3, DMA_FROM_DEVICE);
    CHECK("a failed mapping returns -ENOMEM and stops there", ret == -ENOMEM && attempts == 4);
    CHECK("exactly the earlier buffers are unmapped, as they were mapped", nmaps == 3 && unmaps == 3 && bad_unmap == 0 && live() == 0);
    CHECK("no descriptor is owned by the device after a failure", nmaps == 3 && owned() == 0);
    ret = run(5, 0, DMA_TO_DEVICE);
    CHECK("a failure on the first buffer unmaps nothing", ret == -ENOMEM && attempts == 1 && unmaps == 0 && owned() == 0);
    ret = run(RING_SIZE, RING_SIZE - 1, DMA_TO_DEVICE);
    CHECK("a failure on the last buffer leaves nothing behind", ret == -ENOMEM && nmaps == RING_SIZE - 1 && live() == 0 &&
          bad_unmap == 0 && owned() == 0);
    return 0;
}
`,
    solution: `#include <stddef.h>
#include <stdint.h>
#define ENOMEM 12
#define RING_SIZE 8
#define DESC_OWN (1u << 31)
typedef uint64_t dma_addr_t;
enum dma_data_direction { DMA_BIDIRECTIONAL = 0, DMA_TO_DEVICE = 1, DMA_FROM_DEVICE = 2 };
struct device;
struct buf { void *data; size_t len; };
struct desc { dma_addr_t addr; uint32_t len; uint32_t flags; };
dma_addr_t dma_map_single(struct device *dev, void *ptr, size_t size, enum dma_data_direction dir);
int dma_mapping_error(struct device *dev, dma_addr_t addr);
void dma_unmap_single(struct device *dev, dma_addr_t addr, size_t size, enum dma_data_direction dir);
void dma_wmb(void);

int ring_map(struct device *dev, const struct buf *bufs, int n, struct desc *ring, enum dma_data_direction dir) {
    int i;

    for (i = 0; i < n; i++) {
        dma_addr_t addr = dma_map_single(dev, bufs[i].data, bufs[i].len, dir);
        if (dma_mapping_error(dev, addr))
            goto unwind;
        ring[i].addr = addr;
        ring[i].len = (uint32_t)bufs[i].len;
        ring[i].flags = i ? DESC_OWN : 0;   /* unreachable until ring[0] is owned */
    }
    dma_wmb();
    ring[0].flags = DESC_OWN;
    return 0;

unwind:
    while (--i >= 0) {                      /* the failed one was never mapped */
        ring[i].flags = 0;
        dma_unmap_single(dev, ring[i].addr, ring[i].len, dir);
    }
    return -ENOMEM;
}
`,
    hints: [
      "The descriptors already written tell you the address and length of every earlier mapping.",
      "When mapping i fails, the ones to undo are i - 1 down to 0. The failed one was never mapped.",
      "Treat ring[0].flags as the start button: fill in everything else first, then the barrier, then that one word.",
    ],
  },
];
