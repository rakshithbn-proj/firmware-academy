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
possible.

```c
/* runs every 10 ms */
temp = filtered_max_hotspot();
err  = TARGET_C - temp;               /* target a few degrees below the hard limit */
integ = clamp(integ + KI * err, -LIM, LIM);   /* anti-windup */
power_budget = clamp(base + KP * err + integ, P_MIN, P_MAX);
apply_power_budget(power_budget);     /* power-capping loop picks the OPP */
```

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

## References

- Linux kernel `Documentation/driver-api/thermal/power_allocator.rst` (a PID-based thermal governor with power budgets).
- Linux kernel `Documentation/gpu/amdgpu/thermal.rst` (GPU power, clock and temperature controls exposed by firmware).
- S. Kaxiras and M. Martonosi, *Computer Architecture Techniques for Power-Efficiency* (Morgan & Claypool, 2008).
