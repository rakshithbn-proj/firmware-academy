## Why restrict a language

C gives the programmer a lot of rope: undefined behaviour, implementation-defined conversions, silent
integer promotions, and constructs that are legal but almost always mistakes. In most software those cost
debugging time. In airborne software they can produce wrong outputs that testing never revealed. High-
assurance projects therefore do two things: they **restrict the language** to a subset whose behaviour is
predictable and reviewable, and they **analyse the code** with tools that look at every path instead of
the paths tests happened to run. DO-178C requires software coding standards as part of the planning data
and checks that code complies with them; static analysis is the most efficient way to check that and much
more.

## MISRA C

**MISRA C**, from the Motor Industry Software Reliability Association, is the most widely used C subset in
automotive, aerospace, rail and medical systems. The 2012 edition (with later amendments, consolidated in
MISRA C:2023, and a 2025 edition since) contains:

- **Directives**: requirements about the process or the code that a tool can't fully check from the
  source alone, such as "run-time failures shall be minimised" or "the code shall be traceable to
  documented requirements".
- **Rules**: requirements on the source code itself. Each is classified **mandatory**, **required** or
  **advisory**, and as **decidable** (a tool can always tell whether the code complies) or
  **undecidable** (in general it can't, such as data-flow properties).

Some rules you will meet constantly:

| Rule | Requirement | Why |
|---|---|---|
| 10.3, 10.4 | No assignment to a narrower or different essential type; operands of arithmetic share an essential type category | Hidden conversions between signed and unsigned, and silent truncation |
| 15.6 | The body of every `if`, `else`, loop and `switch` is a compound statement (braces) | Prevents statements that look guarded but aren't |
| 15.7 | Every `if ... else if` chain ends with an `else` | Forces the author to consider the remaining case |
| 16.3, 16.4 | Every switch clause ends with `break`; every `switch` has a `default` | No accidental fall-through, no unhandled values |
| 17.7 | The value returned by a non-void function is used | Ignored error codes |
| 17.2 | No recursion | Stack usage must be bounded and analysable |
| 21.3 | No `malloc`/`free` | Allocation failures and fragmentation are hard to bound |

## Checking a function against MISRA

This function compiles without a single warning under GCC's default settings:

```c
/* Non-compliant: compiles cleanly with many compilers' default warnings. */
uint16_t scale_v1(enum mode m, uint8_t ch)
{
    uint16_t raw, out;
    int32_t gain = -3;

    sensor_read(ch, &raw);              /* return value ignored (Rule 17.7) */
    if (raw > 1000u)
        out = raw * gain;               /* signed/unsigned mix (10.4), narrowing (10.3) */
    else if (raw > 500u)
        out = raw;                      /* if ... else if without final else (15.7) */
    switch (m) {                        /* no default (16.4) */
    case MODE_TEST:
        out = 0;
    case MODE_RUN:                      /* fall-through (16.3) */
        break;
    }
    return out;                         /* may be uninitialised */
}
```

With `-O2 -Wall -Wextra`, GCC 13 adds two warnings: an unhandled enumeration value in the `switch`, and `out`
possibly being used uninitialised. `-Wconversion` adds the narrowing of `raw * gain`. The cppcheck MISRA
add-on reports the rules annotated above, Rules 17.7, 10.3, 10.4, 15.7, 16.3 and 16.4, plus 15.6 (missing
braces), 12.3 (the comma in the declaration `raw, out`), 16.6 and 8.4 (no prototype in a header). A
compliant version:

```c
/* Compliant rewrite */
uint16_t scale_v2(enum mode m, uint8_t ch)
{
    uint16_t raw = 0u;
    uint16_t out = 0u;

    if (sensor_read(ch, &raw) != 0) {
        report_fault(1u);
    } else if (raw > 1000u) {
        out = (uint16_t)(raw / 3u);
    } else if (raw > 500u) {
        out = raw;
    } else {
        /* below threshold: output stays 0 (required by the else rule) */
    }

    switch (m) {
    case MODE_TEST:
        out = 0u;
        break;
    case MODE_RUN:
        break;
    case MODE_IDLE:
    default:
        out = 0u;
        break;
    }
    return out;
}
```

The only remaining report is Rule 8.4, which a header declaring the function would satisfy. Note that the
rewrite changed behaviour: the original computed a negative value and truncated it, which was almost
certainly a bug. Fixing MISRA findings often finds real defects, which is the point.

## Deviations

Sometimes a rule must be broken for a good reason: a hardware register access needs a cast from an integer
to a pointer, or a performance-critical loop needs a construct an advisory rule discourages. MISRA allows
**deviations** from required and advisory rules (never mandatory ones), but each must be documented: which
rule, where, why it's necessary, why it's safe, and who approved it. The **MISRA Compliance** document
describes deviation records, reusable **deviation permits** for common situations, and the guideline
compliance summary a project uses to claim compliance. An undocumented violation is non-compliance; a
documented, justified deviation is not.

**CERT C**, from the Software Engineering Institute, is a complementary standard focused on security:
rules such as checking that integer operations don't wrap or overflow, and that array indexes stay in
bounds. Many projects apply MISRA for structure and CERT C rules for defect classes.

## What static analysers can prove

Static analysis tools fall into two broad groups.

**Bug finders and style checkers** (compiler warnings, cppcheck, clang-tidy, many commercial tools) look
for patterns that are likely errors. They are fast and useful, but **unsound**: when they report nothing,
that doesn't mean there is nothing. Consider this function:

```c
int16_t average_v1(uint8_t n)
{
    int16_t sum = 0;
    for (uint8_t i = 0; i <= n; i++)
        sum += samples[i];
    return sum / n;
}
```

`samples` has 8 elements. GCC 13 with `-Wall -Wextra -Wconversion` reports nothing, and cppcheck 2.13 with
all checks enabled reports only that the function is unused.

**Sound analysers** based on abstract interpretation (for example Astrée, Polyspace Code Prover, or the
open-source Frama-C with its Eva plug-in) compute an over-approximation of every value every variable can
take on every path. If they report no alarm for a class of run-time error, that error can't occur, under the
analysis assumptions (the target's integer sizes, the inputs' ranges, the absence of hardware faults).
Frama-C Eva on `average_v1`, with `n` and `samples` unconstrained (abridged; line numbers refer to the
analysed file):

```
avg.c:11: Warning: accessing out of bounds index. assert i < 8u;
avg.c:11: Warning: signed downcast. assert -32768 ≤ (int)((int)sum + (int)samples[i]);
avg.c:12: Warning: division by zero. assert (int)n ≢ 0;
```

The loop reads past the array for `n` ≥ 8 (and `i <= n` adds one more sample than intended for every `n`), the sum
can overflow `int16_t`, and `n` = 0 divides by zero. A fixed version:

```c
int16_t average_v2(uint8_t n)
{
    int32_t sum = 0;

    if ((n == 0u) || (n > N_SAMPLES)) {
        return 0;
    }
    for (uint8_t i = 0u; i < n; i++) {
        sum += samples[i];
    }
    return (int16_t)(sum / (int32_t)n);
}
```

With default settings, Eva still raises four alarms on this version: possible overflow of `sum` and possible
truncation of the result. They are **false alarms**: the analysis lost the relation between `n` and the
number of loop iterations, so it couldn't bound `sum`. Raising the analysis precision (`-eva-precision 11`,
which among other things unrolls the loop) lets Eva track each iteration, and it then reports **zero
alarms**: no out-of-bounds access, overflow or division by zero is possible for any input.

That is the trade-off of sound analysis: no missed errors of the kinds it covers, at the cost of false
alarms that must be removed by more precise analysis, by code changes that make the property obvious, or
by documented justification. Teams that adopt such tools early write code that's easy to prove: simple
loops with clear bounds, range checks at interfaces, and no clever pointer arithmetic.

## Static analysis in a certification workflow

- **Plans and standards**: the software development plan names the coding standard (often MISRA C with
  project-specific additions and deviations) and the tools used to check it.
- **Continuous use**: run the checkers on every change, not once before an audit. A clean baseline stays
  clean only if new violations are blocked when they appear.
- **Verification credit**: analysis results can satisfy DO-178C objectives such as conformance to
  standards and accuracy of source code, and sound analysis can support claims about the absence of
  run-time errors. Formal methods used for credit are covered by the DO-333 supplement.
- **Tool qualification**: a tool whose output is used to eliminate or reduce verification without being
  checked itself needs qualification under DO-330. Verification tools that could only fail to detect an
  error usually need the lightest level (TQL-5), but it must still be planned and documented.
- **Reviews**: analysis doesn't replace code review against requirements. It frees reviewers from hunting
  for missing braces so they can check that the code does what the requirement says.

## Common mistakes

- **Applying the standard at the end**, producing thousands of findings that are then mass-deviated.
- **Treating "no warnings from a bug finder" as proof** that the code is free of run-time errors.
- **Casting to silence the tool** instead of fixing the conversion: `(uint16_t)(raw * gain)` satisfies
  Rule 10.3 and keeps the bug.
- **Deviations without justification**, or reusing one deviation for situations it was never meant to
  cover.
- **Unqualified tools used for credit**, discovered during the certification audit.

## References

- MISRA, *MISRA C:2023 — Guidelines for the use of the C language in critical systems*, and *MISRA Compliance:2020* (deviations and guideline re-categorisation).
- SEI CERT, *SEI CERT C Coding Standard* (Carnegie Mellon University, 2016 edition).
- RTCA DO-333 / EUROCAE ED-216, *Formal Methods Supplement to DO-178C and DO-278A* (2011), on what analysis can replace testing.
