## What E/E architecture means

A vehicle's **electrical/electronic (E/E) architecture** is the plan that says which computers it has,
where they sit, what each one does, how they are connected, and how they get power. It decides the cost
and weight of the wiring harness, how quickly new features can be added, how faults are contained, and how
software is updated. For firmware engineers it decides which ECU your code runs on, what it talks to, and
how many hops lie between a sensor and the actuator it affects.

Vehicle architectures have moved through three broad stages, and many current vehicles mix them.

## Distributed: one function, one ECU

For decades, each new feature brought its own ECU: one for the engine, one for ABS, one for the airbags,
one per door, one for the seats. Premium vehicles reached around a hundred ECUs from dozens of suppliers,
connected by several CAN and LIN buses and a central gateway.

- **Strengths**: each supplier delivers a complete, tested box; a fault rarely spreads beyond one ECU;
  adding a feature doesn't disturb the others.
- **Weaknesses**: many small computers, each with spare capacity no one else can use; a harness with
  several kilometres of wire weighing tens of kilograms, built largely by hand; features that need data
  from many ECUs are hard to build; and updating the vehicle means updating dozens of different software
  stacks.

## Domain architecture

The next step grouped functions by **domain**, each with a more powerful **domain controller**:
powertrain, chassis, body and comfort, infotainment, and ADAS. A central gateway connects the domains, and
an Ethernet backbone often links the domain controllers.

- Functions within a domain can share a computer and data, so fewer ECUs are needed.
- The gateway becomes a security boundary: it decides which messages may pass between domains, for
  example keeping infotainment traffic away from chassis buses.
- But wiring still follows function. A domain controller for the body may need wires to every corner of
  the car, so the harness doesn't shrink much.

## Zonal architecture

A zonal architecture organises the vehicle by **location**. A few **zone controllers** (for example front
left, front right, rear) connect to every sensor, actuator and smaller ECU in their area, whatever the
function. The zones connect over an Ethernet backbone to one or a few **central computers**, which run most
of the vehicle's application software.

```
          [ Central compute (+ redundant unit) ]
             |   Ethernet backbone (1-10 Gbit/s)  |
   +---------+--------+               +-----------+--------+
   | Zone front-left  |---------------| Zone front-right   |
   +--+------+-----+--+               +--+-------+------+--+
      |      |     |                     |       |      |
    lamps  door   radar               wipers  camera  sensors
    (LIN)  (CAN)  (Eth)               (LIN)   (Eth)   (CAN)
```

Zone controllers do three jobs:

- **I/O aggregation**: they read local sensors and drive local actuators, turning them into messages on
  the backbone. Short local wires replace long ones running across the car.
- **Gateway**: they translate between local CAN, LIN or analogue I/O and the Ethernet backbone.
- **Power distribution**: smart high-side switches and electronic fuses (eFuses) replace the fuse box and
  relays. The zone can switch loads on and off from software, measure their current, and cut off a short
  circuit in microseconds, then report it.

The central computers handle application logic for many functions. Combined with service-oriented
communication and over-the-air updates, this is what is meant by the **software-defined vehicle**: features
are added or improved by software updates to a few central computers, instead of new hardware.

## The trade-offs

| Question | Distributed | Domain | Zonal + central compute |
|---|---|---|---|
| Number of ECUs | Many | Fewer | Fewest application ECUs, plus zone controllers |
| Harness length and weight | Highest | High | Lowest |
| Hops from sensor to logic | Often one bus | One or two | Usually two or more (zone, backbone, central) |
| Fault containment | Natural: separate boxes | Per domain | Must be designed: partitioning, redundancy |
| Software updates | Many ECUs, many suppliers | Fewer | Mostly a few central computers |
| Supplier model | Black boxes | Domain suppliers | Car maker owns more software; zone hardware is simpler |

## Latency: counting the hops

Moving logic to a central computer adds hops between sensor and actuator. Consider a wheel-speed
signal measured by a sensor ECU, sent to the front-left zone on CAN, forwarded over the Ethernet backbone
to the central computer, and a response sent back the same way. Frame times can be calculated; processing
times are budgets the design must meet:

| Step | Basis | Time |
|---|---|---|
| CAN frame, 8 data bytes, 500 kbit/s | 111 bits plus up to 24 stuff bits = 135 bits × 2 µs | ≤ 270 µs |
| Waiting for a frame already being sent (CAN can't preempt it), with no higher-priority frames queued | Same frame length | ≤ 270 µs |
| Zone controller gateway processing | Design budget (example) | 200 µs |
| Ethernet, 1 Gbit/s, max-size frame, per store-and-forward hop | 1538 bytes on the wire = 12 304 bits | ≈ 12 µs |
| Waiting behind one max-size frame on each port | Same | ≈ 12 µs per hop |
| Central computer: receive, compute, send | Design budget (example) | 2 ms |

The return path costs about as much again, so a few milliseconds round trip is realistic. That is fine
for a comfort or energy-management function, and also for ADAS planning at 10–20 Hz. It is too slow for
closing a fast control loop. That is why inner loops such as motor current control, ABS valve control or
airbag firing stay in the ECU next to the actuator, and the central computer sends set-points or
decisions. Without priorities, a 1 Gbit/s backbone carrying camera streams or software downloads can add
far more queuing than the table shows, which is why zonal backbones use VLAN priorities and TSN
scheduling (see the Automotive Ethernet lesson).

## Designing for faults

Consolidation concentrates risk: if one central computer runs steering, braking assistance and lights,
its failure matters far more than the failure of a door ECU. A zonal design must deal with that
explicitly:

- **Redundant compute and power** for functions that must keep working after a fault (fail-operational),
  such as automated driving: two computers, two power supplies, and two communication paths to the
  actuators.
- **Degraded modes in the zones**: if the backbone or central computer is lost, the zone controller keeps
  essential local functions working, such as low beams and hazard lights.
- **Partitioning** on the central computer: hypervisors, separate cores or safety islands, and freedom
  from interference between software of different ASILs (see the ISO 26262 lesson).
- **Power path protection**: eFuses isolate a short circuit to one load, and dual-fed zones keep running if
  one supply line fails.

## Where firmware engineers fit

- Zone controllers are microcontroller-based, often running AUTOSAR Classic, with demanding I/O and power
  switching firmware: diagnosing open loads and shorts, managing inrush current, and recovering from
  overcurrent trips.
- Central computers are application processors running AUTOSAR Adaptive, Linux, QNX or hypervisors, often
  with a microcontroller-class safety island on the same chip.
- Gateway functions need routing tables, firewalling, and timing analysis across the whole path.
- Everything must support over-the-air updates and secure communication.

## Common mistakes

- **Counting only the network's raw bandwidth**, not queuing behind lower-priority traffic or the
  processing time in each gateway.
- **Putting a hard real-time loop on the central computer** because "it has plenty of capacity", without
  a worst-case latency analysis.
- **Losing a whole zone's safety functions** when the backbone fails, because the zone controller was
  designed as a pure I/O gateway with no local fallback.
- **Assuming consolidation removes the need for redundancy**: fewer, larger computers make redundancy more
  important, not less.

## References

- ISO 26262-9:2018, *Road vehicles — Functional safety — Part 9: ASIL-oriented and safety-oriented analyses* (ASIL decomposition and dependent-failure analysis, used when consolidating functions).
- IEEE 802.3cg-2019, *10 Mb/s single-pair Ethernet* (10BASE-T1S multidrop, the usual zone-to-edge link).
- IEEE 802.1Q-2022, *Bridges and Bridged Networks* (traffic classes, credit-based and scheduled shaping for backbone latency).
- AUTOSAR, *Explanation of Adaptive Platform Design* (AUTOSAR_EXP_PlatformDesign), on central and zone computers.
