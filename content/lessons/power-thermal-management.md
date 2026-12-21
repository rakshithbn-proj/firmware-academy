## Where the power goes

Chip power has two parts:

- **Dynamic power** `P_dyn ≈ α · C · V² · f`: switching activity × capacitance × voltage squared ×
  frequency.
- **Static (leakage) power**: current flowing even when idle. It grows steeply with **voltage and
  temperature**, which is a feedback loop: hotter → leakier → hotter.

Because of the `V²` term, lowering voltage is the strongest lever. But a circuit needs enough voltage to
meet timing at a given frequency.

## DVFS and the V-F curve

**Dynamic voltage and frequency scaling** moves a power domain between **operating performance points**
(OPPs), pairs of (frequency, minimum safe voltage):

```
f (MHz)   V (mV)
 400      650
 800      720
1200      800
1600      900   ← each step up costs disproportionately more power
```

Using `P_dyn ∝ V² · f` on that table, relative to the 400 MHz point:

| OPP | Dynamic power | Energy per operation (∝ V²) |
|---|---|---|
| 400 MHz, 650 mV | 1.00× | 1.00× |
| 800 MHz, 720 mV | 2.45× | 1.23× |
| 1200 MHz, 800 mV | 4.54× | 1.51× |
| 1600 MHz, 900 mV | 7.67× | 1.92× |

The top step buys 33 % more frequency for 69 % more dynamic power, and every operation at 1600 MHz
costs 1.9 times the energy of the same operation at 400 MHz. That is why sustained workloads run best
in the middle of the curve, and why "race to idle" only wins when leakage during the slower run costs
more than the extra switching energy of the fast one.

Silicon varies, so manufacturers characterise each part (**binning**) and fuse per-chip voltage offsets
or curves. Firmware reads these at boot and builds the actual table.

**The transition order matters**:

- Going **up**: raise the voltage first, wait until the regulator settles, *then* raise the frequency.
- Going **down**: lower the frequency first, *then* the voltage.

If you reverse either, the logic briefly runs too fast for its voltage: timing failures, silent data
corruption, hangs. Voltage transitions take tens to hundreds of microseconds (regulator slew), so
policies avoid changing OPPs every millisecond.

## Clock and power gating

- **Clock gating** stops the clock to idle logic. Nearly free, fast (cycles), and it removes dynamic power
  only.
- **Power gating** switches the supply off with power switches (header/footer transistors). It also
  removes leakage, but at a cost:
  - **Entry/exit latency**: state must be saved (or kept in retention flops), then on wake the domain
    must power up, wait for the rails to stabilise, release resets and restore state. Microseconds to
    milliseconds.
  - **Rush current**: switches are turned on in stages to limit inrush.
  - **Energy break-even time**: gating only saves energy if the idle period is longer than the time it
    takes to recoup the transition energy. Policies use idle prediction and hysteresis to avoid flapping.

## Telemetry

Control is only as good as its sensors:

- **Temperature**: on-die thermal diodes or ring oscillators at hotspots, filtered (several samples,
  rate-of-change limits).
- **Power and current**: board-level current monitors on the input rails, plus on-die activity-based
  power estimation for fast reaction.
- **Voltage** droop detectors and per-domain activity counters.

Firmware exports these through shared memory to the driver and tools, and logs limit events, because
"why did my clocks drop?" is the most common question users ask.

## A thermal control loop

Goal: keep the junction temperature below the limit (say 95 °C) while delivering as much performance as
possible. A common structure is a PI controller whose output is a **power budget**, which a faster
power-capping loop then enforces by choosing the OPP.

### Simulated: the integrator that remembers being idle

The program below runs a PI loop every 10 ms against a first-order thermal model (0.5 °C/W to a 40 °C
ambient, 2 J/°C, so a 1 s time constant). The workload wants 150 W for 5 s, idles at 20 W for 3 s, then
wants 150 W again. Compiled with GCC and run on the host (with AddressSanitizer and UBSan):

```c
/* Host simulation of a PI power-budget loop on a first-order thermal model. */
#include <stdio.h>

#define DT       0.01      /* 10 ms loop period, s                        */
#define R_TH     0.5       /* junction-to-ambient thermal resistance, C/W */
#define C_TH     2.0       /* thermal capacitance, J/C  (tau = 1 s)       */
#define T_AMB    40.0
#define TARGET   90.0      /* a few degrees below a 95 C hard limit       */
#define P_MIN    10.0
#define P_MAX    200.0
#define KP       4.0       /* W per C                                     */
#define KI       0.5       /* W per C per step                            */

static double clamp(double v, double lo, double hi) { return v < lo ? lo : v > hi ? hi : v; }

/* Workload: wants 150 W for 5 s, idles (20 W) for 3 s, then wants 150 W again. */
static double demand(double t) { return (t < 5.0 || t >= 8.0) ? 150.0 : 20.0; }

static void run(int anti_windup)
{
    double T = T_AMB, integ = 0, peak2 = 0, peak1 = 0;
    for (int k = 0; k < 1200; k++) {
        double t = k * DT;
        double err = TARGET - T;
        double budget = clamp(100.0 + KP * err + integ, P_MIN, P_MAX);
        double p = demand(t) < budget ? demand(t) : budget;      /* power capping */
        int limiting = demand(t) >= budget;                      /* is the cap actually in force? */
        int saturated = budget <= P_MIN || budget >= P_MAX;
        if (!anti_windup || (limiting && !saturated))            /* conditional integration */
            integ += KI * err;
        T += DT * (p - (T - T_AMB) / R_TH) / C_TH;
        if (t < 5.0 && T > peak1) peak1 = T;
        if (t >= 8.0 && T > peak2) peak2 = T;
    }
    printf("anti-windup %-3s: peak %.1f C in the first burst, %.1f C in the second\n",
           anti_windup ? "on" : "off", peak1, peak2);
}

int main(void) { run(0); run(1); return 0; }
```

```text
anti-windup off: peak 110.1 C in the first burst, 113.9 C in the second
anti-windup on : peak 93.2 C in the first burst, 93.2 C in the second
```

Without anti-windup, the loop fails twice. During the first heat-up the integrator accumulates while
the budget is pinned at its maximum. During the idle period the chip cools to near ambient, the
error is large and positive, and the integrator keeps growing, although the cap is not limiting
anything: the workload only wants 20 W. When the load returns, that stored integral grants a budget far
above what the thermals allow, and the junction overshoots the 95 °C limit by almost 19 °C before the
loop recovers. In a real system the hardware thermal trip would fire.

The fix is **conditional integration**: integrate only while the controller is actually in control,
that is, while the cap is limiting the workload and the output is not saturated. Clamping the
integrator alone (the textbook anti-windup) helps less here, because the windup happens while the
output is not saturated at all, only irrelevant.

Design points:

- **Layered limits**: a fast power-capping loop (sub-millisecond to milliseconds) handles electrical
  limits; a slower thermal loop (tens to hundreds of milliseconds) sets its budget; an independent
  **hardware thermal trip** shuts down or clamps clocks if everything else fails. Firmware never
  replaces that last line of defence.
- **Hysteresis** and rate limits prevent oscillation between OPPs.
- **Fail safe**: if a sensor fails or reads implausibly, assume hot and drop to a conservative OPP.
- **Fan control** (on boards with fans) adds another, slower actuator with acoustic limits.

## Trade-offs to discuss in reviews

- Race-to-idle (run fast, then gate) vs. run slow and steady: which wins depends on leakage and gating
  costs.
- Short boost above sustainable power, limited by thermal mass and current limits (time-windowed
  power limits).
- Response time vs. stability of each loop. Measure with step workloads, not averages.

## Debug this

> Users report that a GPU's clock "flickers" between 1200 and 1600 MHz about five times a second
> under a steady load, and performance is lower than at a fixed 1200 MHz.

1. **Plot the telemetry, not the average.** Log the hotspot temperature, power budget, chosen OPP and
   measured power every loop iteration for a few seconds. The OPP square wave lines up with a
   temperature ripple of about 2 °C around the target.
2. **Measure the delay around the loop.** The temperature filter averages 8 samples at 10 ms (an
   80 ms lag), the OPP change takes 0.2 ms, and the die responds within milliseconds. A loop with a
   high proportional gain and a lag that large tends to oscillate with a period of a few times the
   lag: here about 200 ms, matching the five transitions a second users see.
3. **Why it is slower than a fixed clock.** Each transition stalls the domain while the PLL relocks,
   and the high OPP's extra power heats the die for little extra work.
4. **Fix:** cut the proportional gain or the filter lag (a shorter filter, or a faster per-hotspot
   sensor), add hysteresis so the OPP only changes when the budget crosses a threshold by a margin,
   and rate-limit OPP changes. Verify with a step-load test: one overshoot, settling, then a flat line.

## Interview answer

> **"How would you design the thermal management firmware for a GPU?"**
>
> Start from the physics: dynamic power goes as V² · f and leakage rises with voltage and
> temperature, so DVFS along a characterised V-F curve is the main lever, with voltage raised before
> frequency and lowered after it. I layer the control: an independent hardware trip as the last line
> of defence, a fast power-capping loop for electrical limits, and a slower thermal loop, usually PI,
> that sets the power budget from filtered hotspot sensors. The things that go wrong are integrator
> windup, so I integrate only while the cap is limiting, oscillation from too much gain or sensor lag,
> so hysteresis and rate limits, and sensor failure, so implausible readings drop to a safe OPP. I tune
> with step-load tests and keep telemetry, because "why did my clock drop?" needs an answer from logs.


## References

- Linux kernel `Documentation/driver-api/thermal/power_allocator.rst` (a PID-based thermal governor with power budgets).
- Linux kernel `Documentation/gpu/amdgpu/thermal.rst` (GPU power, clock and temperature controls exposed by firmware).
- S. Kaxiras and M. Martonosi, *Computer Architecture Techniques for Power-Efficiency* (Morgan & Claypool, 2008).