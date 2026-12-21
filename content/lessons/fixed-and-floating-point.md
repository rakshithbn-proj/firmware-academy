## The idea

Computers approximate real numbers in two ways:

- **Fixed point:** an integer with an implied binary point. In **Qm.n** format, *n* bits are
  fractional, so the value is raw ÷ 2ⁿ. Q1.15 (often just "Q15") stores [−1, 1) in an `int16_t` with a
  resolution of 2⁻¹⁵ ≈ 3.05 × 10⁻⁵. The precision is **absolute**: the same step everywhere. Range and
  overflow are your responsibility.
- **Floating point (IEEE 754):** sign, exponent and fraction, so the value is ±1.fraction × 2^exponent.
  A 32-bit `float` has a 24-bit significand (about 7 decimal digits) and range up to about 3.4 × 10³⁸.
  The precision is **relative**: about 1 part in 10⁷ of the value, whatever its size.

Both are exact for some values and approximate for most. Engineering means knowing the error, bounding
it, and choosing the representation that meets the requirement on the processor you have.

## Why it matters

Control loops, DSP filters, sensor calibration, motor control and battery state-of-charge all live
here, as do interviews: "multiply two Q15 numbers", "why is 0.1 + 0.2 != 0.3", "why did my timestamp
drift?". Numeric errors have destroyed real systems: the Patriot clock drift (1991) and Ariane 5's
float-to-integer overflow (1996).

## Fixed point done correctly

```c
typedef int16_t q15_t;                       /* Q1.15: value = raw / 32768, range [-1, 1) */

q15_t q15_from_double(double x) {
    double r = round(x * 32768.0);           /* round to nearest */
    if (r > 32767.0) return INT16_MAX;       /* saturate instead of wrapping */
    if (r < -32768.0) return INT16_MIN;
    return (q15_t)r;
}

q15_t q15_add_sat(q15_t a, q15_t b) {
    int32_t s = (int32_t)a + b;              /* widen, then clamp */
    if (s > INT16_MAX) return INT16_MAX;
    if (s < INT16_MIN) return INT16_MIN;
    return (q15_t)s;
}

q15_t q15_mul(q15_t a, q15_t b) {
    int32_t p = (int32_t)a * b;              /* Q2.30 product */
    p += 1 << 14;                            /* round half up before dropping 15 bits */
    p >>= 15;                                /* back to Q1.15 (arithmetic shift) */
    if (p > INT16_MAX) p = INT16_MAX;        /* only -1 * -1 = +1 overflows */
    return (q15_t)p;
}
```

The rules, each visible above:

1. **Widen before you multiply or add.** Q15 × Q15 is a Q2.30 value that needs 32 bits.
2. **Rescale with rounding.** Shifting right truncates towards −∞ and biases the result. Adding half an
   LSB first rounds to nearest. Right-shifting a negative signed integer is implementation-defined in C
   before C23; GCC and Clang shift arithmetically, but say so in your coding standard.
3. **Saturate, don't wrap.** The program printed `0.75 + 0.75 without saturation wraps to -0.5000`: a
   control output that flips sign. With saturation it clamps to 32767 (≈ 0.99997). The one overflow case
   of a Q15 multiply is −1 × −1 = +1, which isn't representable, so it also saturates.

Results: `0.5 -> 16384`, `1/3 -> 10923 (0.333344)`, `0.5*1/3 -> 0.166687`. The quantisation error of
1/3 is 1.07 × 10⁻⁵, within the ±½ LSB bound of 1.53 × 10⁻⁵. Arm's DSP extensions (Cortex-M4/M7/M33) do this
in one instruction: `QADD` saturates, `SMULBB` multiplies 16-bit halves, and CMSIS-DSP provides
Q15/Q31 libraries.

**Error and range bookkeeping.** Each conversion adds up to ±½ LSB of error. A product's relative error is
about the sum of its inputs' relative errors. An N-tap filter accumulating Q30 products needs log₂N guard
bits in the accumulator, or must saturate. Pick *m* from the signal's physical range plus margin,
and *n* from the resolution requirement.

## IEEE 754 floating point

A `float` stores 1 sign bit, an 8-bit exponent (bias 127) and a 23-bit fraction with an implicit leading 1.
Reading the bits the defined way (`memcpy`, not a pointer cast; see [Undefined Behaviour, Strict Aliasing and Object Lifetime](/lessons/ub-aliasing-lifetime)):

```c
static void float_fields(float f, unsigned *sign, int *exp, unsigned *mant) {
    uint32_t u;
    memcpy(&u, &f, sizeof u);                /* the defined way to read the bits */
    *sign = u >> 31;
    *exp = (int)((u >> 23) & 0xFF) - 127;    /* unbiased exponent */
    *mant = u & 0x7FFFFF;
}
```

Measured facts, from the same program:

| Output | What it teaches |
|---|---|
| `0.1f: sign 0 exp -4 mantissa 0x4CCCCD, stored value 0.1000000015` | 0.1 is not representable in binary; the nearest float is slightly high |
| `16777216.0f + 1 = 16777216.0` | above 2²⁴, consecutive floats are 2 apart: integers stop being exact |
| `FLT_MIN 1.175e-38, smallest subnormal 1.401e-45, FLT_EPSILON 1.192e-07` | subnormals fill the gap below FLT_MIN with reduced precision (and are slow on some cores); EPSILON is the spacing at 1.0 |
| `NaN == NaN: 0` | NaN compares unequal to everything, itself included; test with `isnan()` |

Other rules worth knowing: the default rounding is round-to-nearest-even; ±0 and ±∞ exist; and
**catastrophic cancellation** happens when subtracting nearly equal values, which throws away the
leading digits and leaves the error.

## Accumulated error: the clock that drifts

Adding a 0.1 s tick 3.6 million times (100 hours):

```text
100 h of 0.1 s ticks: float 347024.781 s, double 359999.999988 s, Kahan float 360000.000 s (exact 360000)
```

The `float` accumulator is **3.6 hours wrong**. Once the total reaches about 2¹⁸ (262,144), the spacing
between floats is 1/32, so each 0.1 addition rounds badly. `double` is good to about 12 µs here. Kahan
compensated summation rescues even `float` by carrying the lost low-order bits. The real fix for time is
simpler: **count integer ticks**, and convert to seconds only for display.

## Choosing a representation

| Situation | Usually choose |
|---|---|
| MCU without an FPU (Cortex-M0/M0+/M3) | fixed point; software float is roughly 10–100× slower |
| Cortex-M4F/M33 with a single-precision FPU | `float` for control and filtering; **avoid `double`**, which is emulated in software. Watch implicit promotion: `x * 0.5` is double, `x * 0.5f` is float |
| Cortex-M7 with a double-precision FPU, application cores, GPUs | float or double, chosen by the error analysis |
| Bit-exact results across platforms (protocol checksums, consensus, regression tests) | fixed point or integers; floating results can differ with FMA contraction (`-ffp-contract`), x87 extended precision, or a different summation order |
| Time, money, counters | integers |
| Very wide dynamic range with relative precision (sensor fusion, navigation) | float or double |

In safety-critical code, also consider determinism and verifiability: fixed point makes overflow
analysis explicit, while floating point needs NaN and infinity handling and an analysis of subnormal
behaviour. Many standards (MISRA C, for one) restrict float equality comparisons and conversions.

## Debug this

*The case: Dhahran, 25 February 1991. A Patriot missile battery failed to intercept an incoming Scud.
The system had been running for about 100 hours. Its tracking software computed time by multiplying a
tick count (in tenths of a second) by 0.1, held in a 24-bit fixed-point register.*

Diagnosis: 0.1 has no exact binary representation. Chopped to 23 fractional bits, the program computes
the error: `0.1 chopped to 23 fractional bits: error 9.537e-08 per tick, 0.3433 s after 100 h`. A Scud
travels at about 1,676 m/s, so 0.34 s shifts the predicted position by more than 500 m, outside the
range gate where the radar looked for the target. That matches the U.S. GAO report (GAO/IMTEC-92-26),
which gives 0.3433 s after 100 hours. Partial updates made it worse: the improved time conversion had
been inserted in some parts of the software but not all, so two time computations disagreed. The
operational workaround was to reboot regularly. The lesson: never accumulate or scale time with an
inexact constant over unbounded uptime. Count integer ticks and analyse error growth against the
maximum operating time.

## Interview answer

> **"How do you multiply two Q15 numbers correctly?"**
> "Widen to 32 bits first: Q15 times Q15 is a Q30 product. Add 1 << 14 to round to nearest, then
> shift right by 15 to get back to Q15. Then saturate, because −1 times −1 is +1, which Q15 can't
> represent, so it must clamp to 0x7FFF instead of wrapping to −1. Additions also widen and saturate,
> because wraparound flips the sign of a control output. On a Cortex-M4 I'd use the saturating DSP
> instructions or CMSIS-DSP. And I'd do the bookkeeping: ±½ LSB per rounding, accumulator guard bits for
> filters. On an M4F with an FPU, I'd often use float for control loops instead, never double, and
> integers for time."

## References

- IEEE Std 754-2019, *IEEE Standard for Floating-Point Arithmetic*.
- D. Goldberg, "What Every Computer Scientist Should Know About Floating-Point Arithmetic", *ACM
  Computing Surveys* 23(1), 1991.
- U.S. GAO, *Patriot Missile Defense: Software Problem Led to System Failure at Dhahran, Saudi Arabia*,
  GAO/IMTEC-92-26, 1992.
- ESA, *Ariane 5 Flight 501 Failure: Report by the Inquiry Board*, 1996.
- Arm, *CMSIS-DSP* documentation (Q15/Q31 functions); *Armv7-M Architecture Reference Manual*
  (saturating and DSP instructions).
- W. Kahan, "Further remarks on reducing truncation errors", *Communications of the ACM* 8(1), 1965.
- MISRA C:2012, guidelines on essential floating types.
