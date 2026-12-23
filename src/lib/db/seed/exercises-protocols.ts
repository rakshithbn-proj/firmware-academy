// Protocol parsing and framing labs (C). Hardware and kernel services are simulated by each harness, so everything runs on the host.
import type { SeedExercise } from "./exercises-content";
import { HARNESS } from "./exercise-harness";

export const protocolExercises: SeedExercise[] = [
  {
    slug: "isotp-reassembly",
    lessonSlug: "uds-diagnostics",
    title: "Reassemble ISO-TP messages",
    difficulty: "stretch",
    promptMd: `Implement the receiving side of ISO-TP (ISO 15765-2) on classic CAN with normal addressing: the layer that
carries long UDS messages in frames of at most 8 bytes. \`isotp_receive(rx, frame, dlc)\` handles one CAN frame.
\`rx\` starts zeroed except for \`buf\` and \`cap\`.

The high nibble of byte 0 is the frame type:

| Frame | Byte 0 | Then |
|---|---|---|
| Single (SF) | \`0L\` | \`L\` = 1–7 data bytes, starting at byte 1 |
| First (FF) | \`1H\` | byte 1 = \`LL\`; 12-bit message length \`0xHLL\`; 6 data bytes. DLC must be 8 |
| Consecutive (CF) | \`2N\` | \`N\` = sequence number; up to 7 data bytes |

Rules:

- The first CF has sequence number 1. It counts up and wraps from 15 to 0.
- A wrong sequence number aborts the reception (\`ISOTP_WRONG_SN\`).
- A valid SF or FF during a reception drops the old message and starts the new one.
- A message longer than \`cap\` is rejected with \`ISOTP_OVERFLOW\`. Never write outside \`buf\`.
- Every CF except the last carries 7 bytes. The last one may be padded; ignore the padding.
- Set \`len\` when you accept an SF or FF. Return \`ISOTP_DONE\` when the message is complete.

Return \`ISOTP_IGNORED\`, leaving \`rx\` untouched, for: an empty frame or DLC above 8; any other frame type (such as
flow control, \`3x\`); an SF with length 0, above 7 or more than the frame holds; an FF with DLC other than 8 or a
length below 8; a CF when nothing is being received; a CF too short for the bytes it must carry.`,
    starter: `#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define ISOTP_DONE      1    /* a complete message is in buf[0..len-1] */
#define ISOTP_MORE      0    /* frame accepted, more consecutive frames expected */
#define ISOTP_IGNORED  (-1)  /* frame not used, state unchanged */
#define ISOTP_WRONG_SN (-2)  /* reception aborted */
#define ISOTP_OVERFLOW (-3)  /* message does not fit in buf, nothing is being received */

struct isotp_rx {
    uint8_t *buf;      /* set by the caller */
    size_t cap;        /* set by the caller */
    size_t len;        /* length of the message */
    size_t got;        /* bytes stored so far */
    uint8_t next_sn;
    bool active;       /* true while consecutive frames are expected */
};

int isotp_receive(struct isotp_rx *rx, const uint8_t *frame, size_t dlc) {
    (void)rx; (void)frame; (void)dlc;
    return ISOTP_IGNORED; /* TODO */
}
`,
    tests:
      HARNESS +
      `#include <string.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define ISOTP_DONE      1    /* a complete message is in buf[0..len-1] */
#define ISOTP_MORE      0    /* frame accepted, more consecutive frames expected */
#define ISOTP_IGNORED  (-1)  /* frame not used, state unchanged */
#define ISOTP_WRONG_SN (-2)  /* reception aborted */
#define ISOTP_OVERFLOW (-3)  /* message does not fit in buf, nothing is being received */

struct isotp_rx {
    uint8_t *buf;      /* set by the caller */
    size_t cap;        /* set by the caller */
    size_t len;        /* length of the message */
    size_t got;        /* bytes stored so far */
    uint8_t next_sn;
    bool active;       /* true while consecutive frames are expected */
};

int isotp_receive(struct isotp_rx *rx, const uint8_t *frame, size_t dlc);

static uint8_t mem[4200];
static struct isotp_rx rx;
static void reset(size_t cap) {
    memset(mem, 0xEE, sizeof mem);
    memset(&rx, 0, sizeof rx);
    rx.buf = mem;
    rx.cap = cap;
}
static uint8_t pat(unsigned seed, size_t i) { return (uint8_t)(seed + i * 7 + (i >> 8)); }
static int ff(unsigned seed, size_t len) {
    uint8_t f[8] = { (uint8_t)(0x10 | (len >> 8)), (uint8_t)len };
    for (size_t i = 0; i < 6; i++) f[2 + i] = pat(seed, i);
    return isotp_receive(&rx, f, 8);
}
/* CF with sequence number sn, carrying n message bytes from offset off, padded up to dlc. */
static int cf(unsigned seed, unsigned sn, size_t off, size_t n, size_t dlc) {
    uint8_t f[8];
    memset(f, 0xCC, sizeof f);
    f[0] = (uint8_t)(0x20 | sn);
    for (size_t i = 0; i < n; i++) f[1 + i] = pat(seed, off + i);
    return isotp_receive(&rx, f, dlc);
}
static bool holds(unsigned seed, size_t len) {
    if (rx.len != len) return false;
    for (size_t i = 0; i < len; i++) if (mem[i] != pat(seed, i)) return false;
    return mem[len] == 0xEE;
}
static bool transfer(unsigned seed, size_t len) {
    if (ff(seed, len) != ISOTP_MORE) return false;
    size_t off = 6;
    unsigned sn = 1;
    while (off < len) {
        size_t n = len - off > 7 ? 7 : len - off;
        int want = off + n == len ? ISOTP_DONE : ISOTP_MORE;
        if (cf(seed, sn, off, n, 8) != want) return false;
        off += n;
        sn = (sn + 1) & 15;
    }
    return holds(seed, len);
}

int main(void) {
    const uint8_t sf[8] = {0x03, 0x22, 0xF1, 0x90, 0xCC, 0xCC, 0xCC, 0xCC};
    reset(64);
    CHECK("a padded single frame delivers only its data", isotp_receive(&rx, sf, 8) == ISOTP_DONE
          && rx.len == 3 && memcmp(mem, sf + 1, 3) == 0 && mem[3] == 0xEE);

    const uint8_t sf0[8] = {0x00}, sf8[8] = {0x08, 1, 2, 3, 4, 5, 6, 7}, sfcut[4] = {0x05, 1, 2, 3};
    reset(64);
    CHECK("single frames with a bad length are ignored",
          isotp_receive(&rx, sf0, 8) == ISOTP_IGNORED && isotp_receive(&rx, sf8, 8) == ISOTP_IGNORED
          && isotp_receive(&rx, sfcut, 4) == ISOTP_IGNORED && mem[0] == 0xEE);

    reset(64);
    CHECK("a 20 byte message is reassembled", transfer(1, 20));

    reset(15);
    CHECK("padding of the last frame is not stored", transfer(2, 15));

    reset(64);
    ff(3, 9);
    CHECK("an unpadded last frame is accepted", cf(3, 1, 6, 3, 4) == ISOTP_DONE && holds(3, 9));

    reset(200);
    CHECK("the sequence number wraps from 15 to 0", transfer(4, 130));

    reset(4095);
    CHECK("lengths above 255 use all 12 bits", transfer(5, 300));

    reset(4095);
    CHECK("the largest message of 4095 bytes is received", transfer(6, 4095));

    reset(64);
    ff(7, 30);
    CHECK("a skipped sequence number aborts", cf(7, 2, 13, 7, 8) == ISOTP_WRONG_SN);
    CHECK("nothing is accepted after an abort", cf(7, 1, 6, 7, 8) == ISOTP_IGNORED);

    reset(64);
    ff(8, 30);
    cf(8, 1, 6, 7, 8);
    CHECK("a repeated consecutive frame aborts", cf(8, 1, 6, 7, 8) == ISOTP_WRONG_SN);

    reset(64);
    CHECK("a consecutive frame without a first frame is ignored", cf(9, 1, 0, 7, 8) == ISOTP_IGNORED && mem[0] == 0xEE);

    reset(64);
    transfer(10, 13);
    CHECK("a consecutive frame after completion is ignored", cf(10, 2, 13, 7, 8) == ISOTP_IGNORED && holds(10, 13));

    reset(64);
    ff(11, 30);
    cf(11, 1, 6, 7, 8);
    CHECK("a single frame replaces a message in progress", isotp_receive(&rx, sf, 8) == ISOTP_DONE
          && rx.len == 3 && memcmp(mem, sf + 1, 3) == 0 && cf(11, 2, 13, 7, 8) == ISOTP_IGNORED);

    reset(64);
    ff(12, 40);
    cf(12, 1, 6, 7, 8);
    cf(12, 2, 13, 7, 8);
    memset(mem, 0xEE, sizeof mem);
    CHECK("a first frame replaces a message in progress", transfer(13, 20));

    reset(19);
    CHECK("a first frame too long for the buffer overflows", ff(14, 20) == ISOTP_OVERFLOW && mem[0] == 0xEE
          && cf(14, 1, 6, 7, 8) == ISOTP_IGNORED);

    reset(2);
    CHECK("a single frame too long for the buffer overflows", isotp_receive(&rx, sf, 8) == ISOTP_OVERFLOW && mem[2] == 0xEE);

    reset(20);
    ff(15, 20);
    CHECK("an oversized first frame also drops the old message", ff(16, 21) == ISOTP_OVERFLOW
          && cf(15, 1, 6, 7, 8) == ISOTP_IGNORED);

    const uint8_t ffcut[7] = {0x10, 0x14, 1, 2, 3, 4, 5}, ffshort[8] = {0x10, 0x07, 1, 2, 3, 4, 5, 6};
    reset(64);
    CHECK("malformed first frames are ignored", isotp_receive(&rx, ffcut, 7) == ISOTP_IGNORED
          && isotp_receive(&rx, ffshort, 8) == ISOTP_IGNORED && mem[0] == 0xEE);

    const uint8_t fc[8] = {0x30, 0x00, 0x00}, junk[9] = {0x03, 1, 2, 3}, one[1] = {0x21};
    reset(64);
    ff(17, 20);
    CHECK("flow control, empty and oversized frames are ignored", isotp_receive(&rx, fc, 8) == ISOTP_IGNORED
          && isotp_receive(&rx, fc, 0) == ISOTP_IGNORED && isotp_receive(&rx, junk, 9) == ISOTP_IGNORED);
    CHECK("an invalid single frame does not stop a reception", isotp_receive(&rx, sf0, 8) == ISOTP_IGNORED
          && cf(17, 1, 6, 7, 8) == ISOTP_MORE);
    CHECK("a truncated consecutive frame is ignored", isotp_receive(&rx, one, 1) == ISOTP_IGNORED
          && cf(17, 2, 13, 7, 5) == ISOTP_IGNORED && cf(17, 2, 13, 7, 8) == ISOTP_DONE && holds(17, 20));
    return 0;
}
`,
    solution: `#include <string.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define ISOTP_DONE      1    /* a complete message is in buf[0..len-1] */
#define ISOTP_MORE      0    /* frame accepted, more consecutive frames expected */
#define ISOTP_IGNORED  (-1)  /* frame not used, state unchanged */
#define ISOTP_WRONG_SN (-2)  /* reception aborted */
#define ISOTP_OVERFLOW (-3)  /* message does not fit in buf, nothing is being received */

struct isotp_rx {
    uint8_t *buf;      /* set by the caller */
    size_t cap;        /* set by the caller */
    size_t len;        /* length of the message */
    size_t got;        /* bytes stored so far */
    uint8_t next_sn;
    bool active;       /* true while consecutive frames are expected */
};

int isotp_receive(struct isotp_rx *rx, const uint8_t *frame, size_t dlc) {
    if (dlc == 0 || dlc > 8)
        return ISOTP_IGNORED;

    switch (frame[0] >> 4) {
    case 0: {                                   /* single frame */
        size_t len = frame[0] & 0x0Fu;
        if (len == 0 || len > 7 || len > dlc - 1)
            return ISOTP_IGNORED;
        rx->active = false;
        if (len > rx->cap)
            return ISOTP_OVERFLOW;
        memcpy(rx->buf, frame + 1, len);
        rx->len = rx->got = len;
        return ISOTP_DONE;
    }
    case 1: {                                   /* first frame */
        if (dlc != 8)
            return ISOTP_IGNORED;
        size_t len = ((size_t)(frame[0] & 0x0Fu) << 8) | frame[1];
        if (len < 8)
            return ISOTP_IGNORED;
        rx->active = false;
        if (len > rx->cap)
            return ISOTP_OVERFLOW;
        memcpy(rx->buf, frame + 2, 6);
        rx->len = len;
        rx->got = 6;
        rx->next_sn = 1;
        rx->active = true;
        return ISOTP_MORE;
    }
    case 2: {                                   /* consecutive frame */
        if (!rx->active)
            return ISOTP_IGNORED;
        size_t n = rx->len - rx->got;
        if (n > 7)
            n = 7;
        if (dlc - 1 < n)
            return ISOTP_IGNORED;
        if ((frame[0] & 0x0Fu) != rx->next_sn) {
            rx->active = false;
            return ISOTP_WRONG_SN;
        }
        memcpy(rx->buf + rx->got, frame + 1, n);
        rx->got += n;
        rx->next_sn = (uint8_t)((rx->next_sn + 1u) & 0x0Fu);
        if (rx->got < rx->len)
            return ISOTP_MORE;
        rx->active = false;
        return ISOTP_DONE;
    }
    default:
        return ISOTP_IGNORED;
    }
}
`,
    hints: [
      "Switch on the high nibble of byte 0 and validate each frame type completely before you change any state.",
      "For a consecutive frame, the number of bytes to copy is the smaller of 7 and what is still missing. That handles padding.",
      "Keep the expected sequence number modulo 16.",
      "A valid new message ends the old one even when it turns out to be too long for the buffer.",
    ],
  },
  {
    slug: "lin-pid-checksum",
    lessonSlug: "lin-and-flexray",
    title: "LIN protected identifier and checksum",
    difficulty: "core",
    promptMd: `Implement the two checks every LIN node performs.

\`lin_pid(id)\` builds the protected identifier from the low 6 bits of \`id\` (ignore the upper bits). Bits 0–5 are
ID0–ID5, bit 6 is P0 and bit 7 is P1:

- P0 = ID0 ^ ID1 ^ ID2 ^ ID4
- P1 = !(ID1 ^ ID3 ^ ID4 ^ ID5)

\`lin_checksum(pid, data, len, lin2)\` is the inverted 8-bit sum with carry: every time the running sum reaches 256
or more, subtract 255.

- **Classic** covers the data bytes only. It is used when \`lin2\` is false.
- **Enhanced** covers the protected identifier and the data. It is used when \`lin2\` is true, **except** for the
  diagnostic frame IDs 0x3C and 0x3D, which always use classic.

\`lin_frame_ok(frame, n, lin2)\` checks a received frame laid out as PID, 1–8 data bytes, checksum (\`n\` bytes in
total). Return false for an impossible length, wrong parity bits or a wrong checksum.`,
    starter: `#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

uint8_t lin_pid(uint8_t id) { (void)id; return 0; /* TODO */ }

uint8_t lin_checksum(uint8_t pid, const uint8_t *data, size_t len, bool lin2) {
    (void)pid; (void)data; (void)len; (void)lin2;
    return 0; /* TODO */
}

bool lin_frame_ok(const uint8_t *frame, size_t n, bool lin2) {
    (void)frame; (void)n; (void)lin2;
    return false; /* TODO */
}
`,
    tests:
      HARNESS +
      `uint8_t lin_pid(uint8_t id);
uint8_t lin_checksum(uint8_t pid, const uint8_t *data, size_t len, bool lin2);
bool lin_frame_ok(const uint8_t *frame, size_t n, bool lin2);
int main(void) {
    CHECK_EQ("identifier 0x00", lin_pid(0x00), 0x80);
    CHECK_EQ("identifier 0x01", lin_pid(0x01), 0xC1);
    CHECK_EQ("identifier 0x02", lin_pid(0x02), 0x42);
    CHECK_EQ("identifier 0x10", lin_pid(0x10), 0x50);
    CHECK_EQ("identifier 0x20", lin_pid(0x20), 0x20);
    CHECK_EQ("identifier 0x3C", lin_pid(0x3C), 0x3C);
    CHECK_EQ("identifier 0x3D", lin_pid(0x3D), 0x7D);
    CHECK_EQ("identifier 0x3F", lin_pid(0x3F), 0xBF);
    CHECK_EQ("upper input bits are ignored", lin_pid(0xC1), 0xC1);

    static const uint8_t spec[] = {0x4A, 0x55, 0x93, 0xE5};
    CHECK_EQ("classic checksum of the specification example", lin_checksum(0x50, spec, 4, false), 0xE6);
    CHECK_EQ("enhanced checksum includes the identifier", lin_checksum(0x50, spec, 4, true), 0x96);

    static const uint8_t ff[] = {0xFF}, s255[] = {0x80, 0x7F}, zero[] = {0x00};
    static const uint8_t ff8[] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};
    CHECK_EQ("a sum of exactly 255 is not reduced", lin_checksum(0x80, s255, 2, false), 0x00);
    CHECK_EQ("a single 0xFF byte", lin_checksum(0x80, ff, 1, false), 0x00);
    CHECK_EQ("eight 0xFF bytes carry every time", lin_checksum(0x80, ff8, 8, false), 0x00);
    CHECK_EQ("the identifier takes part in the carry", lin_checksum(0x80, zero, 1, true), 0x7F);

    static const uint8_t diag[] = {0x7F, 0x06, 0xB2, 0x00, 0xFF, 0x7F, 0x01, 0x00};
    CHECK_EQ("diagnostic request 0x3C stays classic", lin_checksum(0x3C, diag, 8, true), 0x47);
    static const uint8_t resp[] = {0x01, 0x02, 0x03};
    CHECK_EQ("diagnostic response 0x3D stays classic", lin_checksum(0x7D, resp, 3, true), 0xF9);

    static const uint8_t good[] = {0x50, 0x4A, 0x55, 0x93, 0xE5, 0x96};
    static const uint8_t old[] = {0x50, 0x4A, 0x55, 0x93, 0xE5, 0xE6};
    CHECK("a valid enhanced frame is accepted", lin_frame_ok(good, 6, true));
    CHECK("a valid classic frame is accepted", lin_frame_ok(old, 6, false));
    CHECK("the wrong checksum model is rejected", !lin_frame_ok(old, 6, true) && !lin_frame_ok(good, 6, false) && lin_frame_ok(good, 6, true));
    static const uint8_t badpar[] = {0x10, 0x4A, 0x55, 0x93, 0xE5, 0xD6};
    CHECK("wrong parity bits are rejected", !lin_frame_ok(badpar, 6, true) && lin_frame_ok(good, 6, true));
    static const uint8_t nodata[] = {0x50, 0xAF};
    static const uint8_t nine[] = {0x50, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xAF};
    CHECK("frames without data or with nine data bytes are rejected", !lin_frame_ok(nodata, 2, true)
          && !lin_frame_ok(nine, 11, true) && !lin_frame_ok(good, 0, true) && lin_frame_ok(good, 6, true));
    CHECK("a truncated frame is rejected", !lin_frame_ok(good, 5, true) && lin_frame_ok(good, 6, true));
    return 0;
}
`,
    solution: `#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

uint8_t lin_pid(uint8_t id) {
    unsigned b = id & 0x3Fu;
    unsigned p0 = (b ^ (b >> 1) ^ (b >> 2) ^ (b >> 4)) & 1u;
    unsigned p1 = !(((b >> 1) ^ (b >> 3) ^ (b >> 4) ^ (b >> 5)) & 1u);
    return (uint8_t)(b | (p0 << 6) | (p1 << 7));
}

uint8_t lin_checksum(uint8_t pid, const uint8_t *data, size_t len, bool lin2) {
    unsigned id = pid & 0x3Fu;
    unsigned sum = (lin2 && id != 0x3C && id != 0x3D) ? pid : 0u;
    for (size_t i = 0; i < len; i++) {
        sum += data[i];
        if (sum > 0xFF)
            sum -= 0xFF;
    }
    return (uint8_t)~sum;
}

bool lin_frame_ok(const uint8_t *frame, size_t n, bool lin2) {
    if (n < 3 || n > 10)
        return false;
    if (lin_pid(frame[0]) != frame[0])
        return false;
    return lin_checksum(frame[0], frame + 1, n - 2, lin2) == frame[n - 1];
}
`,
    hints: [
      "Shift each ID bit down to bit 0, XOR them, then keep only the lowest bit. P1 is the inverse.",
      "Add in a type wider than 8 bits and handle the carry inside the loop. Inverting comes last.",
      "The pid argument carries parity bits: mask them off before comparing with 0x3C and 0x3D.",
      "A received PID is valid when rebuilding it from its own low 6 bits gives the same byte.",
    ],
  },
  {
    slug: "can-signal-extract",
    lessonSlug: "can-basics",
    title: "Extract signals from a CAN payload",
    difficulty: "stretch",
    promptMd: `Signals in a CAN payload are described in a DBC file by start bit, length, byte order and sign. Implement
\`can_extract(data, start, len, motorola, is_signed, out)\` for an 8-byte payload.

Bits are numbered as in DBC: bit \`n\` is bit \`n % 8\` (0 = least significant) of byte \`n / 8\`.

- **Intel** (little-endian): \`start\` is the signal's **least** significant bit. The following, more significant
  bits have the numbers start+1, start+2, …
- **Motorola** (big-endian): \`start\` is the signal's **most** significant bit. The following, less significant bits
  go down within the byte; after bit 0 of a byte comes bit 7 of the next byte.

For example, a 16-bit Motorola signal with start bit 7 is \`data[0] << 8 | data[1]\`.

\`len\` is 1–32. When \`is_signed\` is true the value is two's complement in \`len\` bits, so sign-extend it. Return
false, without writing \`*out\`, if \`len\` is out of range or any bit of the signal lies outside the payload.`,
    starter: `#include <stdbool.h>
#include <stdint.h>

bool can_extract(const uint8_t data[8], unsigned start, unsigned len, bool motorola, bool is_signed, int64_t *out) {
    (void)data; (void)start; (void)len; (void)motorola; (void)is_signed; (void)out;
    return false; /* TODO */
}
`,
    tests:
      HARNESS +
      `bool can_extract(const uint8_t data[8], unsigned start, unsigned len, bool motorola, bool is_signed, int64_t *out);
static const uint8_t D[8] = {0x12, 0x34, 0x56, 0x78, 0x9A, 0xBC, 0xDE, 0xF0};
static bool is(const uint8_t *d, unsigned start, unsigned len, bool mot, bool sg, int64_t want) {
    int64_t v = 12345;
    return can_extract(d, start, len, mot, sg, &v) && v == want;
}
static bool rejected(unsigned start, unsigned len, bool mot) {
    int64_t v = 12345;
    return !can_extract(D, start, len, mot, false, &v) && v == 12345;
}
int main(void) {
    CHECK("Intel 16 bits on byte boundaries", is(D, 8, 16, false, false, 0x5634));
    CHECK("Intel 12 bits starting mid byte", is(D, 4, 12, false, false, 0x341));
    CHECK("Intel 20 bits over three bytes", is(D, 12, 20, false, false, 0x78563));
    CHECK("Intel 32 bits unaligned", is(D, 31, 32, false, false, 0xE1BD7934LL));
    CHECK("Intel 32 bits unsigned stays positive", is(D, 32, 32, false, false, 0xF0DEBC9ALL));
    CHECK("Intel 32 bits signed", is(D, 32, 32, false, true, -253838182LL));
    CHECK("Motorola 8 bits in one byte", is(D, 7, 8, true, false, 0x12));
    CHECK("Motorola 16 bits from bit 7", is(D, 7, 16, true, false, 0x1234));
    CHECK("Motorola 12 bits starting mid byte", is(D, 3, 12, true, false, 0x234));
    CHECK("Motorola 10 bits crossing a byte", is(D, 13, 10, true, false, 0x345));
    CHECK("Motorola 9 bits from bit 0", is(D, 0, 9, true, false, 0x34));
    CHECK("Motorola 32 bits in the upper half", is(D, 39, 32, true, false, 0x9ABCDEF0LL));
    CHECK("Motorola 32 bits signed", is(D, 39, 32, true, true, -1698898192LL));
    CHECK("Motorola 4 bit signed value", is(D, 39, 4, true, true, -7));

    static const uint8_t minus1[8] = {0xF0, 0xFF}, lowest[8] = {0x00, 0x80}, highest[8] = {0xF0, 0x7F};
    CHECK("12 bit sign extension of minus one", is(minus1, 4, 12, false, true, -1));
    CHECK("12 bit most negative value", is(lowest, 4, 12, false, true, -2048));
    CHECK("12 bit most positive value stays positive", is(highest, 4, 12, false, true, 2047));
    CHECK("unsigned values are not sign extended", is(minus1, 4, 12, false, false, 4095));
    CHECK("a signed 1 bit signal is 0 or minus one", is(D, 63, 1, false, true, -1) && is(D, 56, 1, false, true, 0));

    CHECK("Intel signal ending at bit 63 is accepted", is(D, 60, 4, false, false, 0xF));
    CHECK("Intel signal past the payload is rejected", rejected(60, 5, false) && rejected(33, 32, false) && is(D, 0, 8, false, false, 0x12));
    CHECK("Motorola signal ending in the last byte is accepted", is(D, 63, 8, true, false, 0xF0) && is(D, 56, 1, true, false, 0));
    CHECK("Motorola signal past the payload is rejected", rejected(63, 9, true) && rejected(56, 2, true) && is(D, 7, 8, true, false, 0x12));
    CHECK("bad length or start bit is rejected", rejected(0, 0, false) && rejected(0, 33, false) && rejected(64, 1, false)
          && rejected(64, 1, true) && rejected(0xFFFFFFFFu, 2, false) && rejected(0xFFFFFFFFu, 2, true)
          && is(D, 0, 32, false, false, 0x78563412));
    return 0;
}
`,
    solution: `#include <stdbool.h>
#include <stdint.h>

bool can_extract(const uint8_t data[8], unsigned start, unsigned len, bool motorola, bool is_signed, int64_t *out) {
    if (len < 1 || len > 32 || start > 63)
        return false;

    /* Position of the start bit counted along the direction the signal grows. */
    unsigned first = motorola ? (start / 8) * 8 + (7 - start % 8) : start;
    if (first + len > 64)
        return false;

    uint64_t raw = 0;
    for (unsigned i = 0; i < len; i++) {
        unsigned pos = first + i;
        if (motorola) {                         /* pos 0 is bit 7 of byte 0; MSB comes first */
            raw = (raw << 1) | ((data[pos / 8] >> (7 - pos % 8)) & 1u);
        } else {                                /* LSB comes first */
            raw |= (uint64_t)((data[pos / 8] >> (pos % 8)) & 1u) << i;
        }
    }

    int64_t value = (int64_t)raw;
    if (is_signed && (raw >> (len - 1)) & 1u)
        value -= (int64_t)1 << len;
    *out = value;
    return true;
}
`,
    hints: [
      "Start with a loop that collects one bit at a time. It is easier to get right than masks and shifts.",
      "For Motorola, renumber the bits so that bit 7 of byte 0 is position 0 and bit 0 of byte 0 is position 7. The signal then occupies consecutive positions.",
      "In that numbering the bounds check is the same for both byte orders. Reject a large start bit before adding the length.",
      "For a negative value, subtract 2 to the power len, using a 64-bit type.",
    ],
  },
  {
    slug: "mil1553-command-decode",
    lessonSlug: "mil-std-1553",
    title: "Decode and check 1553 command words",
    difficulty: "core",
    promptMd: `A MIL-STD-1553 command word has 16 data bits, sent MSB first, followed by a parity bit:

| Bits (15 = MSB) | Field |
|---|---|
| 15–11 | Remote terminal address |
| 10 | T/R: 1 = the RT transmits |
| 9–5 | Subaddress / mode |
| 4–0 | Word count, or mode code |

Implement:

- \`m1553_parity_ok(word, parity)\`: true when the 16 data bits and the parity bit together hold an **odd** number of
  ones. A \`parity\` argument other than 0 or 1 is invalid.
- \`m1553_decode(word, parity, out)\`: if the parity is wrong, return false and leave \`*out\` alone. Otherwise fill in
  every field and return true.

Subaddress 0 or 31 means a **mode command**: set \`is_mode\`, put the low 5 bits in \`mode_code\` and set
\`word_count\` to 0. Otherwise it is a data transfer: \`mode_code\` is 0 and a word count field of 0 means **32** words.`,
    starter: `#include <stdbool.h>
#include <stdint.h>

struct m1553_cmd {
    uint8_t rt;
    bool transmit;
    uint8_t subaddress;
    bool is_mode;
    uint8_t word_count;   /* 1-32, or 0 for a mode command */
    uint8_t mode_code;    /* 0-31, or 0 for a data transfer */
};

bool m1553_parity_ok(uint16_t word, unsigned parity) {
    (void)word; (void)parity;
    return false; /* TODO */
}

bool m1553_decode(uint16_t word, unsigned parity, struct m1553_cmd *out) {
    (void)word; (void)parity; (void)out;
    return false; /* TODO */
}
`,
    tests:
      HARNESS +
      `#include <string.h>
#include <stdbool.h>
#include <stdint.h>

struct m1553_cmd {
    uint8_t rt;
    bool transmit;
    uint8_t subaddress;
    bool is_mode;
    uint8_t word_count;   /* 1-32, or 0 for a mode command */
    uint8_t mode_code;    /* 0-31, or 0 for a data transfer */
};

bool m1553_parity_ok(uint16_t word, unsigned parity);
bool m1553_decode(uint16_t word, unsigned parity, struct m1553_cmd *out);

static bool is(uint16_t w, unsigned p, unsigned rt, bool tx, unsigned sa, bool mode, unsigned wc, unsigned mc) {
    struct m1553_cmd c;
    memset(&c, 1, sizeof c);
    return m1553_decode(w, p, &c) && c.rt == rt && c.transmit == tx && c.subaddress == sa
        && c.is_mode == mode && c.word_count == wc && c.mode_code == mc;
}
int main(void) {
    CHECK("odd number of data ones needs parity 0", m1553_parity_ok(0x0001, 0) && !m1553_parity_ok(0x0001, 1));
    CHECK("even number of data ones needs parity 1", m1553_parity_ok(0x2C64, 1) && !m1553_parity_ok(0x2C64, 0));
    CHECK("all zero and all one words need parity 1", m1553_parity_ok(0x0000, 1) && m1553_parity_ok(0xFFFF, 1)
          && !m1553_parity_ok(0x0000, 0) && !m1553_parity_ok(0xFFFF, 0));
    CHECK("the top data bit counts", m1553_parity_ok(0x8000, 0) && !m1553_parity_ok(0x8000, 1));
    CHECK("a parity value other than 0 or 1 is invalid", !m1553_parity_ok(0x0001, 2) && !m1553_parity_ok(0x0000, 3) && m1553_parity_ok(0x0000, 1));

    CHECK("RT 5 transmits 4 words from subaddress 3", is(0x2C64, 1, 5, true, 3, false, 4, 0));
    /* RT 17, receive, subaddress 30, one word: 10001 0 11110 00001 */
    CHECK("receive command with high field bits", is(0x8BC1, 0, 17, false, 30, false, 1, 0));
    CHECK("word count field 0 means 32 words", is(0x0820, 1, 1, false, 1, false, 32, 0));
    CHECK("word count 31", is(0x083F, 0, 1, false, 1, false, 31, 0));
    /* RT 5, transmit, subaddress 0, mode code 2 (transmit status word) */
    CHECK("subaddress 0 is a mode command", is(0x2C02, 1, 5, true, 0, true, 0, 2));
    /* RT 5, transmit, subaddress 31, mode code 2 */
    CHECK("subaddress 31 is a mode command", is(0x2FE2, 0, 5, true, 31, true, 0, 2));
    CHECK("mode code 0 is not turned into 32", is(0x2C00, 0, 5, true, 0, true, 0, 0));
    CHECK("address 31 and all ones", is(0xFFFF, 1, 31, true, 31, true, 0, 31));

    struct m1553_cmd c, before;
    memset(&c, 0x5A, sizeof c);
    before = c;
    CHECK("a parity error is rejected and nothing is written", !m1553_decode(0x2C64, 0, &c)
          && memcmp(&c, &before, sizeof c) == 0 && is(0x2C64, 1, 5, true, 3, false, 4, 0));
    CHECK("a single flipped data bit is detected", !m1553_decode(0x2C65, 1, &c) && m1553_decode(0x2C65, 0, &c));
    return 0;
}
`,
    solution: `#include <stdbool.h>
#include <stdint.h>

struct m1553_cmd {
    uint8_t rt;
    bool transmit;
    uint8_t subaddress;
    bool is_mode;
    uint8_t word_count;   /* 1-32, or 0 for a mode command */
    uint8_t mode_code;    /* 0-31, or 0 for a data transfer */
};

bool m1553_parity_ok(uint16_t word, unsigned parity) {
    if (parity > 1)
        return false;
    unsigned ones = parity;
    for (int i = 0; i < 16; i++)
        ones += (word >> i) & 1u;
    return (ones & 1u) == 1u;
}

bool m1553_decode(uint16_t word, unsigned parity, struct m1553_cmd *out) {
    if (!m1553_parity_ok(word, parity))
        return false;

    unsigned sa = (word >> 5) & 0x1Fu;
    unsigned low = word & 0x1Fu;

    out->rt = (uint8_t)(word >> 11);
    out->transmit = (word >> 10) & 1u;
    out->subaddress = (uint8_t)sa;
    out->is_mode = sa == 0 || sa == 31;
    out->word_count = (uint8_t)(out->is_mode ? 0 : (low ? low : 32));
    out->mode_code = (uint8_t)(out->is_mode ? low : 0);
    return true;
}
`,
    hints: [
      "Count the ones in the data bits, add the parity bit, and check that the total is odd.",
      "Check parity before touching the output structure.",
      "Each field is a shift followed by a mask. Decide whether it is a mode command from the subaddress first.",
      "The meaning of the low 5 bits depends on that decision, including what a value of 0 means.",
    ],
  },
];
