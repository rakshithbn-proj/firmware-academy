## Why one channel is never enough

A failure condition classified as catastrophic must be shown to be extremely improbable, which in large
transport aircraft means a probability on the order of 10⁻⁹ per flight hour. No single sensor, computer or
actuator is that reliable: typical electronic units fail somewhere around 10⁻⁴ to 10⁻⁵ per hour. Reaching
the target needs **redundancy**, several channels doing the same job, combined so that one failure doesn't
cause the failure condition. Redundancy also has to deal with a harder problem: deciding which channel is
wrong.

## Redundancy architectures

| Architecture | What it can do after one failure | Typical use |
|---|---|---|
| **Simplex** | Nothing: the function is lost or wrong | Non-critical functions |
| **Duplex** (two channels compared) | Detect disagreement, but not which channel is wrong: shut down (fail-passive) | Functions with a safe "off" state or a backup |
| **Command/monitor** (two lanes in one unit) | The monitor lane checks the command lane; on disagreement the unit disconnects itself | Flight control computers, engine controllers |
| **Triplex** (three channels voted) | Mask the failure and continue (fail-operational); after a second failure, fail-passive | Air data, inertial reference, flight controls |
| **Quadruplex** | Fail-operational after two failures | Fly-by-wire in some military and space systems |

**Fail-passive** means the failed function stops acting and the system goes to a safe state, for example
the autopilot disconnecting and handing control to the pilot. **Fail-operational** means the function
keeps working through a failure, which is needed when there is no safe "off", such as flight controls in a
fly-by-wire aircraft without mechanical backup.

Command/monitor is a common building block. Each flight control computer has a command lane that computes
the surface command and a monitor lane that computes the same thing independently. If they disagree
beyond a threshold, the computer removes itself from service, and another computer takes over. Several
such fail-passive computers together make a fail-operational system.

## Voting

A voter combines redundant inputs into one value. Choices:

- **Mid-value select (median)**: with three inputs, take the middle one. One wild value, high or low, is
  never selected. This is the most common choice for analogue signals.
- **Average**: smooth, but one wild channel pulls the output. Usually averaged only after outliers are
  removed.
- **Majority vote (2-out-of-3)** for discrete signals: a switch reported closed by at least two channels
  is treated as closed.

A voter usually has a **monitor** alongside: it compares each channel with the voted value, and a channel
that stays too far away is declared failed and excluded. The voted output masks a bad channel at once; the
monitor removes it permanently, so a second failure later can still be outvoted.

## A triplex voter with monitoring

This voter works on integer sensor counts (fixed point is common in avionics because it is deterministic
and easy to verify). It selects the median of three healthy channels, falls back to two and then one, and
fails a channel after a number of consecutive miscompares.

```c
#define NCH 3

enum vote_status { VOTE_TRIPLEX, VOTE_DUPLEX, VOTE_SIMPLEX, VOTE_INVALID };

struct voter {
    int32_t tolerance;            /* largest normal difference between channels */
    uint8_t persistence;          /* consecutive miscompares before a channel is failed */
    uint8_t miscompares[NCH];
    uint8_t failed[NCH];          /* latched until maintenance resets it */
};

static int32_t mid3(int32_t a, int32_t b, int32_t c)
{
    if (a > b) { int32_t t = a; a = b; b = t; }   /* now a <= b */
    if (b > c) b = c;                             /* b = min(max(a, b), c) */
    return (a > b) ? a : b;                       /* max(min(a, b), that) */
}

static int64_t absdiff(int32_t a, int32_t b)
{
    int64_t d = (int64_t)a - b;
    return d < 0 ? -d : d;
}

/* One voting cycle. in_valid[] is each channel's own validity (e.g. sensor BIT,
 * fresh data); failed[] is the voter's latched verdict. */
enum vote_status vote(struct voter *v, const int32_t in[NCH],
                      const uint8_t in_valid[NCH], int32_t *out)
{
    int idx[NCH], n = 0;
    enum vote_status st;

    for (int i = 0; i < NCH; i++)
        if (in_valid[i] && !v->failed[i])
            idx[n++] = i;

    if (n == 3) {
        *out = mid3(in[idx[0]], in[idx[1]], in[idx[2]]);
        st = VOTE_TRIPLEX;
    } else if (n == 2) {
        if (absdiff(in[idx[0]], in[idx[1]]) > v->tolerance)
            return VOTE_INVALID;      /* two disagree: can't tell which is wrong */
        *out = (int32_t)(((int64_t)in[idx[0]] + in[idx[1]]) / 2);
        st = VOTE_DUPLEX;
    } else if (n == 1) {
        *out = in[idx[0]];
        return VOTE_SIMPLEX;          /* no cross-check left: flag reduced integrity */
    } else {
        return VOTE_INVALID;
    }

    /* Monitor: a channel far from the voted value for long enough is failed. */
    for (int k = 0; k < n; k++) {
        int i = idx[k];
        if (absdiff(in[i], *out) > v->tolerance) {
            if (++v->miscompares[i] >= v->persistence)
                v->failed[i] = 1;
        } else {
            v->miscompares[i] = 0;
        }
    }
    return st;
}
```

With a tolerance of 50 and a persistence of 3, inputs of 1000, 1010 and 5000 give an output of 1010 at
once. Channel 2 is failed on the third consecutive cycle, after which the voter averages the remaining
two. If those two then disagree by more than the tolerance, the output is invalid: with only two channels
there is no way to know which is right, so the function must go to its fail-passive state or switch to a
backup. The differences are computed in 64 bits so that extreme inputs can't overflow.

## Choosing thresholds

The tolerance and persistence are the hardest numbers to get right:

- The **tolerance** must be larger than the normal spread between healthy channels: sensor accuracy,
  calibration differences, quantisation and noise. Channels that sample at slightly different times
  disagree by up to the signal's rate of change multiplied by the sampling skew, and that must be included.
- It must be smaller than an error that would be hazardous if it reached the output.
- The **persistence** filters transients such as a single noisy sample, but adds detection delay. The
  delay must be shorter than the time a wrong value could take to cause harm.

If the two requirements can't both be met, the sensors or the sampling scheme must improve; no choice of
threshold will fix it. Nuisance trips from a tolerance set too tight are a real hazard too: they remove good
channels and erode the redundancy.

## Common-cause failures and dissimilarity

Redundancy only helps against **independent** failures. If one cause can make all channels fail together,
the voter faces three identical wrong values and passes them through. Common causes include:

- the same environmental condition affecting identical sensors, such as all pitot probes icing up at
  once and giving consistent but wrong airspeed;
- the same software bug in every channel, triggered by the same input;
- shared power, shared data sources or a shared location exposed to the same fire or impact;
- the same manufacturing defect in a batch of components.

**Dissimilar redundancy** reduces design-related common causes: different processors, compilers,
languages or development teams for different channels. The Boeing 777's primary flight computers, for
example, used three dissimilar processor types in their lanes. Dissimilarity is expensive, and research on
N-version programming has shown that independently developed programs can still fail on the same inputs,
because the hardest parts of a problem are hard for everyone. It reduces common-cause risk; it doesn't
remove it. Other defences include monitoring against independent sources (comparing airspeed with ground
speed and attitude), physical separation, and segregated power supplies.

## Where to vote

- **Sensor voting**: each computer receives all sensors and votes them, so all computers work from the
  same value.
- **Computer output voting**: the outputs of redundant computers are voted before the actuator, or the
  actuator itself sums the channels (force voting), so one bad command is overpowered.
- **Cross-channel data links** let computers exchange their values, but then a faulty channel could send
  different values to different neighbours. Handling such "Byzantine" faults needs more channels or
  signed messages, and is a reason high-integrity systems design their data exchange very carefully.

## Common mistakes

- **Averaging without excluding outliers**, so one failed sensor drags the output.
- **Thresholds that ignore sampling skew**, causing false miscompares in fast manoeuvres.
- **Unlatched failures**: a channel that fails intermittently keeps re-entering the vote.
- **Treating the duplex case like the triplex case**, picking one of two disagreeing channels instead of
  declaring the output invalid.
- **Redundant channels that share a hidden dependency**, such as a common power bus, data source or
  software library.
