// Starter code and hidden tests for the interview drills that run in the code runner (PW-30, ADR-047).
// The tests are a separate C file. Where the learner chooses the data layout, they treat it as opaque.
import { HARNESS } from "@/lib/db/seed/exercise-harness";
import type { DrillCode } from "./drills";

export const registerFieldCode: DrillCode = {
  starter: `#include <stdint.h>

/* MODE is bits 7:4, EN is bit 31. */

uint32_t mode_get(volatile const uint32_t *ctrl) {
    return 0;
}

void mode_set(volatile uint32_t *ctrl, uint32_t mode) {
}

void enable(volatile uint32_t *ctrl) {
}
`,
  tests:
    HARNESS +
    `uint32_t mode_get(volatile const uint32_t *ctrl);
void mode_set(volatile uint32_t *ctrl, uint32_t mode);
void enable(volatile uint32_t *ctrl);
int main(void) {
    volatile uint32_t r = 0xFFFFFF5Fu;
    CHECK_EQ("reads MODE only", mode_get(&r), 5);
    mode_set(&r, 0xA);
    CHECK_EQ("sets MODE and keeps the other bits", r, 0xFFFFFFAFu);
    mode_set(&r, 0);
    CHECK_EQ("old MODE bits are cleared first", r, 0xFFFFFF0Fu);
    r = 0;
    mode_set(&r, 0x1F);
    CHECK_EQ("a value that is too large stays inside the field", r, 0xF0);
    r = 0x12345678u;
    enable(&r);
    CHECK_EQ("EN is set, nothing else changes", r, 0x92345678u);
    enable(&r);
    CHECK_EQ("enabling twice is harmless", r, 0x92345678u);
    return 0;
}
`,
};

export const ringBufferCode: DrillCode = {
  starter: `#include <stdbool.h>
#include <stdint.h>

#define RB_N 256u

typedef struct {
    uint8_t buf[RB_N];
    /* TODO: your indices */
} rb_t;

bool rb_put(rb_t *r, uint8_t b) {
    return false;
}

bool rb_get(rb_t *r, uint8_t *out) {
    return false;
}
`,
  tests:
    HARNESS +
    `#include <string.h>
typedef struct rb rb_t;
bool rb_put(rb_t *r, uint8_t b);
bool rb_get(rb_t *r, uint8_t *out);
static _Alignas(64) unsigned char mem[1024]; /* any layout works, as long as all zeros means empty */
int main(void) {
    rb_t *r = (rb_t *)mem;
    uint8_t v = 0xEE;
    CHECK("get on an empty buffer fails", !rb_get(r, &v));
    CHECK("a failed get leaves *out alone", v == 0xEE);
    bool ok = rb_put(r, 0x5A);
    CHECK("one byte in, the same byte out", ok && rb_get(r, &v) && v == 0x5A);
    CHECK("empty again", !rb_get(r, &v));
    unsigned n = 0;
    while (n < 2000 && rb_put(r, (uint8_t)(n * 7))) n++;
    CHECK("holds 256 bytes (255 with one slot kept empty)", n == 256 || n == 255);
    ok = n > 0 && n < 2000;
    for (unsigned i = 0; i < n; i++) ok = ok && rb_get(r, &v) && v == (uint8_t)(i * 7);
    CHECK("a refused put did not overwrite anything", ok && !rb_get(r, &v));
    uint32_t in = 0, out = 0;
    ok = true;
    for (unsigned k = 0; k < 20000 && ok; k++) {
        for (unsigned j = 0; j < 1 + k % 97; j++) if (rb_put(r, (uint8_t)(in * 13 + 5))) in++;
        for (unsigned j = 0; j < 1 + (k * 31) % 89; j++) if (rb_get(r, &v)) { ok = ok && v == (uint8_t)(out * 13 + 5); out++; }
    }
    while (rb_get(r, &v) && out <= in) { ok = ok && v == (uint8_t)(out * 13 + 5); out++; }
    CHECK("order is kept over many wraps", ok && in == out && in > 100000);
    return 0;
}
`,
};

export const fixedPointPiCode: DrillCode = {
  starter: `#include <stdint.h>

typedef struct {
    int16_t kp, ki;            /* Q15 gains */
    int32_t integ;             /* integrator, Q15 */
    int16_t out_min, out_max;  /* output limits, Q15 */
} pi_q15;

int16_t pi_step(pi_q15 *c, int16_t setpoint, int16_t meas) {
    return 0;
}
`,
  tests:
    HARNESS +
    `typedef struct { int16_t kp, ki; int32_t integ; int16_t out_min, out_max; } pi_q15;
int16_t pi_step(pi_q15 *c, int16_t setpoint, int16_t meas);
static bool near(int a, int b, int tol) { int d = a - b; return d <= tol && d >= -tol; }
int main(void) {
    pi_q15 c = { .kp = 16384, .out_min = -32768, .out_max = 32767 };
    CHECK("P only: 0.5 x 0.25 = 0.125", near(pi_step(&c, 8192, 0), 4096, 1));
    CHECK("P only: a negative error", near(pi_step(&c, 0, 8192), -4096, 1));
    c.kp = 32767;
    CHECK("full-scale error saturates high", pi_step(&c, 32767, -32768) == 32767);
    CHECK("full-scale error saturates low", pi_step(&c, -32768, 32767) == -32768);
    c = (pi_q15){ .ki = 3277, .out_min = -32768, .out_max = 32767 };
    int y = 0;
    for (int i = 0; i < 5; i++) y = pi_step(&c, 8192, 0);
    CHECK("I only: grows by ki x error each step", near(y, 4096, 5));
    c = (pi_q15){ .ki = 8192, .out_min = -32768, .out_max = 32767 };
    for (int i = 0; i < 1000; i++) y = pi_step(&c, i % 2, (i + 1) % 2);
    CHECK("rounds to nearest: errors of +1 and -1 LSB leave no bias", near(y, 0, 10));
    c = (pi_q15){ .kp = 16384, .ki = 3277, .out_min = -16384, .out_max = 16384 };
    bool in_limits = true;
    for (int i = 0; i < 10000; i++) { y = pi_step(&c, 32767, 0); in_limits = in_limits && y <= 16384; }
    CHECK("respects the configured limits", in_limits && y == 16384);
    int steps = 0;
    while (steps < 1000 && pi_step(&c, 0, 8192) == 16384) steps++;
    CHECK("leaves saturation within 5 steps of the reversal", steps <= 5);
    return 0;
}
`,
};

export const blockPoolCode: DrillCode = {
  starter: `#include <stddef.h>
#include <stdint.h>

#define BLK  128u
#define NBLK 64u

void pool_init(void) {
}

void *pool_alloc(void) {
    return NULL;
}

int pool_free(void *p) {
    return -1;
}
`,
  tests:
    HARNESS +
    `#include <string.h>
void pool_init(void);
void *pool_alloc(void);
int pool_free(void *p);
static unsigned char *b[65];
static bool filled(const unsigned char *p, unsigned char v) {
    for (int i = 0; i < 128; i++) if (p[i] != v) return false;
    return true;
}
int main(void) {
    pool_init();
    int n = 0;
    while (n < 65 && (b[n] = pool_alloc())) n++;
    CHECK_EQ("64 blocks, then NULL", n, 64);
    if (n != 64) return 0;
    bool aligned = true, separate = true;
    for (int i = 0; i < 64; i++) aligned = aligned && (uintptr_t)b[i] % _Alignof(max_align_t) == 0;
    CHECK("every block is aligned for any type", aligned);
    if (!aligned) return 0;
    for (int i = 0; i < 64; i++) memset(b[i], i + 1, 128);
    for (int i = 0; i < 64; i++) separate = separate && filled(b[i], (unsigned char)(i + 1));
    CHECK("blocks are 128 bytes and don't overlap", separate);
    CHECK_EQ("free succeeds", pool_free(b[10]), 0);
    CHECK("a double free is refused", pool_free(b[10]) != 0);
    CHECK("the freed block can be allocated again", pool_alloc() == b[10]);
    CHECK("the double free did not duplicate it", pool_alloc() == NULL);
    int other;
    CHECK("a pointer from elsewhere is refused", pool_free(&other) != 0);
    CHECK("a pointer into the middle of a block is refused", pool_free(b[3] + 16) != 0);
    CHECK("other blocks kept their contents", filled(b[3], 4) && filled(b[63], 64));
    int freed = 0;
    for (int i = 0; i < 64; i++) freed += pool_free(b[(i * 37) % 64]) == 0;
    CHECK_EQ("all 64 can be freed in any order", freed, 64);
    n = 0;
    while (n < 65 && pool_alloc()) n++;
    CHECK_EQ("and allocated again", n, 64);
    return 0;
}
`,
};

export const bitmapAllocCode: DrillCode = {
  starter: `#include <stdint.h>

int alloc_run(uint64_t *map, unsigned nwords, unsigned npages) {
    return 0;
}
`,
  tests:
    HARNESS +
    `#include <string.h>
int alloc_run(uint64_t *map, unsigned nwords, unsigned npages);
#define W 8
static int model_run(uint8_t *used, int total, int n) {
    for (int i = 0; i + n <= total; i++) {
        int k = 0;
        while (k < n && !used[i + k]) k++;
        if (k == n) { memset(used + i, 1, (size_t)n); return i; }
    }
    return -1;
}
int main(void) {
    uint64_t m[W + 1] = {0};
    m[W] = 0; /* a word past the end that must not be touched */
    CHECK_EQ("first run starts at page 0", alloc_run(m, W, 3), 0);
    CHECK_EQ("and is marked as used", m[0], 7);
    CHECK_EQ("the next run follows it", alloc_run(m, W, 2), 3);
    memset(m, 0, sizeof m);
    m[0] = UINT64_MAX >> 4;
    CHECK_EQ("a run can cross a word boundary", alloc_run(m, W, 10), 60);
    CHECK("both words are marked", m[0] == UINT64_MAX && m[1] == 0x3F);
    memset(m, 0, sizeof m);
    m[0] = 0x11; /* pages 0 and 4 used: a gap of 3 */
    CHECK_EQ("skips a gap that is too small", alloc_run(m, W, 4), 5);
    CHECK_EQ("but uses it when it fits", alloc_run(m, W, 3), 1);
    memset(m, 0xFF, W * 8);
    CHECK("a full map gives -1", alloc_run(m, W, 1) == -1);
    m[W - 1] = UINT64_MAX >> 5;
    CHECK_EQ("exact fit at the end", alloc_run(m, W, 5), W * 64 - 5);
    m[W - 1] = UINT64_MAX >> 5;
    CHECK("never runs past the end", alloc_run(m, W, 6) == -1 && m[W] == 0);
    static uint8_t used[W * 64];
    memset(m, 0, sizeof m);
    uint32_t s = 1;
    bool ok = true;
    for (int i = 0; i < 20000 && ok; i++) {
        s = s * 1664525u + 1013904223u;
        int n = 1 + (int)((s >> 16) % 90), at = (int)((s >> 8) % (W * 64));
        if (s >> 31) {
            ok = alloc_run(m, W, (unsigned)n) == model_run(used, W * 64, n);
        } else {
            for (int k = at; k < at + n && k < W * 64; k++) { used[k] = 0; m[k / 64] &= ~(1ull << (k % 64)); }
        }
        for (int k = 0; k < W * 64 && ok; k++) ok = ((m[k / 64] >> (k % 64)) & 1) == used[k];
    }
    CHECK("agrees with a simple model on 20,000 random steps", ok);
    return 0;
}
`,
};

export const mergeRegionsCode: DrillCode = {
  starter: `#include <stdint.h>

struct region { uint64_t base, size; };

unsigned merge_regions(struct region *r, unsigned n) {
    return n;
}
`,
  tests:
    HARNESS +
    `struct region { uint64_t base, size; };
unsigned merge_regions(struct region *r, unsigned n);
static bool is(const struct region *r, uint64_t base, uint64_t size) { return r->base == base && r->size == size; }
int main(void) {
    struct region a[] = { {0x3000, 0x1000}, {0x1000, 0x800} };
    CHECK("sorts by base, gaps stay", merge_regions(a, 2) == 2 && is(&a[0], 0x1000, 0x800) && is(&a[1], 0x3000, 0x1000));
    struct region b[] = { {0x2000, 0x2000}, {0x1000, 0x1800} };
    CHECK("merges an overlap", merge_regions(b, 2) == 1 && is(&b[0], 0x1000, 0x3000));
    struct region c[] = { {0x1000, 0x1000}, {0x2000, 0x1000}, {0x3000, 0x1000} };
    CHECK("merges regions that only touch", merge_regions(c, 3) == 1 && is(&c[0], 0x1000, 0x3000));
    struct region d[] = { {0x1000, 0x9000}, {0x2000, 0x1000}, {0x8000, 0x4000} };
    CHECK("a contained region does not shrink the result", merge_regions(d, 3) == 1 && is(&d[0], 0x1000, 0xB000));
    struct region e[] = { {0x5000, 0}, {0x1000, 0x1000}, {0x9000, 0} };
    CHECK("drops empty regions", merge_regions(e, 3) == 1 && is(&e[0], 0x1000, 0x1000));
    struct region f[] = { {0xFFFFFFFFFFFFF000ull, 0x1000}, {0x1000, 0x1000} };
    CHECK("a region may end at the top of the address space", merge_regions(f, 2) == 2 && is(&f[1], 0xFFFFFFFFFFFFF000ull, 0x1000));
    struct region g[] = { {0xFFFFFFFFFFFFE000ull, 0x2000}, {0xFFFFFFFFFFFFF000ull, 0x800} };
    CHECK("and still absorbs one inside it", merge_regions(g, 2) == 1 && is(&g[0], 0xFFFFFFFFFFFFE000ull, 0x2000));
    CHECK_EQ("no regions", merge_regions(a, 0), 0);
    uint32_t s = 7;
    bool ok = true;
    for (int t = 0; t < 2000 && ok; t++) {
        struct region r[12];
        uint8_t want[256] = {0}, got[256] = {0};
        for (int i = 0; i < 12; i++) {
            s = s * 1664525u + 1013904223u;
            unsigned at = (s >> 12) % 220, len = (s >> 24) % 30;
            r[i] = (struct region){ at, len };
            for (unsigned k = at; k < at + len; k++) want[k] = 1;
        }
        unsigned n = merge_regions(r, 12);
        ok = n <= 12;
        for (unsigned i = 0; ok && i < n; i++) {
            ok = r[i].size > 0 && r[i].base + r[i].size <= 256 && (i == 0 || r[i - 1].base + r[i - 1].size < r[i].base);
            for (uint64_t k = r[i].base; ok && k < r[i].base + r[i].size; k++) got[k] = 1;
        }
        for (int k = 0; k < 256; k++) ok = ok && want[k] == got[k];
    }
    CHECK("covers exactly the same addresses on 2,000 random maps", ok);
    return 0;
}
`,
};

export const initOrderCode: DrillCode = {
  starter: `#include <stdint.h>

int init_order(const uint64_t *dep, unsigned n, uint8_t *order) {
    return -1;
}
`,
  tests:
    HARNESS +
    `#include <string.h>
int init_order(const uint64_t *dep, unsigned n, uint8_t *order);
#define B(i) (1ull << (i))
int main(void) {
    uint8_t o[64];
    uint64_t none[3] = {0};
    CHECK("without dependencies the order is 0, 1, 2", init_order(none, 3, o) == 0 && o[0] == 0 && o[1] == 1 && o[2] == 2);
    uint64_t chain[4] = { B(1), B(2), B(3), 0 };
    CHECK("a chain comes out in reverse", init_order(chain, 4, o) == 0 && o[0] == 3 && o[1] == 2 && o[2] == 1 && o[3] == 0);
    uint64_t diamond[5] = { B(3), 0, B(1), B(1) | B(2), 0 };
    CHECK("the lowest ready number goes first", init_order(diamond, 5, o) == 0 && !memcmp(o, "\\1\\2\\3\\0\\4", 5));
    uint64_t loop[4] = { 0, B(2), B(3), B(1) };
    CHECK("a cycle gives -1", init_order(loop, 4, o) == -1);
    uint64_t self[2] = { 0, B(1) };
    CHECK("a driver that needs itself gives -1", init_order(self, 2, o) == -1);
    uint64_t missing[2] = { 0, B(5) };
    CHECK("a dependency that does not exist gives -1", init_order(missing, 2, o) == -1);
    uint64_t all[64];
    for (int i = 0; i < 64; i++) all[i] = i == 63 ? 0 : B(63);
    CHECK("works for 64 drivers", init_order(all, 64, o) == 0 && o[0] == 63 && o[1] == 0 && o[63] == 62);
    CHECK_EQ("zero drivers is fine", init_order(all, 0, o), 0);
    return 0;
}
`,
};
