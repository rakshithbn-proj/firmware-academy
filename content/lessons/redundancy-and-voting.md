## The idea

Redundancy only helps if the system can tell which copy to believe. That is the job of **voting and
monitoring** logic, the small piece of code that turns three sensors or three computers into one
trustworthy value, and decides when a channel is wrong.

| Architecture | Survives | Detects | Typical use |
|---|---|---|---|
| **Simplex + self-test** | nothing | some faults, through built-in test | non-critical functions |
| **Duplex / command–monitor** | nothing, but fails safe | any disagreement | fail-passive functions: autopilot, motor drives with a safe stop |
| **Triplex, 2-out-of-3 voting** | one failure | and isolates the faulty channel | fly-by-wire sensors and computers, ADAS sensor fusion |
| **Dual-dual (two command–monitor pairs)** | one pair failure | within each pair | fail-operational computing (see [Worked Architecture: Emergency Autoland](/lessons/autoland-architecture)) |
| **Dissimilar redundancy** | common-mode design errors | | the highest criticality: different processors, compilers, teams or algorithms |

The quantitative side, meaning loss probabilities and why common-cause failures dominate, is in
[Safety Analysis: FMEA, FTA, FMEDA and Diagnostic Coverage](/lessons/safety-analysis) and the autoland lesson. This lesson is about getting the **voter and fault-isolation
logic** right, which is where real systems have failed.

## Why it matters

Fly-by-wire, engine control, eVTOL, ADAS and industrial safety controllers all contain voters.
Interviewers ask: "you have three sensors; write the voting logic", "what happens when one fails, then
another?", "how do you avoid nuisance trips?". The answers separate engineers who have shipped
redundant systems from those who have only drawn them.

## A triplex voter with fault isolation

Design decisions, each visible in the code:

1. **Mid-value select:** with three inputs, the middle one can't be dragged outside the range of the
   two good values by any single wild input, however extreme.
2. **Monitoring against the consensus:** a channel that differs from the voted value by more than a
   tolerance accumulates a **persistence count**. A transient spike resets it, so one bad sample never
   trips anything.
3. **Isolation is latched.** A failed channel is excluded until maintenance. Automatic reintegration
   invites oscillating faults.
4. **Degraded modes are explicit.** With two channels left, a persistent disagreement *cannot be
   attributed*, so the function is declared lost rather than guessing.

```c
#define TOL 1.0f        /* disagreement threshold, from sensor accuracy + skew + noise */
#define PERSIST 5       /* consecutive miscompares before a channel is declared failed */
```

```c
static float mid3(float a, float b, float c) {   /* middle value: one wild input can't drag it */
    if ((a >= b) == (a <= c)) return a;
    if ((b >= a) == (b <= c)) return b;
    return c;
}

// One voting cycle. valid[] carries each channel's own health (BIT, range, freshness).
// Returns 1 if the output is usable, 0 if the function is lost (hold last value, annunciate).
int vote(struct voter *v, const float in[3], const int valid[3]) {
    int idx[3], n = 0;
    for (int i = 0; i < 3; i++)
        if (!v->failed[i] && valid[i]) idx[n++] = i;

    if (n == 3) {
        v->mode = TRIPLEX;
        float m = mid3(in[0], in[1], in[2]);
        for (int i = 0; i < 3; i++) {            /* who disagrees with the consensus? */
            if (fabsf(in[i] - m) > TOL) {
                if (++v->persist[i] >= PERSIST) v->failed[i] = 1;
            } else {
                v->persist[i] = 0;               /* a single spike never accumulates */
            }
        }
        v->output = m;
        return 1;
    }
    if (n == 2) {
        // Two left: average them, but a persistent miscompare can't be attributed to either.
        v->mode = DUPLEX;
        float a = in[idx[0]], b = in[idx[1]];
        if (fabsf(a - b) > TOL) {
            if (++v->duplex_miscompare >= PERSIST) { v->mode = LOST; return 0; }
            return 1;                            /* hold the previous output while unresolved */
        }
        v->duplex_miscompare = 0;
        v->output = 0.5f * (a + b);
        return 1;
    }
    if (n == 1) { v->mode = SIMPLEX; v->output = in[idx[0]]; return 1; }   /* no monitoring left */
    v->mode = LOST;
    return 0;
}
```

The tests drive four scenarios. (1) Agreement within noise keeps triplex mode. (2) A one-sample spike of
1000 on one channel leaves the output at the good value and doesn't fail the channel. (3) A channel stuck
at 50 is **masked from the first sample**, because mid-value select ignores it, and **isolated** after five.
(4) In duplex, agreement gives the average, and a persistent 4-unit split ends in `LOST`.

**Choosing the parameters is the real engineering.** The tolerance must exceed the worst-case
disagreement between *healthy* channels: sensor accuracy, sampling skew between lanes multiplied by the
signal's maximum rate of change, quantisation and noise. Otherwise healthy channels trip (nuisance
failures). It must also be small enough that a failure inside it is harmless to the control loop. The
persistence time must exceed transient durations but stay well below the time a bad value takes to
become dangerous. Both come from analysis and are verified by test.

## Things that break naive voters

- **Skew between channels:** lanes sampling at slightly different instants disagree during fast
  manoeuvres. Fix: synchronise sampling, or widen the tolerance in proportion to rate.
- **Byzantine faults:** a faulty sensor or bus node that sends *different* values to different
  receivers, so each lane votes on different inputs and the lanes then disagree. Tolerating *f* such
  faults takes 3*f* + 1 participants and agreement rounds (Lamport, Shostak and Pease, 1982), or
  hardware designed to prevent them: self-checking pairs, time-triggered buses with guardians.
- **Common-mode inputs:** three channels fed from one pitot probe, or one software bug in all three
  computers, vote perfectly and are all wrong. Voting masks independent faults, not common ones. Use
  dissimilar sensors and analytical redundancy (estimating the value from other physics, such as angle
  of attack from inertial data and airspeed).
- **Monitoring the monitor:** a comparator that has failed silently is a latent fault. Test it with
  periodic injected miscompares or power-up BIT.

## Debug this

*The case: Qantas Flight 72, an Airbus A330, 7 October 2008. One of three air data inertial reference
units (ADIRUs) began producing intermittent spikes in several parameters, including angle of attack
(AOA). The flight-control computers' AOA algorithm rejected spikes by memorising the previous value for
1.2 seconds. The aircraft made two sudden pitch-down manoeuvres, and passengers and crew were injured.*

Diagnosis (after the ATSB investigation, report AO-2008-070): the rejection logic had a timing gap.
A specific pattern, a spike followed by another spike 1.2 seconds later, was accepted as valid data. A
simplified model of that class of flaw: hold the last good value when the input jumps, and at the end of
the hold, accept the current input without re-testing it.

```c
double filter_flawed(struct memo *m, double x) {
    if (m->hold > 0) {
        if (--m->hold == 0) m->last_good = x;      /* flaw: accepted unconditionally */
        return m->last_good;
    }
    if (fabs(x - m->last_good) > THRESH) { m->hold = HOLD; return m->last_good; }
    m->last_good = x;
    return x;
}
```

```text
flawed: spikes 10 samples apart -> max output 2.0 deg
flawed: spikes exactly HOLD apart -> max output 50.0 deg
fixed:  spikes exactly HOLD apart -> max output 2.0 deg
```

Isolated spikes are rejected; a spike that lands exactly when the hold expires passes straight through.
The "fixed" version re-tests the input before accepting it. But a single-source filter has a deeper
limit: it can't tell a genuine rapid change from a fault, so it either passes faults or freezes on real
changes. Robust designs compare against independent sources on every sample, like the voter above.
Lessons for any voter: test **patterns** of faults, not just single faults (timing-based fault-injection
campaigns); never accept a value without re-validating it; and analyse every state of the rejection
logic, including its timers.

## Interview answer

> **"You have three redundant sensors. How do you combine them?"**
> "Mid-value select for the output, because any single failed sensor, however wild, can't pull it
> outside the good pair. Each cycle, I compare each channel with the voted value. A channel outside
> tolerance accumulates a persistence count, and when the count passes a threshold the channel is
> latched as failed. Transient spikes reset the count, so they never cause nuisance trips. The tolerance
> comes from sensor accuracy plus inter-channel skew times maximum rate plus noise, and the persistence
> time from how long a bad value takes to become hazardous. With two channels left I average them, but
> a persistent miscompare can't be attributed, so the function is declared lost, or I bring in
> analytical redundancy to break the tie. I also guard against common-mode inputs and Byzantine sources,
> and test fault patterns, not just single faults: Qantas 72 is the example of a spike pattern defeating
> rejection logic."

## References

- ATSB, *In-flight upset, 154 km west of Learmonth, WA, 7 October 2008, VH-QPA, Airbus A330-303*,
  Aviation Occurrence Investigation AO-2008-070, final report, 2011.
- L. Lamport, R. Shostak, M. Pease, "The Byzantine Generals Problem", *ACM Transactions on Programming
  Languages and Systems* 4(3), 1982.
- D. Briere and P. Traverse, "AIRBUS A320/A330/A340 Electrical Flight Controls: A Family of
  Fault-Tolerant Systems", *FTCS-23*, 1993.
- Y. C. Yeh, "Triple-Triple Redundant 777 Primary Flight Computer", *IEEE Aerospace Applications
  Conference*, 1996.
- K. Driscoll et al., "Byzantine Fault Tolerance, from Theory to Reality", *SAFECOMP*, 2003.
- SAE ARP4761A (common cause analysis) and ARP4754B (independence and FDAL assignment), 2023.
