## Hazards without a fault

ISO 26262 deals with **malfunctions**: a transistor fails, a bit flips, a software bug makes a function
behave other than specified. Now consider an emergency braking system whose camera is dazzled by a low sun
and misses a pedestrian, or whose radar reports an overhead sign as an obstacle and brakes hard on an
empty motorway. Nothing has failed. Every component works exactly as designed. The design itself was not
good enough for that situation.

**SOTIF**, the safety of the intended functionality, covers this gap. ISO 21448 (published as a full
standard in 2022, after an earlier publicly available specification) defines it as the absence of
unreasonable risk due to hazards caused by **functional insufficiencies** of the intended functionality,
or by reasonably foreseeable misuse by people.

| | ISO 26262 | ISO 21448 (SOTIF) |
|---|---|---|
| Cause of hazard | Faults in E/E hardware or software (systematic or random) | The specified behaviour is insufficient in some situations, or people misuse it |
| Typical example | Watchdog misses a stuck task; RAM bit flip corrupts a torque request | Classifier misses an unusual pedestrian; driver trusts a lane-keeping system on a road it can't handle |
| Main tools | Safety mechanisms, diagnostic coverage, ASIL processes | Better sensing and algorithms, a narrower operational domain, scenario-based verification and validation |

The two are used together. A perception system must be protected against faults (ISO 26262), and its
intended behaviour must be good enough in the conditions it will meet (ISO 21448). SOTIF matters most for
systems that sense and interpret the environment: ADAS and automated driving.

## Functional insufficiencies and triggering conditions

SOTIF distinguishes two kinds of functional insufficiency:

- **Insufficiencies of specification**: the requirements don't cover a situation, or cover it wrongly.
  Nobody specified what the system should do when a lorry is carrying another car on its trailer.
- **Performance insufficiencies**: the requirements are right, but a sensor, algorithm or actuator can't
  meet them in some conditions. The camera's dynamic range can't handle a tunnel exit at noon.

A **triggering condition** is a specific condition of a scenario that causes a functional insufficiency
to lead to hazardous behaviour. Examples for a camera-and-radar emergency braking function:

| Triggering condition | Insufficiency | Possible hazardous behaviour |
|---|---|---|
| Low sun directly ahead | Camera saturates | Missed pedestrian, no braking |
| Metal bridge joint or manhole cover | Radar return looks like a stationary object | Phantom braking at speed |
| Heavy rain or spray | Reduced radar and camera range | Braking too late |
| Pedestrian partly hidden by a parked van | Late detection | Braking too late |
| Driver expects the system to stop for every object | Misuse beyond the system's design | Collision with an object the system was never meant to detect |

Finding triggering conditions is the core analysis work. Sources include sensor physics and datasheets,
previous systems' field data, test drives, simulation, expert brainstorming and systematic methods
adapted from hazard analysis.

## The four areas of scenarios

SOTIF sorts all scenarios a system can meet into four areas:

```
                 known                   unknown
          +---------------------+---------------------+
  safe    | 1: known safe       | 4: unknown safe     |
          +---------------------+---------------------+
  unsafe  | 2: known unsafe     | 3: unknown unsafe   |
          +---------------------+---------------------+
```

The goal is to shrink areas 2 and 3:

- **Area 2 to area 1**: for each known unsafe scenario, change the design (better sensor, new algorithm,
  extra plausibility check), restrict the function (don't operate in that condition, hand over to the
  driver), or show the residual risk is acceptable. Then **verify** that the measure works.
- **Area 3 to area 2**: discover unknown unsafe scenarios through exploration: large-scale testing,
  simulation with varied parameters, and field monitoring. Then treat them as known.

You can never prove area 3 is empty. Instead, you show that the residual risk from unknown scenarios is
below an **acceptance criterion**, through validation evidence.

## Acceptance criteria and validation targets

An acceptance criterion states how much residual risk is acceptable, often by comparison with human
drivers or with the system being replaced: for example, "the function shall cause fewer hazardous
braking events per kilometre than a defined reference". From it, engineers derive **validation targets**:
how much testing, and of what kind, provides enough confidence.

The numbers grow quickly. Suppose the target is fewer than 1 hazardous event per 10⁷ km, demonstrated
with 95 % confidence, assuming events occur randomly at a constant rate (a Poisson process). With zero
events observed, you must drive enough distance that 0 events would be unlikely if the true rate were at
the limit:

| Events observed | Distance needed (95 % confidence, rate < 1 per 10⁷ km) |
|---|---|
| 0 | 3.0 × 10⁷ km (from −ln 0.05 ≈ 3.0) |
| 1 | 4.7 × 10⁷ km |
| 2 | 6.3 × 10⁷ km |

Tens of millions of kilometres, repeated after every significant software change, isn't feasible by
driving alone. That is why SOTIF validation combines several kinds of evidence:

- **Scenario-based testing**: concentrating test effort on the scenarios and triggering conditions that
  matter, instead of random kilometres.
- **Simulation**: varying weather, lighting, object types and traffic over millions of runs, with the
  simulation models themselves validated against real sensor data.
- **Hardware-in-the-loop and proving ground tests** for specific, repeatable scenarios.
- **Recorded data replay** and **shadow mode**, where new software runs alongside the production function
  in customer vehicles and its decisions are logged and compared, without acting.
- **Field monitoring** after release, feeding newly discovered triggering conditions back into
  development.

## Verifying perception systems

Perception is where most SOTIF work happens, because sensors and machine-learned models have
performance limits that are hard to specify. Practices include:

- **Characterising sensors** in the conditions of the operational design domain (ODD): range,
  field of view, resolution, and degradation in rain, fog, snow, dirt and glare.
- **Data set coverage**: checking that training and test data represent the ODD (times of day, weather,
  regions, road types, object classes, unusual cases) and that test data is kept separate from training
  data.
- **Measuring per-scenario performance**, not just averages: a detector with 99 % recall overall may be
  far worse for children, wheelchairs or people at night.
- **Redundancy and diversity**: combining sensors with different physics (camera, radar, lidar) so that
  a triggering condition for one is unlikely to affect the others.
- **Self-monitoring**: detecting when the system is outside its competence, such as a blocked sensor or
  low detection confidence, and degrading or handing over.

For machine-learned components, ISO/PAS 8800 (safety and artificial intelligence in road vehicles)
complements ISO 21448 and ISO 26262.

## Firmware's part

SOTIF is mostly a system and algorithm discipline, but firmware engineers implement many of the measures:
sensor blockage and degradation detection, plausibility checks between sensors, logic that limits or
switches off a function outside its ODD (speed range, detected weather, road type), driver monitoring and
handover requests, and data recording for field monitoring. Those measures need requirements, tests and
traceability just like ISO 26262 safety mechanisms.

## Common mistakes

- **Treating SOTIF as a test campaign at the end** instead of an analysis that shapes the design and the
  ODD from the start.
- **Arguing safety from total kilometres driven**, without showing which scenarios and triggering
  conditions those kilometres covered.
- **Averages that hide weak spots**: good overall detection rates that conceal poor performance for a
  specific class of road user or condition.
- **Ignoring foreseeable misuse**, such as drivers relying on a Level 2 assistance system as if it were
  automated driving.
- **No field monitoring loop**, so triggering conditions discovered by customers never reach the
  development team.

## References

- ISO 21448:2022, *Road vehicles — Safety of the intended functionality*.
- ISO 34502:2022, *Road vehicles — Test scenarios for automated driving systems — Scenario based safety evaluation framework*.
- UL 4600, *Standard for Evaluation of Autonomous Products*, 3rd edition (2023).
