## What the interviewer is really assessing

An embedded system-design round ("design a smart thermostat", "design the firmware for a drone's flight
controller", "design OTA updates for a fleet") is less about one right answer than about watching you
**engineer**:

- Do you **clarify** before you build?
- Do you reason with **numbers** (power, bandwidth, latency, memory, cost)?
- Can you present a **coherent architecture** and **justify trade-offs**?
- Do you think about **failure**, **testing** and **production**, the things that separate seniors from
  juniors?

## A repeatable structure (45-minute round)

| Phase | Time | What you do |
|---|---|---|
| 1. Clarify | 5–7 min | Users, functions, environment, volumes, constraints. Write the assumptions down. |
| 2. Budgets | 3–5 min | Quick numbers: data rates, storage, power, latency, BOM targets. |
| 3. Architecture | 10–12 min | Block diagram (hardware and software), MCU/SoC choice, RTOS or not, partitioning. |
| 4. Data flow and interfaces | 8–10 min | Walk one request or sample end to end; define protocols and formats. |
| 5. Deep dive | 5–8 min | The interviewer picks one part, or you pick the riskiest. |
| 6. Failure, test, production | 5–7 min | Fault handling, safe state, updates, manufacturing, verification. |
| 7. Wrap up | 1–2 min | Summarise decisions, open risks and what you'd do next. |

Say the plan out loud at the start: *"I'll clarify requirements, do a few budgets, sketch the
architecture, then go deep and finish with failure modes and testing. Stop me anywhere."*

## 1. Clarify: questions worth asking

- **Function**: what must it do, and what is explicitly out of scope?
- **Scale**: one prototype or a million units? (This changes BOM, provisioning and update strategy.)
- **Power**: mains, battery (what capacity, what lifetime?), energy harvesting?
- **Environment**: temperature, vibration, ingress, EMC, safety or certification (IEC 61508, ISO 26262,
  DO-178C, medical)?
- **Connectivity**: what, how often, and what happens offline?
- **Timing**: hard real-time loops? Latency targets?
- **Security**: what's the threat model; who might attack it and why?

Pick reasonable answers yourself when the interviewer says "you decide", and **state them**.

## 2. Budgets: the senior signal

A few lines of arithmetic change the conversation:

- *"Two years on 2,000 mAh is about 114 µA average, so the radio and the sensors must be off almost all
  the time, and the sleep current dominates."*
- *"1080p30 NV12 is about 93 MB/s per copy; we can't afford extra copies, so the pipeline must share
  buffers."*
- *"20 messages of 8 bytes every 10 ms at 500 kbit/s is about 54% CAN bus load. Too high, so CAN FD or a
  second bus."*

## 3–4. Architecture and data flow

Draw **boxes and arrows**: sensors, MCU/SoC, memory, radio, power tree, and the software layers
(drivers, middleware, application, bootloader). Then trace one piece of data through it. Name the
**interfaces** (SPI at 10 MHz, DMA into a ring buffer, MQTT over TLS) and the **concurrency model**
(super-loop, event-driven, RTOS tasks with priorities). For every big choice, name an alternative and
why you didn't pick it.

## 6. Failure modes: where seniors shine

Walk through a short fault list and the reaction to each:

- Power loss mid-write → journaling or a CRC per record, A/B images.
- Hung peripheral or task → watchdog, bus recovery, timeouts.
- Bad firmware update → signed images, test boot, automatic rollback.
- Sensor garbage → range and rate checks, redundancy, a defined safe state.
- Field debugging → logs, crash dumps, counters, remote diagnostics.

Then **testing**: unit tests on the host, HIL rigs, fault injection, environmental tests, and production
test (calibration, programming, key provisioning).

## Common mistakes

- Jumping to an MCU part number in the first minute.
- Designing for features nobody asked for while skipping power or failure handling.
- Never quantifying anything.
- Monologuing: check in with the interviewer every few minutes, and follow their hints.
- Ignoring updates, provisioning and manufacturing, which are where real products hurt.

## Practise it

Use the **System Design Studio** (Practice → Design Studio). Each scenario has 5-, 15-, 45- and
60-minute formats with this structure, reference points to compare against, and a self-assessment
rubric. Do one scenario at 15 minutes, then repeat it at 45 a few days later.

**Going deeper:** the full method, with verifiable requirements, closing budgets, trade studies and traceability, is in [System Architecture: From Requirements to a Defensible Design](/lessons/system-architecture-method).

## References

- E. White, *Making Embedded Systems*, 2nd edition (O'Reilly, 2024).
- J. D. C. Little, "A Proof for the Queuing Formula: L = λW", *Operations Research* 9(3), 1961 (the budget arithmetic behind buffers and queues).
