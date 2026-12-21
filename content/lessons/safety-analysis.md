## The idea

A safety case argues that a system is acceptably safe, and its evidence comes from a few analysis
methods applied systematically:

| Method | Direction | Question it answers |
|---|---|---|
| **FMEA**: Failure Modes and Effects Analysis | bottom-up | "If this part or function fails in this way, what happens?" |
| **FTA**: Fault Tree Analysis | top-down | "What combinations of failures cause this hazard, and how likely is it?" |
| **FMEDA**: FMEA with diagnostics | bottom-up, quantitative | "What fraction of hardware failures do our safety mechanisms detect?" (ISO 26262 metrics) |
| **CCA / DFA**: common-cause and dependent-failure analysis | across the architecture | "Can one cause defeat the redundancy we are counting on?" |

FMEA finds failure modes you didn't think of. FTA shows which combinations matter and proves
quantitative targets. FMEDA produces the hardware metrics an automotive assessor checks. CCA tests the
independence that the other three assume.

## Why it matters

Aerospace, automotive, medical and robotics roles, and semiconductor teams producing ASIL-capable
silicon (NXP, TI, Infineon, Renesas, NVIDIA DRIVE, Qualcomm automotive), expect fluency in these
methods. Interview questions range from "what is the difference between FMEA and FTA?" to "calculate
the SPFM for this design" and "why doesn't dual redundancy give you 10⁻¹² per hour?" Firmware engineers
own large parts of these analyses, because most diagnostics are implemented in software.

**Background:** the processes these analyses serve are in [ARP4754B and ARP4761A: The System Safety Process](/lessons/arp4754a-arp4761) for aircraft and [ISO 26262 Fundamentals](/lessons/iso-26262-fundamentals) for cars. The mechanisms that provide diagnostic coverage are in [Safety Mechanisms in Firmware](/lessons/firmware-safety-mechanisms).

## FMEA, including for firmware

For each element (component, function or software unit), list its failure modes, their effects locally
and at system level, the causes, the existing detection and mitigation, and a risk ranking. For
software, the standard failure-mode guidewords are:

| Guideword | Example for a "compute brake torque command" function |
|---|---|
| Omission | no command produced in this cycle |
| Commission | command produced when not requested |
| Wrong value | command too high, too low, or stuck |
| Timing | command late, early, or out of sequence |
| Erroneous propagation | corrupted input accepted as valid |

Ranking: the traditional **RPN** = Severity × Occurrence × Detection (each 1–10) has a known flaw: very
different risks can share a value (S = 10, O = 1, D = 1 and S = 2, O = 5, D = 1 both give 10). The
AIAG-VDA FMEA Handbook (2019) replaced it with **Action Priority** tables, which weight severity first.
Whatever the scheme, severity 9–10 items need action regardless of score.

## Fault tree analysis

Start from the top event (the hazard), and decompose with gates until you reach basic events with known
failure rates. For independent basic events with rate λ over exposure time *t*, *P* = 1 − e^(−λt).
An **OR** gate gives 1 − ∏(1 − *pᵢ*), approximately Σ*pᵢ* when the probabilities are small. An **AND**
gate gives ∏*pᵢ*.

```c
double p_event(double fit, double hours) { return 1.0 - exp(-fit * 1e-9 * hours); }
double gate_or(double a, double b) { return 1.0 - (1.0 - a) * (1.0 - b); }
double gate_and(double a, double b) { return a * b; }
```

Example: unintended braking = OR(gate driver stuck on [5 FIT], AND(MCU commands braking wrongly [2 FIT],
watchdog fails to intervene [1 FIT])). Over a 10,000-hour illustrative exposure, the program computed
the top event at 4.9999 × 10⁻⁵, and the **rare-event approximation** (sum of the cut-set products) gave the
same to five digits. The **minimal cut sets** are {gate driver} and {MCU, watchdog}. A cut set of order
one is a **single-point failure**. Safety design aims to remove those for catastrophic hazards, and the
"no single failure" criterion of aircraft regulations (CS/FAR 25.1309) makes that explicit.

One subtlety: a latent fault, such as a failed watchdog that nothing checks, stays failed for the whole
exposure time. The probability of the AND gate then grows with *t*. That is why **periodic tests** of
safety mechanisms (start-up BIST, scheduled maintenance checks) appear in every architecture: they reset
the exposure time of latent faults.

## FMEDA and the ISO 26262 hardware metrics

ISO 26262-5 classifies each hardware failure as safe, single-point (SPF), residual (RF: not covered by
a safety mechanism), or multiple-point (MPF), which may be latent. It then requires two architectural
metrics and a probabilistic target, by ASIL:

| ASIL | SPFM | LFM | PMHF |
|---|---|---|---|
| B | ≥ 90 % | ≥ 60 % | < 10⁻⁷ /h (100 FIT) |
| C | ≥ 97 % | ≥ 80 % | < 10⁻⁷ /h |
| D | ≥ 99 % | ≥ 90 % | < 10⁻⁸ /h (10 FIT) |

```c
// ISO 26262-5 hardware architectural metrics:
//   lambda_RF      = lambda_nonsafe * (1 - DC_RF)       (single-point if DC_RF = 0)
//   lambda_MPF,L   = (lambda_nonsafe - lambda_RF) * (1 - DC_LAT)
//   SPFM = 1 - sum(lambda_SPF + lambda_RF) / sum(lambda)
//   LFM  = 1 - sum(lambda_MPF,L) / sum(lambda - lambda_SPF - lambda_RF)
struct metrics fmeda(const struct row *r, int n) {
    struct metrics m = {0};
    for (int i = 0; i < n; i++) {
        double nonsafe = r[i].fit * (1.0 - r[i].safe);
        double rf = nonsafe * (1.0 - r[i].dc_rf);
        m.total += r[i].fit;
        m.rf += rf;
        m.mpf_latent += (nonsafe - rf) * (1.0 - r[i].dc_lat);
    }
    m.spfm = 1.0 - m.rf / m.total;
    m.lfm = 1.0 - m.mpf_latent / (m.total - m.rf);
    return m;
}
```

**Worked example**, an illustrative brake-by-wire ECU with the safety goal "no unintended braking torque"
(ASIL D). The failure rates and coverages are made up for teaching; real ones come from reliability
handbooks such as IEC 61709/SN 29500 and from ISO 26262-5 Annex D for diagnostic coverage:

| Element | FIT | Safe | DC (residual) | DC (latent) |
|---|---|---|---|---|
| MCU cores (lockstep) | 200 | 40 % | 99 % | 90 % |
| SRAM (SECDED ECC) | 100 | 50 % | 99 % | 90 % |
| Flash (ECC + CRC) | 50 | 50 % | 99 % | 90 % |
| Pedal sensor ADC (2 channels) | 30 | 20 % | 90 % | 60 % |
| Gate driver (monitored) | 60 | 30 % | 60 % | 60 % |
| Watchdog (a safety mechanism) | 10 | 0 % | 100 % (can't violate the goal alone) | 90 % |

```text
baseline: SPFM 95.30%, LFM 90.90%, residual 21.15 FIT (PMHF single-point term 2.1e-08 /h)
improved gate driver: SPFM 98.94%, LFM 92.56%, residual 4.77 FIT (PMHF single-point term 4.8e-09 /h)
+ improved sensor diagnostics: SPFM 99.42%, LFM 92.41%, residual 2.61 FIT (PMHF single-point term 2.6e-09 /h)
```

Reading it like an assessor:

- The baseline fails ASIL D: 95.3 % SPFM. The gate driver contributes 16.8 of the 21.15 residual FIT
  (60 × 0.7 × 0.4). Always sort the rows by residual contribution.
- Fixing the worst row with current read-back and an independent shut-off path (DC 99 %) is **still not
  enough**: 98.94 %. Next comes the ADC at 2.4 FIT.
- Raising the ADC's coverage (a plausibility check against a third signal) reaches 99.42 %. Note that LFM
  *dropped* slightly: more faults are now detected multiple-point faults, which need latent coverage
  too. The metrics interact.
- The PMHF line shows only the single-point and residual term. A full PMHF adds the dual-point
  contribution, which depends on latent-fault exposure time.

Diagnostic coverage is a claim that needs evidence: ISO 26262-5 Annex D rates typical mechanisms as
low (60 %), medium (90 %) or high (99 %) coverage, and fault-injection tests support the claimed values.

## Common-cause failures: why redundancy isn't squared

Two independent channels at 1,000 FIT each fail together with probability 10⁻⁶ × 10⁻⁶ = 10⁻¹² per hour.
The **beta-factor model** assumes a fraction β of each channel's failures hit both at once (shared power,
clock, design error, temperature, EMI, the same software bug):

```c
double dual_channel_p(double p_channel, double beta) {
    double indep = (1.0 - beta) * p_channel;
    return gate_or(gate_and(indep, indep), beta * p_channel);
}
```

```text
dual channel per hour: independent 1.00e-12, beta 5% 5.00e-08, beta 1% 1.00e-08
```

With β = 5 %, the pair is **50,000 times** worse than the independence calculation, and the common cause
dominates completely. That is why dependent-failure analysis (ISO 26262-9) and common-cause analysis
(ARP4761A: zonal safety analysis, particular risks analysis and common mode analysis) exist. Independence
is argued, not assumed: separate power and clocks, physical separation, **dissimilar** hardware or
software for the highest criticality, and monitors that don't share the failure modes of what they
monitor.

## Debug this

*Scenario: a design review of an FMEDA claims 99 % diagnostic coverage for the motor-control
computation because "the same MCU recomputes the torque in a second software task and compares the
results". The MCU is a single core, without lockstep.*

Finding: the claim is invalid. Both computations share the core, the clock, the power supply, memory,
the compiler and the input data, so many faults (core logic errors, clock failures, corrupted shared
inputs, a systematic software error) affect both copies identically and the comparison passes. Software
redundancy on one core gives low to medium coverage at best, and only for some fault classes. Fixes:
lockstep cores or an independent monitoring MCU with its own clock and input path (the "E-Gas"
three-level monitoring concept used in engine and motor controllers); diverse algorithms; plausibility
checks against independent physics; then a revised FMEDA with coverage backed by fault injection.

## Interview answer

> **"How do FMEA, FTA and FMEDA fit together in your safety process?"**
> "FTA is top-down: start from each hazard, decompose to basic events, find the minimal cut sets, and
> show probability targets are met. Any single-element cut set for a severe hazard is a design problem.
> FMEA is bottom-up: for each component or software function, ask how it can fail, using guidewords
> like omission, commission, wrong value and timing, and what the effect is, which catches failure
> modes the tree missed. FMEDA adds diagnostic coverage to the hardware FMEA to compute ISO 26262's
> SPFM and LFM: for ASIL D, 99 % and 90 %. I sort rows by residual FIT to see where coverage is needed.
> Throughout, common-cause analysis challenges every independence assumption, because a 5 % beta factor
> turns 10⁻¹² into 5 × 10⁻⁸. Redundant channels need separate power, clocks and often dissimilar designs."

## References

- ISO 26262-5:2018, *Road vehicles — Functional safety — Part 5: Product development at the hardware
  level* (hardware metrics, PMHF, Annex D diagnostic coverage); ISO 26262-9:2018 (dependent failure
  analysis); ISO 26262-10:2018 (guidance and worked examples).
- SAE ARP4761A, *Guidelines for Conducting the Safety Assessment Process on Civil Aircraft, Systems,
  and Equipment*, 2023 (FHA, PSSA, SSA, FTA, FMEA, common cause analysis).
- AIAG and VDA, *FMEA Handbook*, 1st ed., 2019 (Action Priority).
- IEC 60812:2018, *Failure modes and effects analysis (FMEA and FMECA)*; IEC 61025:2006, *Fault tree
  analysis (FTA)*.
- IEC 61508-6:2010, Annex D (beta-factor model for common cause failures).
- U.S. NRC, NUREG-0492, *Fault Tree Handbook*, 1981.
