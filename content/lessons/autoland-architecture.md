## The problem

**Emergency autoland:** a single-pilot aircraft, such as a turboprop or light business jet, where the
pilot becomes incapacitated. A passenger presses a button, or the system detects that the pilot is
unresponsive. The aircraft must then choose a suitable airport, fly there while avoiding terrain and
weather, communicate with air traffic control, fly an approach, flare, land, brake to a stop and shut
down the engine, with nobody on board able to help. Garmin's Emergency Autoland, first certified by the
FAA in 2020 for the Piper M600/SLS, showed it can be done. This lesson works through how such an
architecture is reasoned about. It is a teaching design, not any vendor's.

It is the ideal staff-level design exercise because it forces every topic in this track: hazards and
targets, redundancy, common cause, timing budgets, partitioning and verification evidence.

## Why it matters

Avionics, eVTOL, drone and autonomy interviews often use exactly this prompt, or a sibling such as
fly-by-wire, autonomous emergency braking or a robot safety controller. A strong answer doesn't start
with processors. It starts with the operational context and the hazards, because those decide how much
redundancy and assurance you need. The key insight to reach: **conventional autoland can be fail-passive
because a pilot takes over; emergency autoland has no pilot to take over, so it must keep working after a
failure.**

## Step 1: context and functions

Assumptions to state out loud: the aircraft type and its certification basis, the sensors available
(GNSS with SBAS, attitude and heading reference, air data, radar altimeter, weather data), runways
without ground-based landing aids (no ILS needed: GNSS approaches), day and night, and moderate wind
and turbulence.

| Function | Notes |
|---|---|
| Activation and crew-state monitoring | a button; automatic activation after unanswered inactivity or hypoxia checks; easy cancellation by a capable pilot |
| Destination selection | runway length and surface, weather, fuel and range, terrain, approach availability |
| Communication | emergency transponder code, automated radio broadcasts to ATC, passenger information |
| En-route guidance | terrain and weather avoidance, descent planning |
| Approach guidance | GNSS approach (SBAS vertical guidance), stabilised-approach criteria |
| Flare, touchdown, rollout | radar altimeter for height above runway; lateral control on the runway; braking |
| Shutdown | engine shutdown and the safe state after stopping |

## Step 2: functional hazard assessment

Classify each failure condition by its worst credible effect, then derive quantitative targets and
development assurance levels. The classification scheme, the per-flight-hour targets (< 10⁻⁹ for
catastrophic on large aircraft) and how DALs are assigned are explained in
[ARP4754B and ARP4761A: The System Safety Process](/lessons/arp4754a-arp4761#classification-targets-and-dals).
Here they are applied to one function.

| Failure condition | Phase | Classification (typical reasoning) |
|---|---|---|
| Erroneous guidance or control near the ground, undetected | approach, flare | **Catastrophic**: no time or pilot to recover |
| Loss of the function while it is flying the aircraft | any | **Catastrophic**, because there is no pilot; but see the exposure argument below |
| Inadvertent activation with a capable pilot | cruise | Major to hazardous, depending on how easily the pilot can override |
| Selection of an unsuitable runway | planning | Hazardous to catastrophic: needs data integrity (runway database quality per DO-200B) and margins |
| Erroneous radio broadcast | any | Minor to major |

Two consequences follow immediately:

1. **Erroneous output** must be detected and contained within milliseconds. That calls for
   **command/monitor** lanes: a monitor that disengages a lane producing wrong commands.
2. **Loss of function** must also be extremely improbable while flying. That calls for
   **fail-operational** redundancy: the function must survive at least one failure, which a single
   command/monitor pair can't do.

Catastrophic failure conditions lead to Function Development Assurance Level A. As in the ARP lesson,
the level of individual items may be reduced only with a justified independence argument, for example two
independent DAL B channels.

## Step 3: redundancy, quantified

Probability of losing the function during a one-hour emergency flight, with lanes failing independently
at rate λ, compared across architectures (tested program):

```c
// Triplex with 2-out-of-3 voting: survives one failure, lost on the second.
double loss_triplex(double p) { return 3 * p * p * (1 - p) + p * p * p; }

// Dual-dual (two command/monitor pairs, either pair can fly): lost when both pairs have failed.
double loss_dual_dual(double p) { double pair = loss_com_mon(p); return pair * pair; }

// Any architecture with a common-cause fraction beta: CCF in parallel with the independent part.
double with_ccf(double (*arch)(double), double lambda, double t, double beta) {
    double indep = arch(lane_p((1.0 - beta) * lambda, t));
    double ccf = lane_p(beta * lambda, t);
    return 1.0 - (1.0 - indep) * (1.0 - ccf);
}
```

```text
lane rate 1e-04/h: simplex 1.0e-04, com/mon 2.0e-04, triplex 3.0e-08, dual-dual 4.0e-08
lane rate 1e-05/h: simplex 1.0e-05, com/mon 2.0e-05, triplex 3.0e-10, dual-dual 4.0e-10
lane rate 1e-05/h with beta 1%: triplex 1.0e-07, dual-dual 1.0e-07
lane rate 1e-05/h with beta 0.1%: triplex 1.0e-08
```

What the numbers say:

- A **command/monitor pair** is fail-*passive*: safe on first failure, but it loses the function *twice*
  as often as a single lane (2 × 10⁻⁴). Good for a conventional autopilot, useless when no one can take over.
- **Triplex** or **dual-dual** survives one failure. With 10⁻⁵/h lanes, the independent loss
  probability is about 3–4 × 10⁻¹⁰, which meets 10⁻⁹.
- **Common cause wrecks it.** A β of just 1 % gives 10⁻⁷, and even 0.1 % gives 10⁻⁸. Shared power, a
  shared GNSS antenna, the same processor erratum, a common software bug or a single database error
  dominate everything. Closing the argument needs **independence by design**: separate power buses and
  wiring routes, dissimilar sensors (GNSS position cross-checked against inertial and air data;
  a radar altimeter cross-checked against GNSS height and the runway database), dissimilar monitor
  hardware and software, and a common-cause analysis (zonal, particular risks, common mode) to back it.
- **Exposure helps loss of function, but not erroneous output.** The function only flies the aircraft
  after an incapacitation, itself a rare event. The safety assessment can combine the two
  probabilities for "loss of autoland when needed". It cannot do that for an erroneous hard-over
  command while the system is engaged, so the monitors must stay strong regardless.

A plausible logical architecture, then: **two flight computers, each a command/monitor pair (dual-dual)**,
with dissimilar monitor lanes; dual or triple sensors of each type with cross-comparison and voting
(see [Redundancy and Voting Architectures](/lessons/redundancy-and-voting)); servos with independent monitors and clutches, so a
failed servo can be disengaged and a capable pilot can overpower or disconnect; and two power buses.

## Step 4: partitioning and timing budgets

Each flight computer hosts partitions under an ARINC 653-style operating system, so lower-assurance
functions cannot interfere with the flight-critical ones (see [ARINC 653 Partitioning](/lessons/arinc-653-partitioning)):

| Partition | Rate | Assurance | Contents |
|---|---|---|---|
| Inner-loop control | 50 Hz (20 ms) | DAL A | attitude and flight-path control, flare law, command/monitor comparison |
| Guidance | 10 Hz | DAL A | lateral and vertical path tracking, mode logic |
| Planning | 1 Hz | DAL B/C, with independent checks of its outputs | airport and route selection, terrain and weather avoidance |
| Communications, maintenance | background | DAL C/D | ATC broadcasts, logs |

An illustrative 20 ms inner-loop frame budget: 3 ms sensor acquisition and validation; 2 ms cross-lane
exchange and voting; 4 ms control laws; 2 ms monitor comparison; 1 ms output and servo commands;
8 ms (40 %) margin for growth and interference. Sensor-to-servo latency must be analysed end to end
(see [System Architecture: From Requirements to a Defensible Design](/lessons/system-architecture-method)): the flare is a tight closed loop, and extra latency costs phase margin.
With a multicore processor, the timing evidence must cover interference (see [Deterministic Scheduling and WCET](/lessons/deterministic-scheduling-wcet)).

The planner is the interesting assurance problem. Route planning is complex and hard to assure at DAL A.
The common pattern is a **complex planner checked by a simple monitor**: a DAL A partition verifies the
planned path against terrain clearance, runway suitability and performance limits, and rejects it if it
fails. The same "doer–checker" pattern appears in autonomous vehicles and robotics.

## Step 5: modes and failure responses

Mode sequence: *armed → planning → en route → approach → flare → rollout → stopped → shutdown*. Each
mode has entry criteria, such as stabilised-approach checks before committing to land. Each failure has a
defined response: lose one lane, continue on the remaining pair and announce it; lose GNSS on approach,
go around on inertial coasting if possible, then use an alternate approach or runway. The analysis has
to reach the point where *every* sensor, lane, power and data failure maps to a response, and the
untestable ones are argued by analysis.

## Step 6: verification and the evidence a certifier expects

| Evidence | How |
|---|---|
| Safety assessment | FHA, PSSA, SSA with fault trees, FMEA and common-cause analysis (ARP4761A) |
| Development assurance | ARP4754B system process; DO-178C (DAL A: MC/DC structural coverage, independence of verification) for software; DO-254 for complex hardware |
| Performance | Monte Carlo simulation of thousands of approaches and landings across wind, turbulence, sensor errors, weight, centre of gravity and runway conditions, demonstrating touchdown dispersion within limits at the required probability |
| Integration | hardware-in-the-loop with real flight computers, simulated sensors and actuators, and fault injection of every failure mode in the FMEA |
| Flight test | normal and failure cases, flown with safety pilots |
| Data integrity | runway and terrain databases produced under DO-200B data quality processes |

## Debug this

*Scenario: in hardware-in-the-loop fault-injection testing, a single simulated antenna-cable fault
causes both GNSS receivers to lose position on short final. The system reverts to inertial guidance,
but the vertical path error grows beyond the approach limit before touchdown.*

Diagnosis: the "dual" GNSS installation shared a single antenna, so one fault removed both receivers.
This is a common-cause failure that a fault tree assuming two independent receivers would have missed.
The common-mode analysis should have caught it. Fixes: separate antennas with separate cable routes; a
vertical cross-check that blends radar altimeter height with the runway database elevation on final;
an inertial coasting budget that defines how long the approach can continue, with a go-around when it is
exceeded. Then update the fault tree, the common-mode analysis and the fault-injection test list.

## Interview answer

> **"Design an emergency autoland system."**
> "I'd start with context and hazards: no pilot on board to recover, so erroneous guidance near the
> ground and loss of the function while flying are both catastrophic, around 10⁻⁹ per hour for a large
> aircraft, which means DAL A. Erroneous output means command/monitor lanes. Loss of function means
> fail-operational redundancy, because one command/monitor pair is fail-passive and actually loses the
> function twice as often as a single lane. So I'd propose dual-dual flight computers with dissimilar
> monitors, redundant and dissimilar sensors with voting, monitored servos, and two power buses.
> Quantitatively, triplex or dual-dual with 10⁻⁵ per hour lanes gives about 3 × 10⁻¹⁰, but a 1 % common
> cause makes it 10⁻⁷, so independence is the real design problem: separate antennas, power and wiring,
> and dissimilarity. Software is partitioned: a 50 Hz DAL A control partition with a timing budget and
> margin, and a complex planner checked by a simple DAL A monitor. Verification is ARP4761A safety
> analysis, DO-178C and DO-254, Monte Carlo landing dispersion, HIL fault injection and flight test."

## References

- SAE ARP4754B, *Guidelines for Development of Civil Aircraft and Systems*, 2023; SAE ARP4761A,
  *Guidelines for Conducting the Safety Assessment Process*, 2023.
- EASA, *CS-25*, AMC 25.1309 (system design and analysis); FAA, AC 23.1309-1E, *System Safety Analysis
  and Assessment for Part 23 Airplanes*, 2011.
- FAA, AC 120-28D, *Criteria for Approval of Category III Weather Minima for Takeoff, Landing, and
  Rollout* (fail-passive and fail-operational definitions); EASA CS-AWO.
- RTCA DO-178C (software), DO-254 (airborne electronic hardware), DO-200B (aeronautical data
  processing).
- ARINC Specification 653, *Avionics Application Software Standard Interface*.
- Garmin, Emergency Autoland announcements and FAA certification for the Piper M600/SLS, 2020.
