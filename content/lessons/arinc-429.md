## The bus

**ARINC 429** is the workhorse data bus of commercial avionics. It is deliberately simple:

- **Unidirectional**: one transmitter, up to **20 receivers** on a twisted, shielded pair. Two-way
  traffic needs two buses.
- **Bipolar return-to-zero** signalling (+10 V = 1, −10 V = 0, 0 V between bits), so it is self-clocking.
- **Low speed 12.5–14.5 kbit/s** or **high speed 100 kbit/s**, fixed per bus.
- **32-bit words** separated by at least 4 bit times of null. There are no frames, addresses or
  acknowledgements: each word carries a **label** that says what it is.

## The 32-bit word

Bits are numbered 1–32 in transmission order (bit 1 is sent first):

```
 32  31 30  29 ............................ 11  10 9  8 ........ 1
| P | SSM | DATA (BNR: 29 = sign, 28 = MSB …) | SDI |   LABEL     |
```

| Bits | Field | Meaning |
|---|---|---|
| 1–8 | **Label** | octal code identifying the parameter (e.g. 203₈) |
| 9–10 | **SDI** | source/destination identifier (e.g. which of several identical units, or left/right) |
| 11–29 | **Data** | the value, in BNR, BCD or discrete bits |
| 30–31 | **SSM** | sign/status matrix: validity of the data |
| 32 | **Parity** | **odd** parity over the whole word |

**The label trap**: the label is written in octal with its most significant bit transmitted first, but the
rest of the word is sent LSB first. If your receiver stores bit 1 as the integer's bit 0, **the 8 label
bits are reversed**. Most ARINC 429 controllers can reverse them in hardware; otherwise:

```c
static uint8_t reverse8(uint8_t b) {
    b = (uint8_t)((b & 0xF0u) >> 4 | (b & 0x0Fu) << 4);
    b = (uint8_t)((b & 0xCCu) >> 2 | (b & 0x33u) << 2);
    return (uint8_t)((b & 0xAAu) >> 1 | (b & 0x55u) << 1);
}

uint8_t  label  = reverse8((uint8_t)(word & 0xFFu));   /* print with %03o */
uint8_t  sdi    = (word >> 8) & 0x3u;
uint32_t data   = (word >> 10) & 0x7FFFFu;             /* bits 11–29 */
uint8_t  ssm    = (word >> 29) & 0x3u;
int      parity_ok = __builtin_popcount(word) % 2 == 1; /* odd parity */
```

## BNR: two's-complement binary

For **BNR** (binary) data, bit 29 is the **sign** and bits 28 downward hold the magnitude, MSB first. The
label's definition gives the **range** and the number of significant bits. The MSB weighs half the
range, and each following bit half of the one before:

```c
/* value = signed 19-bit field (bits 11–29) × resolution
   resolution = range / 2^(sigbits), where range is the full-scale value (e.g. 180°) */
int32_t raw = (int32_t)(data << 13) >> 13;             /* sign-extend from bit 29 */
int32_t aligned = raw >> (18 - sigbits);               /* drop unused low bits (pad) */
double value = aligned * (range / (double)(1u << sigbits));
```

**SSM for BNR**:

| Bits 31–30 | Meaning |
|---|---|
| 11 | Normal operation |
| 10 | Functional test |
| 01 | No computed data (NCD) |
| 00 | Failure warning |

Only use the value when the SSM says *normal*. On anything else, switch to a fallback source or flag the
data as invalid.

## BCD: decimal digits

**BCD** words pack up to five decimal digits (the most significant digit gets only 3 bits) into bits
11–29, which suits display values such as frequencies. The **sign lives in the SSM**: 00 = plus/north/east/
right/to/above, 11 = minus/south/west/left/from/below, 01 = NCD, 10 = functional test.

## Receiver design

- Filter by label (and SDI) in hardware where possible; most controllers have label-match tables.
- Check parity, the SSM and **freshness**: each label has a nominal transmit rate, so a value that stops
  updating must time out to invalid.
- Never assume two labels arrive together or in order; they are independent words.
- The label definitions come from the ICD of the transmitting LRU (and ARINC 429 Part 2 for standard
  labels). They are the contract, so version-control them alongside your code.

## References

- ARINC Specification 429P1, *Digital Information Transfer System (DITS), Part 1: Functional Description, Electrical Interface, Label Assignments and Word Formats*.
- ARINC Specification 429P2, *Part 2: Discrete Word Data Standards*.
