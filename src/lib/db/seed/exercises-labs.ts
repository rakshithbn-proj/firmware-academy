// More C labs (PW-25): driver logic, interrupt and concurrency models, trace decoding and find-the-bug labs.
// Hardware and kernel services are simulated by each harness, so everything runs on the host.
import { HARNESS } from "./exercise-harness";
import type { SeedExercise } from "./exercises-content";

export const labExercises: SeedExercise[] = [
  // ─── Embedded C ────────────────────────────────────────────────────────────
  {
    slug: "button-state-machine",
    lessonSlug: "state-machines",
    title: "Debounced button: click and long press",
    difficulty: "core",
    promptMd: `\`button_step(b, raw)\` is called once per millisecond with the raw pin level (\`true\` = pressed). Return one event:

- **Debounce:** the accepted level changes only after \`DEBOUNCE\` (20) *consecutive* samples that differ from it. A
  sample that agrees with the accepted level restarts the count.
- \`EV_LONG\`: once per press, on the \`LONG_PRESS\`-th (800th) step after the step that accepted the press, if the button
  is still accepted as pressed.
- \`EV_CLICK\`: on the step that accepts the release, unless this press already produced \`EV_LONG\`.
- Otherwise \`EV_NONE\`.

\`struct button\` starts zeroed. No blocking, no delays: that is what makes it testable.`,
    starter: `#include <stdint.h>
#include <stdbool.h>

#define DEBOUNCE   20
#define LONG_PRESS 800
enum event { EV_NONE, EV_CLICK, EV_LONG };
struct button {
    bool pressed;        /* accepted level */
    bool long_sent;
    uint16_t differ;     /* consecutive samples that differ from the accepted level */
    uint16_t held;       /* steps since the press was accepted */
};

enum event button_step(struct button *b, bool raw) {
    (void)b; (void)raw;
    return EV_NONE; /* TODO */
}
`,
    tests:
      HARNESS +
      `enum event { EV_NONE, EV_CLICK, EV_LONG };
struct button { bool pressed; bool long_sent; uint16_t differ; uint16_t held; };
enum event button_step(struct button *b, bool raw);
static int clicks, longs, last_at;
static void feed(struct button *b, bool raw, int n) {
    for (int i = 1; i <= n; i++) {
        enum event e = button_step(b, raw);
        if (e == EV_CLICK) { clicks++; last_at = i; }
        if (e == EV_LONG) { longs++; last_at = i; }
    }
}
static void reset(struct button *b) { *b = (struct button){0}; clicks = longs = last_at = 0; }
int main(void) {
    struct button b;
    reset(&b);
    feed(&b, true, 19); feed(&b, false, 100);
    CHECK("19 samples are only a glitch", !b.pressed && clicks == 0);
    reset(&b);
    for (int i = 0; i < 30; i++) { feed(&b, true, 10); feed(&b, false, 1); }
    CHECK("bouncing never accumulates", !b.pressed);
    reset(&b);
    feed(&b, true, 20);
    CHECK("20 samples accept the press", b.pressed);
    CHECK_EQ("no event on press", clicks + longs, 0);
    feed(&b, false, 19);
    CHECK_EQ("release not accepted yet", clicks, 0);
    feed(&b, false, 1);
    CHECK_EQ("click on the accepted release", clicks, 1);
    reset(&b);
    feed(&b, true, 20); feed(&b, true, 799);
    CHECK_EQ("no long press after 799 steps", longs, 0);
    feed(&b, true, 1);
    CHECK_EQ("long press on step 800", longs, 1);
    feed(&b, true, 5000);
    CHECK_EQ("long press is sent once", longs, 1);
    feed(&b, false, 50);
    CHECK_EQ("no click after a long press", clicks, 0);
    feed(&b, true, 100); feed(&b, false, 100);
    CHECK("the next short press clicks again", clicks == 1 && longs == 1);
    reset(&b);
    feed(&b, true, 100); feed(&b, false, 5); feed(&b, true, 5); feed(&b, false, 20);
    CHECK_EQ("bounce on release gives one click", clicks, 1);
    return 0;
}
`,
    solution: `#include <stdint.h>
#include <stdbool.h>

#define DEBOUNCE   20
#define LONG_PRESS 800
enum event { EV_NONE, EV_CLICK, EV_LONG };
struct button {
    bool pressed;        /* accepted level */
    bool long_sent;
    uint16_t differ;     /* consecutive samples that differ from the accepted level */
    uint16_t held;       /* steps since the press was accepted */
};

enum event button_step(struct button *b, bool raw) {
    if (raw == b->pressed) {
        b->differ = 0;
    } else if (++b->differ >= DEBOUNCE) {
        b->differ = 0;
        b->pressed = raw;
        if (raw) {
            b->held = 0;
            b->long_sent = false;
            return EV_NONE;
        }
        return b->long_sent ? EV_NONE : EV_CLICK;
    }
    if (b->pressed && !b->long_sent && ++b->held >= LONG_PRESS) {
        b->long_sent = true;     /* also stops held from counting on and wrapping */
        return EV_LONG;
    }
    return EV_NONE;
}
`,
    hints: [
      "Separate the two jobs: first decide whether the accepted level changed on this step, then derive the event.",
      "Reset the differ counter whenever raw equals the accepted level; that is what makes the samples consecutive.",
      "Stop counting held once the long press was sent, or a very long press wraps a 16-bit counter and fires again.",
    ],
  },
  // ─── ARM ───────────────────────────────────────────────────────────────────
  {
    slug: "gic-acknowledge-eoi",
    lessonSlug: "gic-interrupt-controller",
    title: "Model GIC acknowledge and end-of-interrupt",
    difficulty: "stretch",
    promptMd: `Model how a GIC CPU interface chooses interrupts. Lower priority numbers are **more** urgent.

\`gic_ack(g)\` models a read of \`ICC_IAR1_EL1\`. Among interrupts that are enabled, not active and pending, take the most
urgent one (the lowest INTID on a tie). An interrupt is pending if its edge \`latch\` is set **or** its level \`line\` is
high. Signal it only if its priority is strictly more urgent than both the mask \`pmr\` and the running priority.

- On success: clear the latch, mark it active, push its priority on the running stack, return the INTID.
- Otherwise return 1023 (spurious) and change nothing.

\`gic_eoi(g, id)\` models \`ICC_EOIR1_EL1\` with \`EOImode = 0\`: drop the running priority and deactivate the interrupt.
Ignore 1023. The running priority with nothing active is 0xFF. EOIs arrive in reverse order of acknowledgement.`,
    starter: `#include <stdint.h>
#include <stdbool.h>

#define NIRQ 16
#define SPURIOUS 1023u
struct gic {
    uint8_t prio[NIRQ];
    bool enabled[NIRQ], latch[NIRQ], line[NIRQ], active[NIRQ];
    uint8_t pmr;
    uint8_t running[NIRQ];   /* priorities of the active interrupts, innermost last */
    unsigned depth;
};

unsigned gic_ack(struct gic *g) {
    (void)g;
    return SPURIOUS; /* TODO */
}

void gic_eoi(struct gic *g, unsigned id) {
    (void)g; (void)id; /* TODO */
}
`,
    tests:
      HARNESS +
      `#define NIRQ 16
struct gic {
    uint8_t prio[NIRQ];
    bool enabled[NIRQ], latch[NIRQ], line[NIRQ], active[NIRQ];
    uint8_t pmr;
    uint8_t running[NIRQ];
    unsigned depth;
};
unsigned gic_ack(struct gic *g);
void gic_eoi(struct gic *g, unsigned id);
static struct gic fresh(void) {
    struct gic g = {0};
    g.pmr = 0xF0;
    for (int i = 0; i < NIRQ; i++) { g.prio[i] = 0xA0; g.enabled[i] = true; }
    return g;
}
int main(void) {
    struct gic g = fresh();
    CHECK_EQ("nothing pending is spurious", gic_ack(&g), 1023);
    g.latch[5] = g.latch[9] = true; g.prio[9] = 0x40;
    CHECK_EQ("most urgent first", gic_ack(&g), 9);
    CHECK("ack makes it active and clears the latch", g.active[9] && !g.latch[9]);
    CHECK_EQ("a less urgent one does not preempt", gic_ack(&g), 1023);
    g.latch[3] = true; g.prio[3] = 0x20;
    CHECK_EQ("a more urgent one preempts", gic_ack(&g), 3);
    g.latch[4] = true; g.prio[4] = 0x20;
    CHECK_EQ("equal priority does not preempt", gic_ack(&g), 1023);
    gic_eoi(&g, 3);
    CHECK_EQ("after EOI the equal one is taken", gic_ack(&g), 4);
    gic_eoi(&g, 4); gic_eoi(&g, 9);
    CHECK_EQ("then the low-priority one", gic_ack(&g), 5);
    gic_eoi(&g, 5);
    CHECK("all inactive at the end", g.depth == 0 && !g.active[3] && !g.active[4] && !g.active[5] && !g.active[9]);
    g = fresh();
    g.latch[7] = g.latch[2] = true;
    CHECK_EQ("lowest INTID wins a tie", gic_ack(&g), 2);
    g = fresh();
    g.latch[1] = true; g.pmr = 0xA0;
    CHECK("masked by PMR stays pending", gic_ack(&g) == 1023 && g.latch[1]);
    g.pmr = 0xF0; g.enabled[1] = false;
    CHECK_EQ("disabled is not signalled", gic_ack(&g), 1023);
    g = fresh();
    g.line[6] = true;
    CHECK_EQ("level interrupt taken", gic_ack(&g), 6);
    g.prio[6] = 0x10;
    CHECK_EQ("an active interrupt is not taken twice", gic_ack(&g), 1023);
    gic_eoi(&g, 6);
    CHECK_EQ("line still high after EOI: taken again (storm)", gic_ack(&g), 6);
    g.line[6] = false; gic_eoi(&g, 6);
    CHECK_EQ("cause cleared in the device: quiet", gic_ack(&g), 1023);
    gic_eoi(&g, 1023);
    CHECK_EQ("EOI of 1023 is ignored", g.depth, 0);
    return 0;
}
`,
    solution: `#include <stdint.h>
#include <stdbool.h>

#define NIRQ 16
#define SPURIOUS 1023u
struct gic {
    uint8_t prio[NIRQ];
    bool enabled[NIRQ], latch[NIRQ], line[NIRQ], active[NIRQ];
    uint8_t pmr;
    uint8_t running[NIRQ];   /* priorities of the active interrupts, innermost last */
    unsigned depth;
};

unsigned gic_ack(struct gic *g) {
    unsigned best = SPURIOUS;
    for (unsigned i = 0; i < NIRQ; i++) {
        if (!g->enabled[i] || g->active[i] || !(g->latch[i] || g->line[i]))
            continue;
        if (best == SPURIOUS || g->prio[i] < g->prio[best])   /* strict: the lowest INTID keeps a tie */
            best = i;
    }
    uint8_t running = g->depth ? g->running[g->depth - 1] : 0xFF;
    if (best == SPURIOUS || g->prio[best] >= g->pmr || g->prio[best] >= running)
        return SPURIOUS;
    g->latch[best] = false;
    g->active[best] = true;
    g->running[g->depth++] = g->prio[best];
    return best;
}

void gic_eoi(struct gic *g, unsigned id) {
    if (id >= NIRQ || !g->active[id])
        return;
    g->active[id] = false;
    if (g->depth)
        g->depth--;
}
`,
    hints: [
      "First find the best candidate, then decide whether it may be signalled. Don't change any state before that decision.",
      "The running priority is the top of the stack. Use >= in the comparison: equal priority never preempts.",
      "Don't touch line[]: only the device lowers it. That is why an uncleared level interrupt storms.",
    ],
  },
  // ─── Embedded Linux ────────────────────────────────────────────────────────
  {
    slug: "linux-devm-unwind",
    lessonSlug: "devm-managed-resources",
    title: "Managed resources: build devm and use it in probe",
    difficulty: "core",
    promptMd: `Model the kernel's managed resources, then use them.

1. \`devm_add_action_or_reset(dev, fn, data)\` records a cleanup step and returns 0. If all \`MAX_RES\` slots are in use, it
   calls \`fn(data)\` at once and returns \`-ENOMEM\`.
2. \`devres_release_all(dev)\` runs the recorded steps in **reverse order**, each exactly once, and leaves none.
3. \`demo_probe(dev)\` turns on the regulator, then the clock, then requests the IRQ. After each successful step, register
   its undo function (\`undo_*\`, with \`data = dev\`). On any error return that error and nothing else: like the driver
   core, the harness calls \`devres_release_all()\` when probe fails and after remove.

The harness provides \`regulator_on()\`, \`clock_on()\`, \`irq_request()\` (0 or a negative errno) and the \`undo_*\` functions.`,
    starter: `#include <stddef.h>
#define ENOMEM 12
#define MAX_RES 4
typedef void (*action_fn)(void *data);
struct device {
    struct { action_fn fn; void *data; } res[MAX_RES];
    int nres;
};
int regulator_on(void);
int clock_on(void);
int irq_request(void);
void undo_regulator(void *dev);
void undo_clock(void *dev);
void undo_irq(void *dev);

int devm_add_action_or_reset(struct device *dev, action_fn fn, void *data) {
    (void)dev; (void)fn; (void)data;
    return 0; /* TODO */
}

void devres_release_all(struct device *dev) {
    (void)dev; /* TODO */
}

int demo_probe(struct device *dev) {
    (void)dev;
    return regulator_on(); /* TODO: the rest, with cleanup */
}
`,
    tests:
      HARNESS +
      `#include <string.h>
#define MAX_RES 4
typedef void (*action_fn)(void *data);
struct device { struct { action_fn fn; void *data; } res[MAX_RES]; int nres; };
int devm_add_action_or_reset(struct device *dev, action_fn fn, void *data);
void devres_release_all(struct device *dev);
int demo_probe(struct device *dev);
static char log_[64];
static int fail_at;
static void put(const char *s) { if (strlen(log_) + strlen(s) < sizeof log_) strcat(log_, s); }
int regulator_on(void) { if (fail_at == 1) return -19; put("R"); return 0; }
int clock_on(void) { if (fail_at == 2) return -5; put("C"); return 0; }
int irq_request(void) { if (fail_at == 3) return -16; put("I"); return 0; }
void undo_regulator(void *d) { (void)d; put("r"); }
void undo_clock(void *d) { (void)d; put("c"); }
void undo_irq(void *d) { (void)d; put("i"); }
static void mark(void *d) { put(d); }
static int probe(int fail) {
    struct device dev = {0};
    log_[0] = 0; fail_at = fail;
    int ret = demo_probe(&dev);
    if (ret == 0) put("|");
    devres_release_all(&dev);
    return ret;
}
int main(void) {
    struct device d = {0};
    devm_add_action_or_reset(&d, mark, "1");
    devm_add_action_or_reset(&d, mark, "2");
    devm_add_action_or_reset(&d, mark, "3");
    CHECK("nothing runs while registering", log_[0] == 0);
    devres_release_all(&d);
    CHECK("released in reverse order", !strcmp(log_, "321"));
    devres_release_all(&d);
    CHECK("each step runs once", !strcmp(log_, "321"));
    log_[0] = 0;
    for (int i = 0; i < MAX_RES; i++) devm_add_action_or_reset(&d, mark, ".");
    int ret = devm_add_action_or_reset(&d, mark, "X");
    CHECK("no slot: -ENOMEM, and the undo runs at once", ret == -12 && !strcmp(log_, "X"));
    devres_release_all(&d);
    CHECK("the other steps still run", !strcmp(log_, "X...."));
    CHECK("probe succeeds; remove undoes in reverse", probe(0) == 0 && !strcmp(log_, "RCI|icr"));
    CHECK("regulator fails: nothing to undo", probe(1) == -19 && !strcmp(log_, ""));
    CHECK("clock fails: the regulator is undone", probe(2) == -5 && !strcmp(log_, "Rr"));
    CHECK("irq fails: clock, then regulator", probe(3) == -16 && !strcmp(log_, "RCcr"));
    return 0;
}
`,
    solution: `#include <stddef.h>
#define ENOMEM 12
#define MAX_RES 4
typedef void (*action_fn)(void *data);
struct device {
    struct { action_fn fn; void *data; } res[MAX_RES];
    int nres;
};
int regulator_on(void);
int clock_on(void);
int irq_request(void);
void undo_regulator(void *dev);
void undo_clock(void *dev);
void undo_irq(void *dev);

int devm_add_action_or_reset(struct device *dev, action_fn fn, void *data) {
    if (dev->nres == MAX_RES) {
        fn(data);                      /* the resource is held already: undo it before failing */
        return -ENOMEM;
    }
    dev->res[dev->nres].fn = fn;
    dev->res[dev->nres].data = data;
    dev->nres++;
    return 0;
}

void devres_release_all(struct device *dev) {
    while (dev->nres > 0) {
        dev->nres--;
        dev->res[dev->nres].fn(dev->res[dev->nres].data);
    }
}

int demo_probe(struct device *dev) {
    int ret = regulator_on();
    if (ret)
        return ret;
    ret = devm_add_action_or_reset(dev, undo_regulator, dev);
    if (ret)
        return ret;

    ret = clock_on();
    if (ret)
        return ret;
    ret = devm_add_action_or_reset(dev, undo_clock, dev);
    if (ret)
        return ret;

    ret = irq_request();
    if (ret)
        return ret;
    return devm_add_action_or_reset(dev, undo_irq, dev);
}
`,
    hints: [
      "The records form a stack: push when registering, pop when releasing.",
      "In probe, never call the undo functions yourself; just return the error. That is the point of devm.",
      "Register each undo right after its step succeeds. Registering all three at the end leaks on the error paths.",
    ],
  },
  {
    slug: "linux-of-match",
    lessonSlug: "device-tree-fundamentals",
    title: "Match a device tree compatible list",
    difficulty: "core",
    promptMd: `A node's \`compatible\` property is raw bytes: NUL-terminated strings, one after another, most specific first.

Write \`of_match(prop, len, table)\`. \`table\` is a driver's list of supported strings, ended by \`NULL\`. Return the
index of the table entry that matches the **earliest string in the property**, or -1 if none does. The property's order
decides, not the table's: a driver that knows both \`acme,uart-v2\` and \`ns16550a\` must pick the specific entry.

The bytes come from a file, so don't trust them. If the last string has no terminating NUL, ignore that string, and
never read past \`prop[len - 1]\`. Strings must match completely.`,
    starter: `#include <stddef.h>
#include <string.h>

int of_match(const char *prop, size_t len, const char *const *table) {
    (void)prop; (void)len; (void)table;
    return -1; /* TODO */
}
`,
    tests:
      HARNESS +
      `#include <stdlib.h>
#include <string.h>
int of_match(const char *prop, size_t len, const char *const *table);
static const char *const uart[] = { "ns16550a", "acme,uart", "acme,uart-v2", NULL };
static const char *const none[] = { NULL };
int main(void) {
    static const char one[] = "acme,uart";
    static const char two[] = "acme,uart-v2\\0ns16550a";
    static const char fallback[] = "acme,uart-v9\\0ns16550a";
    static const char other[] = "acme,spi";
    CHECK_EQ("single string", (unsigned)of_match(one, sizeof one, uart), 1u);
    CHECK_EQ("the most specific string wins", (unsigned)of_match(two, sizeof two, uart), 2u);
    CHECK_EQ("falls back to the generic string", (unsigned)of_match(fallback, sizeof fallback, uart), 0u);
    CHECK("no match", of_match(other, sizeof other, uart) == -1 && of_match(one, sizeof one, uart) == 1);
    static const char prefix[] = "acme,uart-v";
    CHECK("a prefix is not a match", of_match(prefix, sizeof prefix, uart) == -1 && of_match(two, sizeof two, uart) == 2);
    CHECK("empty property", of_match("", 0, uart) == -1 && of_match(one, sizeof one, uart) == 1);
    CHECK("empty table", of_match(one, sizeof one, none) == -1 && of_match(one, sizeof one, uart) == 1);
    /* Unterminated: the byte after the property would complete the string. */
    static const char raw[] = "ns16550a\\0acme,uart";
    CHECK_EQ("an unterminated last string is ignored", (unsigned)of_match(raw + 9, 9, uart), (unsigned)-1);
    CHECK_EQ("strings before it still count", (unsigned)of_match(raw, 9 + 9, uart), 0u);
    return 0;
}
`,
    solution: `#include <stddef.h>
#include <string.h>

int of_match(const char *prop, size_t len, const char *const *table) {
    size_t pos = 0;
    while (pos < len) {
        const char *end = memchr(prop + pos, '\\0', len - pos);
        if (!end)
            break;                              /* unterminated: never treat it as a string */
        for (int i = 0; table[i]; i++)
            if (strcmp(prop + pos, table[i]) == 0)
                return i;
        pos = (size_t)(end - prop) + 1;
    }
    return -1;
}
`,
    hints: [
      "Outer loop over the property's strings, inner loop over the table. The other way round gives the table priority.",
      "memchr(prop + pos, 0, len - pos) finds the terminator without reading past the end; strlen can't promise that.",
      "Once you have found the NUL inside the property, strcmp is safe.",
    ],
  },
  {
    slug: "linux-chardev-rw",
    lessonSlug: "character-device-drivers",
    title: "read() and write() for a character device",
    difficulty: "core",
    promptMd: `Implement the data path of a small memory-backed character device (\`BUF_SZ\` = 16 bytes). Return the number of
bytes handled or a negative errno.

**\`demo_read\`** copies from \`*off\` up to \`d->len\` (the bytes written so far). At or past the end it returns 0 (end of file).

**\`demo_write\`** writes at \`*off\`, at most up to \`BUF_SZ\`, so a short write is fine. With no room left it returns
\`-ENOSPC\`. It extends \`d->len\` when it writes past the old end. An offset beyond \`d->len\` is \`-EINVAL\` (no holes).

For both:

- a negative offset is \`-EINVAL\`, and \`len == 0\` returns 0;
- advance \`*off\` only on success;
- \`copy_to_user\` and \`copy_from_user\` return the number of bytes **not** copied; anything but 0 is \`-EFAULT\`, and \`d->len\`
  must not change;
- \`len\` comes from user space and can be \`SIZE_MAX\`: \`*off + len\` can overflow.`,
    starter: `#include <stddef.h>
#include <stdint.h>
#define EFAULT 14
#define EINVAL 22
#define ENOSPC 28
#define BUF_SZ 16
struct demo { char buf[BUF_SZ]; size_t len; };
size_t copy_to_user(void *to, const void *from, size_t n);
size_t copy_from_user(void *to, const void *from, size_t n);

long demo_read(struct demo *d, char *ubuf, size_t len, int64_t *off) {
    (void)d; (void)ubuf; (void)len; (void)off;
    return -EINVAL; /* TODO */
}

long demo_write(struct demo *d, const char *ubuf, size_t len, int64_t *off) {
    (void)d; (void)ubuf; (void)len; (void)off;
    return -EINVAL; /* TODO */
}
`,
    tests:
      HARNESS +
      `#include <string.h>
#define BUF_SZ 16
struct demo { char buf[BUF_SZ]; size_t len; };
long demo_read(struct demo *d, char *ubuf, size_t len, int64_t *off);
long demo_write(struct demo *d, const char *ubuf, size_t len, int64_t *off);
static int fault;
static size_t biggest;
static size_t copy(void *to, const void *from, size_t n) {
    if (n > biggest) biggest = n;
    if (n > 64) return n;
    if (fault) { memcpy(to, from, n / 2); return n - n / 2; }
    memcpy(to, from, n);
    return 0;
}
size_t copy_to_user(void *to, const void *from, size_t n) { return copy(to, from, n); }
size_t copy_from_user(void *to, const void *from, size_t n) { return copy(to, from, n); }
int main(void) {
    struct { struct demo d; char canary[64]; } m;
    memset(&m, 0, sizeof m);
    struct demo *d = &m.d;
    static const char src[] = "abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ+-";
    char u[64] = {0};
    int64_t off = 0;
    CHECK("write 10 bytes", demo_write(d, src, 10, &off) == 10 && off == 10 && d->len == 10);
    CHECK("append is cut short at the end", demo_write(d, src + 10, 10, &off) == 6 && off == 16 && d->len == 16);
    CHECK("no room: -ENOSPC", demo_write(d, src, 1, &off) == -28 && off == 16);
    CHECK("no overrun", m.canary[0] == 0 && biggest <= BUF_SZ);
    off = 0;
    CHECK("short read", demo_read(d, u, 4, &off) == 4 && off == 4 && !memcmp(u, "abcd", 4));
    CHECK("read the rest", demo_read(d, u, 60, &off) == 12 && off == 16 && !memcmp(u, "efghijklmnop", 12));
    CHECK_EQ("then end of file", demo_read(d, u, 60, &off), 0);
    off = 4;
    CHECK("SIZE_MAX read is clamped", demo_read(d, u, SIZE_MAX, &off) == 12 && biggest <= BUF_SZ);
    off = 4;
    CHECK("SIZE_MAX write is clamped", demo_write(d, src, SIZE_MAX, &off) == 12 && biggest <= BUF_SZ && d->len == 16);
    off = 2;
    CHECK("overwriting keeps the length", demo_write(d, "ZZ", 2, &off) == 2 && d->len == 16 && d->buf[2] == 'Z');
    off = -1;
    CHECK("negative offset", demo_read(d, u, 1, &off) == -22 && demo_write(d, u, 1, &off) == -22 && d->len == 16);
    off = 100;
    CHECK("read far past the end is end of file", demo_read(d, u, 1, &off) == 0 && off == 100);
    d->len = 4; off = 6;
    CHECK("no holes", demo_write(d, src, 1, &off) == -22 && d->len == 4);
    fault = 1; off = 0;
    CHECK("faulting read: -EFAULT, offset kept", demo_read(d, u, 4, &off) == -14 && off == 0);
    off = 4;
    CHECK("faulting write: -EFAULT, length kept", demo_write(d, src, 4, &off) == -14 && off == 4 && d->len == 4);
    return 0;
}
`,
    solution: `#include <stddef.h>
#include <stdint.h>
#define EFAULT 14
#define EINVAL 22
#define ENOSPC 28
#define BUF_SZ 16
struct demo { char buf[BUF_SZ]; size_t len; };
size_t copy_to_user(void *to, const void *from, size_t n);
size_t copy_from_user(void *to, const void *from, size_t n);

long demo_read(struct demo *d, char *ubuf, size_t len, int64_t *off) {
    if (*off < 0)
        return -EINVAL;
    if (len == 0 || *off >= (int64_t)d->len)
        return 0;
    size_t left = d->len - (size_t)*off;
    if (len > left)                       /* compare with what is left; never add len to the offset */
        len = left;
    if (copy_to_user(ubuf, d->buf + *off, len))
        return -EFAULT;
    *off += (int64_t)len;
    return (long)len;
}

long demo_write(struct demo *d, const char *ubuf, size_t len, int64_t *off) {
    if (*off < 0 || *off > (int64_t)d->len)
        return -EINVAL;
    if (len == 0)
        return 0;
    if (*off >= BUF_SZ)
        return -ENOSPC;
    size_t room = BUF_SZ - (size_t)*off;
    if (len > room)
        len = room;
    if (copy_from_user(d->buf + *off, ubuf, len))
        return -EFAULT;
    *off += (int64_t)len;
    if ((size_t)*off > d->len)
        d->len = (size_t)*off;
    return (long)len;
}
`,
    hints: [
      "Compute what is left (d->len - *off, or BUF_SZ - *off) after checking the offset, then clamp len to it.",
      "Never write *off + len > size: with len = SIZE_MAX the sum wraps and the check passes.",
      "Update *off and d->len only after the copy succeeded.",
    ],
  },

  {
    slug: "linux-rcu-grace-period",
    lessonSlug: "rcu-in-depth",
    title: "Detect the end of an RCU grace period",
    difficulty: "stretch",
    promptMd: `Model grace-period detection for \`NCPU\` CPUs.

- \`rcu_read_lock(r, cpu)\` / \`rcu_read_unlock(r, cpu)\` nest.
- \`rcu_call(r, fn, arg)\` queues a callback and returns \`false\` if \`MAX_CB\` are waiting for the *next* grace period. If no
  grace period is running, one starts now and covers everything queued.
- \`rcu_quiescent(r, cpu)\` reports a quiescent state. It doesn't count while that CPU is inside a read-side section.
- When every CPU has reported since the grace period **started**, it ends: run its callbacks in order, then start a new
  one if callbacks are waiting.

A callback queued while a grace period is running must wait for the **next** one. A reader that began after the current
grace period started may already hold the pointer this callback will free. Callbacks may themselves call \`rcu_call()\`.`,
    starter: `#include <stdbool.h>

#define NCPU 4
#define MAX_CB 8
struct cb { void (*fn)(void *); void *arg; };
struct rcu {
    int nesting[NCPU];
    unsigned need;               /* CPUs that still owe a quiescent state; 0 = no grace period running */
    struct cb wait[MAX_CB];      /* covered by the running grace period */
    int nwait;
    struct cb next[MAX_CB];      /* queued for the next one */
    int nnext;
};

void rcu_read_lock(struct rcu *r, int cpu) { r->nesting[cpu]++; }
void rcu_read_unlock(struct rcu *r, int cpu) { r->nesting[cpu]--; }

bool rcu_call(struct rcu *r, void (*fn)(void *), void *arg) {
    (void)r; (void)fn; (void)arg;
    return true; /* TODO */
}

void rcu_quiescent(struct rcu *r, int cpu) {
    (void)r; (void)cpu; /* TODO */
}
`,
    tests:
      HARNESS +
      `#include <string.h>
#define NCPU 4
#define MAX_CB 8
struct cb { void (*fn)(void *); void *arg; };
struct rcu { int nesting[NCPU]; unsigned need; struct cb wait[MAX_CB]; int nwait; struct cb next[MAX_CB]; int nnext; };
void rcu_read_lock(struct rcu *r, int cpu);
void rcu_read_unlock(struct rcu *r, int cpu);
bool rcu_call(struct rcu *r, void (*fn)(void *), void *arg);
void rcu_quiescent(struct rcu *r, int cpu);
static struct rcu r;
static char log_[64];
static void hit(void *s) { if (strlen(log_) < 60) strcat(log_, s); }
static void again(void *s) { hit(s); rcu_call(&r, hit, "z"); }
static void all(void) { for (int c = 0; c < NCPU; c++) rcu_quiescent(&r, c); }
static void reset(void) { memset(&r, 0, sizeof r); log_[0] = 0; }
int main(void) {
    reset();
    rcu_call(&r, hit, "a");
    CHECK("not run at once", log_[0] == 0 && r.need != 0);
    for (int c = 0; c < NCPU - 1; c++) rcu_quiescent(&r, c);
    rcu_quiescent(&r, 0);
    CHECK("one CPU missing: still waiting", log_[0] == 0 && r.need != 0);
    rcu_quiescent(&r, NCPU - 1);
    CHECK("runs after the last CPU reports", !strcmp(log_, "a"));
    all();
    CHECK("runs once", !strcmp(log_, "a"));
    reset();
    rcu_read_lock(&r, 2); rcu_read_lock(&r, 2);
    rcu_call(&r, hit, "a");
    all();
    rcu_read_unlock(&r, 2); rcu_quiescent(&r, 2);
    CHECK("a nested reader still blocks it", log_[0] == 0 && r.need != 0);
    rcu_read_unlock(&r, 2); rcu_quiescent(&r, 2);
    CHECK("ends when that reader is done", !strcmp(log_, "a"));
    reset();
    rcu_call(&r, hit, "a");
    rcu_quiescent(&r, 0); rcu_quiescent(&r, 1);
    rcu_call(&r, hit, "b");
    rcu_quiescent(&r, 2); rcu_quiescent(&r, 3);
    CHECK("a late callback misses this grace period", !strcmp(log_, "a"));
    rcu_quiescent(&r, 2); rcu_quiescent(&r, 3); rcu_quiescent(&r, 0);
    CHECK("and needs every CPU again", !strcmp(log_, "a"));
    rcu_quiescent(&r, 1);
    CHECK("then it runs", !strcmp(log_, "ab"));
    reset();
    rcu_call(&r, hit, "a");
    rcu_call(&r, hit, "b"); rcu_call(&r, hit, "c");
    all(); all();
    CHECK("callbacks keep their order", !strcmp(log_, "abc"));
    reset();
    rcu_call(&r, again, "a");
    all();
    CHECK("a callback may queue another", !strcmp(log_, "a"));
    all();
    CHECK("which gets its own grace period", !strcmp(log_, "az"));
    reset();
    int ok = 0;
    for (int i = 0; i < 12; i++) ok += rcu_call(&r, hit, "x");
    CHECK_EQ("a full queue is refused (1 running, 8 waiting)", ok, 9);
    all(); all(); all();
    CHECK_EQ("every accepted callback ran", strlen(log_), 9);
    return 0;
}
`,
    solution: `#include <stdbool.h>

#define NCPU 4
#define MAX_CB 8
struct cb { void (*fn)(void *); void *arg; };
struct rcu {
    int nesting[NCPU];
    unsigned need;               /* CPUs that still owe a quiescent state; 0 = no grace period running */
    struct cb wait[MAX_CB];      /* covered by the running grace period */
    int nwait;
    struct cb next[MAX_CB];      /* queued for the next one */
    int nnext;
};

void rcu_read_lock(struct rcu *r, int cpu) { r->nesting[cpu]++; }
void rcu_read_unlock(struct rcu *r, int cpu) { r->nesting[cpu]--; }

static void start_gp(struct rcu *r) {
    for (int i = 0; i < r->nnext; i++)
        r->wait[i] = r->next[i];
    r->nwait = r->nnext;
    r->nnext = 0;
    r->need = (1u << NCPU) - 1u;
}

bool rcu_call(struct rcu *r, void (*fn)(void *), void *arg) {
    if (r->nnext == MAX_CB)
        return false;
    r->next[r->nnext++] = (struct cb){ fn, arg };
    if (!r->need)
        start_gp(r);
    return true;
}

void rcu_quiescent(struct rcu *r, int cpu) {
    if (!r->need || r->nesting[cpu] > 0)
        return;
    r->need &= ~(1u << cpu);
    if (r->need)
        return;

    /* Grace period over. Copy the list first: a callback may start the next one and reuse wait[]. */
    struct cb done[MAX_CB];
    int n = r->nwait;
    for (int i = 0; i < n; i++)
        done[i] = r->wait[i];
    r->nwait = 0;
    for (int i = 0; i < n; i++)
        done[i].fn(done[i].arg);
    if (!r->need && r->nnext)
        start_gp(r);
}
`,
    hints: [
      "Keep a bitmask of CPUs that still have to report. Starting a grace period sets every bit; it ends when the mask is 0.",
      "Two lists are enough: callbacks the running grace period covers, and callbacks for the next one.",
      "Copy the finished callbacks to a local array before running them, because a callback can call rcu_call().",
    ],
  },
  // ─── GPU ───────────────────────────────────────────────────────────────────
  {
    slug: "gpu-fence-timeline",
    lessonSlug: "gpu-sync-and-recovery",
    title: "A GPU fence timeline that survives resets",
    difficulty: "core",
    promptMd: `A ring emits jobs with increasing 32-bit sequence numbers. The GPU writes the number of the last finished job to
memory. Implement the driver side; at most \`RING_JOBS\` (8) jobs may be outstanding.

- \`bool fence_emit(t, &seq)\`: hand out the next number, or return \`false\` when 8 jobs are outstanding.
- \`int fence_process(t, hw_seq)\`: signal every job up to and including \`hw_seq\`, in order, with status 0. Return how many.
  An old or repeated \`hw_seq\` signals nothing. After a hang the value may be garbage, so one that was **never emitted**
  also signals nothing.
- \`bool fence_done(t, seq)\`: has this job been signalled?
- \`int fence_reset(t)\`: the engine was reset. Signal every outstanding job with \`-ECANCELED\`, so no waiter sleeps for
  ever. Return how many.

Sequence numbers wrap. Call \`signal_job(seq, status)\` (from the harness) once per job.`,
    starter: `#include <stdint.h>
#include <stdbool.h>
#define ECANCELED 125
#define RING_JOBS 8
struct timeline {
    uint32_t emitted;     /* last number handed out */
    uint32_t signalled;   /* last number signalled */
};
void signal_job(uint32_t seq, int status);

bool fence_emit(struct timeline *t, uint32_t *seq) {
    *seq = ++t->emitted;
    return true; /* TODO: limit the outstanding jobs */
}

int fence_process(struct timeline *t, uint32_t hw_seq) {
    int n = 0;
    while (t->signalled < hw_seq) {      /* TODO: wrap-around, garbage values */
        signal_job(++t->signalled, 0);
        if (++n == RING_JOBS)
            break;
    }
    return n;
}

bool fence_done(const struct timeline *t, uint32_t seq) {
    return seq <= t->signalled; /* TODO */
}

int fence_reset(struct timeline *t) {
    (void)t;
    return 0; /* TODO */
}
`,
    tests:
      HARNESS +
      `#define RING_JOBS 8
struct timeline { uint32_t emitted, signalled; };
bool fence_emit(struct timeline *t, uint32_t *seq);
int fence_process(struct timeline *t, uint32_t hw_seq);
bool fence_done(const struct timeline *t, uint32_t seq);
int fence_reset(struct timeline *t);
static uint32_t last, in_order;
static int ok, cancelled;
void signal_job(uint32_t seq, int status) {
    if (seq == last + 1) in_order++;
    last = seq;
    if (status == 0) ok++; else if (status == -125) cancelled++;
}
static struct timeline start(uint32_t at) { last = at; in_order = 0; ok = cancelled = 0; return (struct timeline){ at, at }; }
int main(void) {
    uint32_t s = 0;
    struct timeline t = start(0);
    int n = 0;
    while (n < 20 && fence_emit(&t, &s)) n++;
    CHECK_EQ("at most 8 outstanding", n, 8);
    CHECK_EQ("one interrupt completes several jobs", fence_process(&t, 3), 3);
    CHECK("done and not done", fence_done(&t, 3) && !fence_done(&t, 4));
    CHECK_EQ("a repeated interrupt signals nothing", fence_process(&t, 3), 0);
    CHECK_EQ("a stale value signals nothing", fence_process(&t, 1), 0);
    CHECK("room again after completion", fence_emit(&t, &s) && s == 9);
    t = start(0xFFFFFFFDu);
    for (int i = 0; i < 5; i++) fence_emit(&t, &s);
    CHECK_EQ("numbers wrap past zero", s, 2u);
    CHECK_EQ("before the wrap", fence_process(&t, 0xFFFFFFFFu), 2);
    CHECK("not done across the wrap", !fence_done(&t, 1) && fence_done(&t, 0xFFFFFFFEu));
    CHECK_EQ("across the wrap", fence_process(&t, 1), 2);
    CHECK("signalled once each, in order", in_order == 4 && ok == 4 && fence_done(&t, 0xFFFFFFFFu));
    t = start(100);
    for (int i = 0; i < 4; i++) fence_emit(&t, &s);
    CHECK_EQ("garbage from a hung GPU is ignored", fence_process(&t, 5000), 0);
    CHECK_EQ("the first job completes", fence_process(&t, 101), 1);
    CHECK_EQ("reset cancels the rest", fence_reset(&t), 3);
    CHECK("cancelled jobs count as done", cancelled == 3 && ok == 1 && fence_done(&t, 104));
    CHECK("a late completion after the reset is ignored", fence_process(&t, 103) == 0 && fence_reset(&t) == 0 && ok == 1);
    return 0;
}
`,
    solution: `#include <stdint.h>
#include <stdbool.h>
#define ECANCELED 125
#define RING_JOBS 8
struct timeline {
    uint32_t emitted;     /* last number handed out */
    uint32_t signalled;   /* last number signalled */
};
void signal_job(uint32_t seq, int status);

/* Distances from the last signalled job are small, so unsigned subtraction handles the wrap. */
static uint32_t outstanding(const struct timeline *t) { return t->emitted - t->signalled; }

static int signal_n(struct timeline *t, uint32_t n, int status) {
    for (uint32_t i = 0; i < n; i++)
        signal_job(++t->signalled, status);
    return (int)n;
}

bool fence_emit(struct timeline *t, uint32_t *seq) {
    if (outstanding(t) == RING_JOBS)
        return false;
    *seq = ++t->emitted;
    return true;
}

int fence_process(struct timeline *t, uint32_t hw_seq) {
    uint32_t n = hw_seq - t->signalled;
    if (n > outstanding(t))              /* stale values wrap to a huge n, so this rejects them too */
        return 0;
    return signal_n(t, n, 0);
}

bool fence_done(const struct timeline *t, uint32_t seq) {
    return (int32_t)(t->signalled - seq) >= 0;
}

int fence_reset(struct timeline *t) {
    return signal_n(t, outstanding(t), -ECANCELED);
}
`,
    hints: [
      "Work with distances: hw_seq - signalled as uint32_t is the number of newly finished jobs, even across the wrap.",
      "A valid distance can't exceed emitted - signalled. One comparison rejects both stale and garbage values.",
      "For fence_done use the signed difference: (int32_t)(signalled - seq) >= 0.",
    ],
  },
  // ─── Debugging ─────────────────────────────────────────────────────────────
  {
    slug: "fix-frame-parser",
    lessonSlug: "memory-corruption-debugging",
    title: "Find the bugs: a parser that corrupts memory",
    difficulty: "core",
    promptMd: `**Bug report:** *"The device works for days. Then a configuration value next to the parser changes by itself. It
started when we shared the serial line with another vendor's node. Sometimes a good frame after a bad one is lost."*

The starter is the shipped code. A frame is \`0x7E, len, payload[len], sum\`, where \`sum\` is the 8-bit sum of \`len\` and the
payload, and \`len\` is 0 to \`MAX_PAYLOAD\` (8). \`parser_feed()\` takes one byte and returns 1 for a complete valid
frame, -1 when it rejects a frame, and 0 otherwise.

Fix the code; there is more than one bug. A \`len\` above \`MAX_PAYLOAD\` is rejected on that byte, and the parser then waits
for the next \`0x7E\`. Keep the interface.`,
    starter: `#include <stdint.h>
#define MAX_PAYLOAD 8
enum { IDLE, LEN, DATA, SUM };
struct parser {
    uint8_t state, len, pos, sum;
    uint8_t buf[MAX_PAYLOAD];
};

int parser_feed(struct parser *p, uint8_t b) {
    switch (p->state) {
    case IDLE:
        if (b == 0x7E)
            p->state = LEN;
        return 0;
    case LEN:
        p->len = b;
        p->pos = 0;
        p->sum += b;
        p->state = DATA;
        return 0;
    case DATA:
        p->buf[p->pos++] = b;
        p->sum += b;
        if (p->pos == p->len)
            p->state = SUM;
        return 0;
    default:
        p->state = IDLE;
        if (p->sum != b)
            return -1;
        p->sum = 0;
        return 1;
    }
}
`,
    tests:
      HARNESS +
      `#include <string.h>
#define MAX_PAYLOAD 8
struct parser { uint8_t state, len, pos, sum; uint8_t buf[MAX_PAYLOAD]; };
int parser_feed(struct parser *p, uint8_t b);
static struct { struct parser p; uint8_t config[512]; } m;
static int good, bad;
static void feed(const uint8_t *b, int n) {
    for (int i = 0; i < n; i++) { int r = parser_feed(&m.p, b[i]); good += r == 1; bad += r == -1; }
}
#define FEED(...) do { const uint8_t f_[] = { __VA_ARGS__ }; good = bad = 0; feed(f_, (int)sizeof f_); } while (0)
static int config_ok(void) { for (unsigned i = 0; i < sizeof m.config; i++) if (m.config[i] != 0xC5) return 0; return 1; }
static void reset(void) { memset(&m, 0, sizeof m); memset(m.config, 0xC5, sizeof m.config); }
int main(void) {
    reset();
    FEED(0x7E, 3, 1, 2, 3, 9);
    CHECK("a valid frame", good == 1 && bad == 0 && m.p.len == 3 && !memcmp(m.p.buf, "\\1\\2\\3", 3));
    FEED(0x7E, 8, 1, 1, 1, 1, 1, 1, 1, 1, 16);
    CHECK("a full-size frame", good == 1 && config_ok());
    FEED(0x7E, 2, 5, 5, 0);
    CHECK("a wrong checksum is rejected", good == 0 && bad == 1);
    FEED(0x7E, 2, 5, 5, 12);
    CHECK("the frame after a bad one is accepted", good == 1 && bad == 0);
    reset();
    FEED(0x7E, 0, 0, 0x7E, 1, 7, 8);
    CHECK("an empty frame is valid, and so is the next one", good == 2 && bad == 0);
    reset();
    good = bad = 0;
    parser_feed(&m.p, 0x7E);
    CHECK("an oversized length is rejected at once", parser_feed(&m.p, 200) == -1);
    for (int i = 0; i < 200; i++) parser_feed(&m.p, 0x11);
    CHECK("the neighbouring configuration is intact", config_ok());
    FEED(0x7E, 1, 7, 8);
    CHECK("resynchronises on the next start byte", good == 1);
    reset();
    FEED(0x7E, 9, 1, 2, 3);
    CHECK("9 is already too long", bad == 1 && good == 0);
    FEED(0x7E, 2, 0x7E, 0x7E, 0xFE);
    CHECK("0x7E inside the payload is data", good == 1);
    return 0;
}
`,
    solution: `#include <stdint.h>
#define MAX_PAYLOAD 8
enum { IDLE, LEN, DATA, SUM };
struct parser {
    uint8_t state, len, pos, sum;
    uint8_t buf[MAX_PAYLOAD];
};

int parser_feed(struct parser *p, uint8_t b) {
    switch (p->state) {
    case IDLE:
        if (b == 0x7E)
            p->state = LEN;
        return 0;
    case LEN:
        if (b > MAX_PAYLOAD) {           /* 1: the length was trusted and overran buf */
            p->state = IDLE;
            return -1;
        }
        p->len = b;
        p->pos = 0;
        p->sum = b;                      /* 2: start fresh; the old sum survived a rejected frame */
        p->state = b ? DATA : SUM;       /* 3: an empty frame has no data byte */
        return 0;
    case DATA:
        p->buf[p->pos++] = b;
        p->sum += b;
        if (p->pos == p->len)
            p->state = SUM;
        return 0;
    default:
        p->state = IDLE;
        return p->sum == b ? 1 : -1;
    }
}
`,
    hints: [
      "Which value from the line controls how much is written to buf? Nothing checks it.",
      "Follow p->sum through a frame that fails its checksum. What does the next frame start with?",
      "Trace len = 0 by hand: how many bytes does the DATA state store before pos equals len?",
    ],
  },
  {
    slug: "fix-isr-races",
    lessonSlug: "concurrency-bug-debugging",
    title: "Find the races: event flags and a 64-bit timestamp",
    difficulty: "stretch",
    promptMd: `**Bug report:** *"About once a week an RX event is missed, and once a log entry was dated 71 minutes in the past."*

The starter is the shipped code. An interrupt can hit after **any** access to shared memory, so the harness provides the
accesses and tries an interrupt after each of them:

- \`uint32_t load(const uint32_t *p)\` and \`void store(uint32_t *p, uint32_t v)\`
- \`uint32_t irq_save(void)\` and \`void irq_restore(uint32_t old)\`: an interrupt that arrives while masked runs at the restore
- \`uint32_t read_hw(void)\`: the free-running 32-bit microsecond counter

Shared data: \`event_flags\` (the ISR ORs bits into it) and \`overflows\` (the ISR adds 1 when the counter wraps).

1. \`take_events()\` returns the pending flags and clears them. No event may be lost or returned twice.
2. \`now_us()\` returns \`overflows * 2^32 + counter\`. It must **not** mask interrupts: the overflow interrupt couldn't run,
   and the result would still be wrong.

Use \`load\` and \`store\` for every access to the shared data.`,
    starter: `#include <stdint.h>
extern uint32_t event_flags, overflows;
uint32_t load(const uint32_t *p);
void store(uint32_t *p, uint32_t v);
uint32_t irq_save(void);
void irq_restore(uint32_t old);
uint32_t read_hw(void);

uint32_t take_events(void) {
    uint32_t f = load(&event_flags);
    store(&event_flags, 0);
    return f;
}

uint64_t now_us(void) {
    uint32_t hi = load(&overflows);
    uint32_t lo = read_hw();
    return ((uint64_t)hi << 32) | lo;
}
`,
    tests:
      HARNESS +
      `uint32_t event_flags, overflows;
uint32_t take_events(void);
uint64_t now_us(void);
static int masked, pend, fire_at, step_, mask_calls, accesses;
static uint64_t hw_time;
static uint32_t raised;
static void isr(void) { event_flags |= 4u; raised++; }
static void tick(void) {
    accesses++;
    uint64_t before = hw_time;
    hw_time += 7;
    if (!masked && (hw_time >> 32) != (before >> 32)) overflows++;
    if (step_++ == fire_at) { if (masked) pend = 1; else isr(); }
}
uint32_t load(const uint32_t *p) { uint32_t v = *p; tick(); return v; }
void store(uint32_t *p, uint32_t v) { *p = v; tick(); }
uint32_t irq_save(void) { uint32_t old = (uint32_t)masked; masked = 1; mask_calls++; return old; }
void irq_restore(uint32_t old) { masked = (int)old; if (!masked && pend) { pend = 0; isr(); } }
uint32_t read_hw(void) { uint32_t v = (uint32_t)hw_time; tick(); return v; }
int main(void) {
    int lost = 0, twice = 0, wrong = 0;
    for (int at = 0; at < 8; at++) {
        event_flags = 1u; masked = pend = step_ = 0; raised = 0; fire_at = at;
        uint32_t a = take_events();
        fire_at = -1;
        uint32_t b = take_events();
        uint32_t want = raised ? 4u : 0u;
        if (((a | b) & 4u) != want) lost++;
        if (a & b) twice++;
        if (!(a & 1u) || ((a | b) & ~5u)) wrong++;
    }
    CHECK_EQ("no event is lost", lost, 0);
    CHECK("no event is returned twice", twice == 0 && lost == 0);
    CHECK("flags already pending are returned", wrong == 0 && lost == 0);
    CHECK_EQ("interrupts are enabled afterwards", masked, 0);
    masked = 1; fire_at = -1; event_flags = 2u;
    uint32_t f = take_events();
    CHECK("a caller that had masked interrupts keeps them masked", f == 2u && masked == 1 && mask_calls > 0);
    masked = 0; pend = 0;
    int back = 0, ahead = 0, longest = 0;
    mask_calls = 0;
    for (uint32_t k = 1; k <= 60; k++) {
        overflows = 3; hw_time = (4ull << 32) - k; fire_at = -1; accesses = 0;
        uint64_t from = hw_time;
        uint64_t t = now_us();
        if (t < from) back++;
        if (t > hw_time) ahead++;
        if (accesses > longest) longest = accesses;
    }
    CHECK_EQ("time never jumps back at the wrap", back, 0);
    CHECK("nor ahead", ahead == 0 && back == 0);
    CHECK("now_us does not mask interrupts", mask_calls == 0 && back == 0);
    CHECK("and retries at most once here", longest <= 6 && back == 0);
    return 0;
}
`,
    solution: `#include <stdint.h>
extern uint32_t event_flags, overflows;
uint32_t load(const uint32_t *p);
void store(uint32_t *p, uint32_t v);
uint32_t irq_save(void);
void irq_restore(uint32_t old);
uint32_t read_hw(void);

/* The load and the clear must be one step for the ISR. Restore, don't enable: the caller may have masked already.
 * On a real target, atomic_exchange(&event_flags, 0) does the same without masking. */
uint32_t take_events(void) {
    uint32_t old = irq_save();
    uint32_t f = load(&event_flags);
    store(&event_flags, 0);
    irq_restore(old);
    return f;
}

/* If the overflow count changed around the counter read, the two halves may not belong together: read again. */
uint64_t now_us(void) {
    uint32_t hi = load(&overflows);
    for (;;) {
        uint32_t lo = read_hw();
        uint32_t again = load(&overflows);
        if (again == hi)
            return ((uint64_t)hi << 32) | lo;
        hi = again;
    }
}
`,
    hints: [
      "Put the interrupt between the load and the store in take_events(). What happens to the bit it set?",
      "Save and restore the interrupt state instead of disabling and enabling it.",
      "Read high, low, then high again. If the two high values differ, a wrap happened in between: retry.",
    ],
  },
  {
    slug: "itm-trace-decode",
    lessonSlug: "hw-sw-co-debugging",
    title: "Decode an ITM trace capture",
    difficulty: "stretch",
    promptMd: `You have raw bytes captured from the SWO pin (TPIU formatter off). Decode the packets.

Every packet starts with a header byte:

| Header | Packet |
|---|---|
| bits [1:0] = 1, 2 or 3 | **Source packet** with 1, 2 or 4 payload bytes, little-endian. Bit 2: 0 = ITM (software), 1 = DWT (hardware). Bits [7:3]: stimulus port or DWT id |
| \`0x70\` | **Overflow**: the FIFO was full and data was lost |
| \`0x00\` | Part of a **synchronisation** packet: at least five \`0x00\` bytes, then \`0x80\` |
| other values with bits [1:0] = 0 | Timestamp or extension: skip it. If bit 7 of the header is set, more bytes follow; the last one has bit 7 clear |

\`itm_decode(buf, n, out, max)\` writes one event per source or overflow packet and returns how many it wrote, at most
\`max\`. Overflow events have \`id = 0\`, \`size = 0\` and \`value = 0\`. A packet cut off by the end of the capture is
dropped.`,
    starter: `#include <stdint.h>
#include <stddef.h>
enum itm_kind { ITM_SW, ITM_HW, ITM_OVERFLOW };
struct itm_event { enum itm_kind kind; uint8_t id, size; uint32_t value; };

size_t itm_decode(const uint8_t *buf, size_t n, struct itm_event *out, size_t max) {
    (void)buf; (void)n; (void)out; (void)max;
    return 0; /* TODO */
}
`,
    tests:
      HARNESS +
      `enum itm_kind { ITM_SW, ITM_HW, ITM_OVERFLOW };
struct itm_event { enum itm_kind kind; uint8_t id, size; uint32_t value; };
size_t itm_decode(const uint8_t *buf, size_t n, struct itm_event *out, size_t max);
static struct itm_event e[16];
#define DECODE(max, ...) (memset(e, 0xEE, sizeof e), itm_decode((const uint8_t[]){ __VA_ARGS__ }, sizeof((const uint8_t[]){ __VA_ARGS__ }), e, max))
#include <string.h>
static int is(int i, enum itm_kind k, int id, int size, uint32_t v) {
    return e[i].kind == k && e[i].id == id && e[i].size == size && e[i].value == v;
}
int main(void) {
    size_t n = DECODE(16, 0x01, 'H', 0x01, 'i');
    CHECK("text on port 0", n == 2 && is(0, ITM_SW, 0, 1, 'H') && is(1, ITM_SW, 0, 1, 'i'));
    n = DECODE(16, 0x0B, 0x78, 0x56, 0x34, 0x12);
    CHECK("32-bit event on port 1", n == 1 && is(0, ITM_SW, 1, 4, 0x12345678u));
    n = DECODE(16, 0xFA, 0x34, 0x12);
    CHECK("16-bit event on port 31", n == 1 && is(0, ITM_SW, 31, 2, 0x1234u));
    n = DECODE(16, 0x17, 0x00, 0x10, 0x00, 0x08);
    CHECK("DWT PC sample (id 2)", n == 1 && is(0, ITM_HW, 2, 4, 0x08001000u));
    n = DECODE(16, 0x01, 'a', 0x70, 0x01, 'b');
    CHECK("overflow between two characters", n == 3 && is(1, ITM_OVERFLOW, 0, 0, 0) && is(2, ITM_SW, 0, 1, 'b'));
    n = DECODE(16, 0x01, 'a', 0xC0, 0x83, 0x81, 0x02, 0x01, 'b');
    CHECK("a long timestamp is skipped", n == 2 && is(1, ITM_SW, 0, 1, 'b'));
    n = DECODE(16, 0x20, 0x01, 'b');
    CHECK("a one-byte timestamp is skipped", n == 1 && is(0, ITM_SW, 0, 1, 'b'));
    n = DECODE(16, 0, 0, 0, 0, 0, 0x80, 0x01, 'c');
    CHECK("sync, then data", n == 1 && is(0, ITM_SW, 0, 1, 'c'));
    n = DECODE(16, 0x0B, 0, 0, 0, 0, 0x01, 'd');
    CHECK("zeros inside a payload are not sync", n == 2 && is(0, ITM_SW, 1, 4, 0) && is(1, ITM_SW, 0, 1, 'd'));
    n = DECODE(16, 0x01, 'a', 0x0B, 1, 2, 3);
    CHECK("a truncated packet is dropped", n == 1 && is(0, ITM_SW, 0, 1, 'a'));
    n = DECODE(16, 0x01, 'a', 0xC0, 0x83);
    CHECK("a truncated timestamp is harmless", n == 1);
    n = DECODE(2, 0x01, 'a', 0x01, 'b', 0x01, 'c');
    CHECK("stops at max", n == 2 && e[2].size == 0xEE);
    n = DECODE(16, 0x01, 0xFF);
    CHECK("payload bytes are unsigned", n == 1 && is(0, ITM_SW, 0, 1, 0xFFu));
    return 0;
}
`,
    solution: `#include <stdint.h>
#include <stddef.h>
enum itm_kind { ITM_SW, ITM_HW, ITM_OVERFLOW };
struct itm_event { enum itm_kind kind; uint8_t id, size; uint32_t value; };

size_t itm_decode(const uint8_t *buf, size_t n, struct itm_event *out, size_t max) {
    size_t i = 0, count = 0;
    unsigned zeros = 0;
    while (i < n && count < max) {
        uint8_t h = buf[i++];
        if (h == 0x00) {
            zeros++;
            continue;
        }
        if (h == 0x80 && zeros >= 5) {               /* end of a sync packet */
            zeros = 0;
            continue;
        }
        zeros = 0;
        if (h & 3u) {
            size_t size = (h & 3u) == 3u ? 4 : (h & 3u);
            if (n - i < size)
                break;                               /* cut off by the end of the capture */
            uint32_t v = 0;
            for (size_t k = 0; k < size; k++)
                v |= (uint32_t)buf[i + k] << (8 * k);
            i += size;
            out[count++] = (struct itm_event){ (h & 4u) ? ITM_HW : ITM_SW, (uint8_t)(h >> 3), (uint8_t)size, v };
        } else if (h == 0x70) {
            out[count++] = (struct itm_event){ ITM_OVERFLOW, 0, 0, 0 };
        } else if (h & 0x80u) {
            while (i < n && (buf[i++] & 0x80u)) {}   /* continuation bytes; the last has bit 7 clear */
        }
    }
    return count;
}
`,
    hints: [
      "Read one header at a time and let it decide how many bytes to consume. Never search for byte values inside payloads.",
      "The size code 3 means 4 bytes. Check that the whole payload is there before you read it.",
      "Count consecutive 0x00 headers. Only after five of them is 0x80 the end of a sync packet instead of a header.",
    ],
  },
  // ─── Real-time ─────────────────────────────────────────────────────────────
  {
    slug: "cyclic-schedule-check",
    lessonSlug: "deterministic-scheduling-wcet",
    title: "Verify a cyclic-executive schedule table",
    difficulty: "core",
    promptMd: `A static schedule is only as good as the check that approved it. Write that check.

\`table[k]\` is a bitmask of the tasks that run in minor frame \`k\` (bit \`i\` = task \`i\`). All frames are \`frame\` long, and the
major frame is \`nframes * frame\`. Deadlines equal periods, and all tasks are released at time 0. Return the first problem
in this order:

1. \`ERR_PERIOD\`: some period doesn't divide the major frame.
2. \`ERR_OVERLOAD\`: the WCETs in one frame add up to more than \`frame\`.
3. \`ERR_JOB\`: some job doesn't run **exactly once** in a frame that lies completely between its release and its deadline,
   or a task runs in a frame outside such a window.
4. \`SCHED_OK\`.

Example: with \`frame = 10\`, a task with period 20 must appear in exactly one of frames 0 and 1, one of 2 and 3, and so on.`,
    starter: `#include <stdint.h>
enum sched { SCHED_OK, ERR_PERIOD, ERR_OVERLOAD, ERR_JOB };
struct task { uint32_t period, wcet; };

enum sched check_schedule(const struct task *t, int ntasks, uint32_t frame, const uint32_t *table, int nframes) {
    (void)t; (void)ntasks; (void)frame; (void)table; (void)nframes;
    return SCHED_OK; /* TODO */
}
`,
    tests:
      HARNESS +
      `enum sched { SCHED_OK, ERR_PERIOD, ERR_OVERLOAD, ERR_JOB };
struct task { uint32_t period, wcet; };
enum sched check_schedule(const struct task *t, int ntasks, uint32_t frame, const uint32_t *table, int nframes);
enum { A = 1, B = 2, C = 4, D = 8 };
int main(void) {
    static const struct task t[] = { {10, 1}, {20, 2}, {40, 3}, {40, 5} };
    static const uint32_t lesson[] = { A | B, A | C, A | B, A | D };
    CHECK_EQ("the lesson's table is valid", check_schedule(t, 4, 10, lesson, 4), SCHED_OK);
    static const uint32_t late[] = { A | B, A | B, A | C, A | D };
    CHECK_EQ("B twice in one period, missing in the next", check_schedule(t, 4, 10, late, 4), ERR_JOB);
    static const uint32_t missing[] = { A | B, A | C, A | B, A };
    CHECK_EQ("D never runs", check_schedule(t, 4, 10, missing, 4), ERR_JOB);
    static const uint32_t gap[] = { A | B, C, A | B, A | D };
    CHECK_EQ("A misses one job", check_schedule(t, 4, 10, gap, 4), ERR_JOB);
    static const struct task heavy[] = { {10, 4}, {20, 4}, {40, 3} };
    static const uint32_t over[] = { A | B | C, A, A | B, A };
    CHECK_EQ("11 ms of work in a 10 ms frame", check_schedule(heavy, 3, 10, over, 4), ERR_OVERLOAD);
    static const uint32_t full[] = { A | B, A | C, A | B, A };
    static const struct task exact[] = { {10, 4}, {20, 6}, {40, 6} };
    CHECK_EQ("exactly full is allowed", check_schedule(exact, 3, 10, full, 4), SCHED_OK);
    CHECK_EQ("the period must divide the major frame", check_schedule(t, 4, 10, lesson, 3), ERR_PERIOD);
    /* Period 15, frame 10, major 30: frame 1 (10-20) crosses the release at 15. */
    static const struct task odd[] = { {15, 2} };
    static const uint32_t straddle[] = { 0, A, A };
    CHECK_EQ("a frame that crosses a release doesn't count", check_schedule(odd, 1, 10, straddle, 3), ERR_JOB);
    static const uint32_t inside[] = { A, 0, A };
    CHECK_EQ("frames inside the windows do", check_schedule(odd, 1, 10, inside, 3), SCHED_OK);
    static const uint32_t extra[] = { A, A, A };
    CHECK_EQ("an extra run outside any window is an error", check_schedule(odd, 1, 10, extra, 3), ERR_JOB);
    return 0;
}
`,
    solution: `#include <stdint.h>
enum sched { SCHED_OK, ERR_PERIOD, ERR_OVERLOAD, ERR_JOB };
struct task { uint32_t period, wcet; };

enum sched check_schedule(const struct task *t, int ntasks, uint32_t frame, const uint32_t *table, int nframes) {
    uint32_t major = frame * (uint32_t)nframes;
    for (int i = 0; i < ntasks; i++)
        if (major % t[i].period)
            return ERR_PERIOD;

    for (int k = 0; k < nframes; k++) {
        uint32_t load = 0;
        for (int i = 0; i < ntasks; i++)
            if (table[k] & (1u << i))
                load += t[i].wcet;
        if (load > frame)
            return ERR_OVERLOAD;
    }

    for (int i = 0; i < ntasks; i++) {
        uint32_t next_job = 0;               /* jobs must appear in order, one per window */
        for (int k = 0; k < nframes; k++) {
            if (!(table[k] & (1u << i)))
                continue;
            uint32_t start = (uint32_t)k * frame;
            uint32_t job = start / t[i].period;
            if (start + frame > (job + 1) * t[i].period || job != next_job)
                return ERR_JOB;              /* crosses a deadline, repeats a job or skips one */
            next_job++;
        }
        if (next_job != major / t[i].period)
            return ERR_JOB;
    }
    return SCHED_OK;
}
`,
    hints: [
      "A frame starting at s belongs to job s / period. It lies inside the window only if s + frame <= (job + 1) * period.",
      "Walk the frames of one task in order: the job numbers must be 0, 1, 2 and so on, without repeats or gaps.",
      "At the end, the number of jobs seen must be major / period; that catches a missing last job.",
    ],
  },
  // ─── Engineering maths ─────────────────────────────────────────────────────
  {
    slug: "latency-histogram",
    lessonSlug: "performance-math",
    title: "Latency percentiles in constant memory",
    difficulty: "core",
    promptMd: `Averages hide tail latency, and firmware can't store every sample. A histogram with power-of-two buckets needs 33
counters and O(1) work per sample.

- \`hist_add(h, us)\`: bucket 0 holds the value 0, and bucket \`b\` (1 to 32) holds \`2^(b-1)\` to \`2^b - 1\`.
- \`hist_percentile(h, p)\` (\`p\` from 1 to 100): the **upper bound** of the bucket that contains the sample of rank
  \`ceil(p * n / 100)\`, counting from the smallest. That is a safe, pessimistic answer. With no samples return 0.

Bucket 32's upper bound is \`0xFFFFFFFF\`. Counters are 32-bit, so \`p * n\` doesn't fit in 32 bits for large \`n\`.`,
    starter: `#include <stdint.h>
struct hist { uint32_t count[33]; uint32_t n; };

void hist_add(struct hist *h, uint32_t us) {
    (void)us;
    h->n++; /* TODO */
}

uint32_t hist_percentile(const struct hist *h, unsigned p) {
    (void)h; (void)p;
    return 0; /* TODO */
}
`,
    tests:
      HARNESS +
      `struct hist { uint32_t count[33]; uint32_t n; };
void hist_add(struct hist *h, uint32_t us);
uint32_t hist_percentile(const struct hist *h, unsigned p);
static struct hist h;
int main(void) {
    hist_add(&h, 0); hist_add(&h, 1); hist_add(&h, 2); hist_add(&h, 3); hist_add(&h, 4); hist_add(&h, 0xFFFFFFFFu);
    CHECK("0 and 1 have their own buckets", h.count[0] == 1 && h.count[1] == 1);
    CHECK("2 and 3 share a bucket, 4 starts the next", h.count[2] == 2 && h.count[3] == 1);
    CHECK("the largest value is in bucket 32", h.count[32] == 1 && h.n == 6);
    CHECK_EQ("maximum", hist_percentile(&h, 100), 0xFFFFFFFFu);
    CHECK_EQ("median of 6 is rank 3", hist_percentile(&h, 50), 3u);
    h = (struct hist){0};
    CHECK_EQ("no samples", hist_percentile(&h, 99), 0u);
    for (int i = 0; i < 990; i++) hist_add(&h, 100);
    for (int i = 0; i < 10; i++) hist_add(&h, 5000);
    CHECK_EQ("p50 of the fast path", hist_percentile(&h, 50), 127u);
    CHECK_EQ("p99 is exactly rank 990: still fast", hist_percentile(&h, 99), 127u);
    CHECK_EQ("p100 shows the tail", hist_percentile(&h, 100), 8191u);
    hist_add(&h, 5000);
    CHECK_EQ("one more slow sample moves p99", hist_percentile(&h, 99), 8191u);
    h = (struct hist){0};
    hist_add(&h, 9);
    CHECK_EQ("the rank rounds up: p1 of one sample", hist_percentile(&h, 1), 15u);
    h = (struct hist){0};
    h.count[1] = 3000000000u; h.count[10] = 1000000000u; h.n = 4000000000u;
    CHECK_EQ("no overflow with 4 billion samples", hist_percentile(&h, 75), 1u);
    CHECK_EQ("nor just above it", hist_percentile(&h, 76), 1023u);
    return 0;
}
`,
    solution: `#include <stdint.h>
struct hist { uint32_t count[33]; uint32_t n; };

void hist_add(struct hist *h, uint32_t us) {
    unsigned b = us ? 32u - (unsigned)__builtin_clz(us) : 0u;   /* clz(0) is undefined */
    h->count[b]++;
    h->n++;
}

uint32_t hist_percentile(const struct hist *h, unsigned p) {
    if (h->n == 0)
        return 0;
    uint64_t rank = ((uint64_t)p * h->n + 99u) / 100u;          /* ceil */
    uint64_t seen = 0;
    for (unsigned b = 0; b <= 32; b++) {
        seen += h->count[b];
        if (seen >= rank)
            return (uint32_t)((1ull << b) - 1u);
    }
    return 0xFFFFFFFFu;
}
`,
    hints: [
      "The bucket is the number of bits needed for the value: 32 - clz(us), with 0 as a special case.",
      "ceil(a / 100) for integers is (a + 99) / 100. Do it in 64 bits.",
      "Add up the counters from bucket 0 until you reach the rank. The upper bound of bucket b is 2^b - 1.",
    ],
  },
  // ─── Avionics ──────────────────────────────────────────────────────────────
  {
    slug: "arinc653-partition-window",
    lessonSlug: "arinc-653-partitioning",
    title: "ARINC 653 partition windows",
    difficulty: "core",
    promptMd: `An ARINC 653 module repeats a fixed major frame. Each window gives one partition the processor.

- \`bool windows_valid(w, n, major)\`: windows are sorted by offset, have a non-zero duration, don't overlap, and end within
  the major frame. A window may touch the next one.
- \`int active_partition(w, n, major, t)\`: the partition that owns the processor at absolute time \`t\` (µs since start), or -1
  in an idle gap. A window includes its start and excludes its end.
- \`uint64_t next_start(w, n, major, t, part)\`: the earliest absolute time **≥ t** at which a window of \`part\` starts, or
  \`UINT64_MAX\` if it has none.

Offsets come from a configuration table, so \`offset + duration\` can overflow 32 bits. \`t\` keeps counting for the whole
flight, so it is 64-bit.`,
    starter: `#include <stdint.h>
#include <stdbool.h>
struct window { uint32_t offset, duration; int partition; };

bool windows_valid(const struct window *w, int n, uint32_t major) {
    (void)w; (void)n; (void)major;
    return true; /* TODO */
}

int active_partition(const struct window *w, int n, uint32_t major, uint64_t t) {
    (void)w; (void)n; (void)major; (void)t;
    return -1; /* TODO */
}

uint64_t next_start(const struct window *w, int n, uint32_t major, uint64_t t, int part) {
    (void)w; (void)n; (void)major; (void)t; (void)part;
    return UINT64_MAX; /* TODO */
}
`,
    tests:
      HARNESS +
      `struct window { uint32_t offset, duration; int partition; };
bool windows_valid(const struct window *w, int n, uint32_t major);
int active_partition(const struct window *w, int n, uint32_t major, uint64_t t);
uint64_t next_start(const struct window *w, int n, uint32_t major, uint64_t t, int part);
int main(void) {
    /* 100 ms major frame: P1 0-20, P2 20-50, idle 50-60, P1 60-80, P3 80-100 (us) */
    static const struct window w[] = { {0, 20000, 1}, {20000, 30000, 2}, {60000, 20000, 1}, {80000, 20000, 3} };
    static const struct window overlap[] = { {0, 20001, 1}, {20000, 100, 2} };
    static const struct window beyond[] = { {90000, 10001, 1} };
    static const struct window wraps[] = { {90000, 0xFFFFFFFFu, 1} };
    static const struct window empty[] = { {0, 0, 1} };
    static const struct window unsorted[] = { {50, 10, 1}, {0, 10, 2} };
    CHECK("a valid table, with touching windows", windows_valid(w, 4, 100000) && !windows_valid(overlap, 2, 100000));
    CHECK("a window past the major frame is invalid", !windows_valid(beyond, 1, 100000));
    CHECK("an overflowing window is invalid", !windows_valid(wraps, 1, 100000));
    CHECK("empty and unsorted windows are invalid", !windows_valid(empty, 1, 100000) && !windows_valid(unsorted, 2, 100000));
    CHECK_EQ("start is included", (unsigned)active_partition(w, 4, 100000, 20000), 2u);
    CHECK_EQ("just before it", (unsigned)active_partition(w, 4, 100000, 19999), 1u);
    CHECK("idle gap", active_partition(w, 4, 100000, 50000) == -1 && active_partition(w, 4, 100000, 60000) == 1);
    uint64_t day = 10ull * 3600 * 1000000;
    CHECK_EQ("ten hours into the flight", (unsigned)active_partition(w, 4, 100000, day + 85000), 3u);
    CHECK_EQ("the next window in this frame", next_start(w, 4, 100000, 1, 1), 60000);
    CHECK_EQ("a window starting exactly now counts", next_start(w, 4, 100000, 60000, 1), 60000);
    CHECK_EQ("rolls over into the next frame", next_start(w, 4, 100000, 60001, 1), 100000);
    CHECK_EQ("rolls over for a later window too", next_start(w, 4, 100000, day + 20001, 2), day + 120000);
    CHECK("an unknown partition never starts", next_start(w, 4, 100000, 0, 9) == UINT64_MAX && next_start(w, 4, 100000, 0, 3) == 80000);
    return 0;
}
`,
    solution: `#include <stdint.h>
#include <stdbool.h>
struct window { uint32_t offset, duration; int partition; };

bool windows_valid(const struct window *w, int n, uint32_t major) {
    uint64_t end = 0;                                    /* end of the previous window */
    for (int i = 0; i < n; i++) {
        if (w[i].duration == 0 || w[i].offset < end)
            return false;
        end = (uint64_t)w[i].offset + w[i].duration;     /* 64-bit: the sum may not fit in 32 */
        if (end > major)
            return false;
    }
    return true;
}

int active_partition(const struct window *w, int n, uint32_t major, uint64_t t) {
    uint32_t in_frame = (uint32_t)(t % major);
    for (int i = 0; i < n; i++)
        if (in_frame >= w[i].offset && in_frame - w[i].offset < w[i].duration)
            return w[i].partition;
    return -1;
}

uint64_t next_start(const struct window *w, int n, uint32_t major, uint64_t t, int part) {
    uint64_t frame = t - t % major;
    uint64_t best = UINT64_MAX;
    for (int i = 0; i < n; i++) {
        if (w[i].partition != part)
            continue;
        uint64_t start = frame + w[i].offset;
        if (start < t)
            start += major;                              /* already gone in this frame */
        if (start < best)
            best = start;
    }
    return best;
}
`,
    hints: [
      "Reduce t to its position in the major frame with t % major, in 64 bits, before you narrow it.",
      "in_frame - offset < duration avoids adding offset and duration.",
      "For next_start, compute each window's start in the current frame; if that is before t, add one major frame. Take the minimum.",
    ],
  },
];
