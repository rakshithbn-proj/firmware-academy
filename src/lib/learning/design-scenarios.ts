// Hand-written System Design Studio scenarios. Each section's keyPoints are the reference
// checklist revealed after submission; they double as the self-assessment rubric.
import type { Scenario } from "./design";

export const scenarios: Scenario[] = [
  {
    slug: "battery-data-logger",
    title: "Battery-powered environmental data logger",
    track: "embedded-c",
    level: "mid",
    brief:
      "Design the firmware and electronics architecture for an outdoor logger that samples temperature, humidity, pressure and soil moisture, stores a year of data locally and uploads it over LoRaWAN once a day. It must run for two years on two AA cells.",
    givens: [
      "Sample all four sensors every 10 minutes; a field technician can also read data over BLE on demand.",
      "Two alkaline AA cells (≈2500 mAh at 3.0 V nominal, falling to ≈2.0 V at end of life).",
      "−20 °C to +60 °C, no maintenance visits planned in the two years.",
      "Budget: under $25 BOM at 5k units/year.",
    ],
    sections: {
      requirements: {
        prompts: [
          "What is the average current budget that two years on 2500 mAh implies?",
          "How much data per year, and what happens when storage or the uplink fails?",
          "Which requirements are hard (lifetime, data integrity) and which are negotiable?",
        ],
        keyPoints: [
          "Derives the current budget: 2500 mAh / 17,520 h ≈ 140 µA average, with derating for cold and self-discharge (target well under ~100 µA)",
          "Sizes storage: 4 sensors × 144 samples/day × ~2–4 bytes ≈ 1–2 KB/day, ≈ 0.5 MB/year plus timestamps and CRCs",
          "States data-integrity and gap behaviour: no silent loss, buffered retries when LoRaWAN is unavailable",
        ],
      },
      architecture: {
        prompts: [
          "Which MCU class and radio(s)? Bare-metal super-loop, event-driven, or RTOS?",
          "How does the system spend >99.9% of its time?",
          "Where do sensor power, the RTC and the radios sit in the power tree?",
        ],
        keyPoints: [
          "Low-power MCU (e.g. Cortex-M0+/M4 with µA-class STOP mode and RTC) and a LoRa transceiver; BLE either integrated or a separate low-power SoC",
          "Event-driven design: RTC alarm wakes, sensors are powered via load switches only while measuring, then back to deep sleep",
          "Duty-cycle estimate: sleep current dominates — itemises sleep, sampling, flash writes and daily uplink in µAh/day",
          "External SPI NOR flash (or MCU flash) with a log-structured format; a buck/boost or LDO choice justified by the battery's 3.0→2.0 V range",
        ],
      },
      interfaces: {
        prompts: [
          "How do samples flow from sensor to flash to the uplink?",
          "What is the on-flash record format, and how is the read pointer persisted?",
          "How does a BLE download coexist with the scheduled sampling?",
        ],
        keyPoints: [
          "Append-only log of fixed-size records (timestamp, values, sequence number, CRC) in erase-block-aligned pages",
          "Upload cursor stored separately with wear-aware updates; uplink acknowledged before records are marked sent",
          "LoRaWAN payload packing (delta/compact encoding) to respect duty-cycle and airtime limits",
          "BLE session is time-boxed and lower priority than the sampling deadline",
        ],
      },
      failure: {
        prompts: [
          "What if power drops in the middle of a flash write?",
          "A sensor hangs the I²C bus — what happens?",
          "How do you detect and report a dying battery?",
        ],
        keyPoints: [
          "Power-fail-safe writes: CRC per record, scan to the last valid record on boot, never erase the only copy of metadata",
          "Hardware watchdog plus I²C bus recovery (clock out stuck SDA) and per-sensor timeouts so one sensor cannot stop logging",
          "Brown-out detection and battery-voltage telemetry measured under load; graceful degradation (stop BLE, slow uplink) before shutdown",
        ],
      },
      verification: {
        prompts: ["How do you prove a two-year battery life without waiting two years?", "What would you automate in CI?"],
        keyPoints: [
          "Current profiling with a power analyser over full sample/uplink cycles, then extrapolation with temperature derating",
          "Power-cut fuzzing of the flash log (randomised resets during writes) and host-side unit tests of the log format",
          "Environmental chamber tests at −20/+60 °C including radio range and sensor accuracy",
        ],
      },
      production: {
        prompts: ["How are devices provisioned with LoRaWAN keys?", "How do you fix a bug in the field?"],
        keyPoints: [
          "Per-device keys injected at end-of-line test, never in the firmware image; device EUI tied to serial number",
          "Firmware update strategy acknowledges LoRaWAN's tiny bandwidth: BLE-based update by technician, or FUOTA with a dual-bank bootloader",
          "Production test: sensor calibration check, sleep-current measurement as a pass/fail gate",
        ],
      },
    },
  },
  {
    slug: "bldc-motor-controller",
    title: "BLDC motor controller with CAN interface",
    track: "arm-soc",
    level: "senior",
    brief:
      "Design the controller for a 48 V, 1 kW brushless motor used in a light electric vehicle. It runs field-oriented control, takes torque commands over CAN, and must shut down safely on overcurrent, overtemperature or loss of communication.",
    givens: [
      "20 kHz PWM, FOC current loop at 20 kHz, speed loop at 1 kHz.",
      "Commands arrive every 10 ms on CAN FD at 500 kbit/s nominal / 2 Mbit/s data.",
      "Overcurrent must cut the bridge within 2 µs; loss of commands for 100 ms must bring torque to zero.",
      "Hall sensors plus an optional encoder.",
    ],
    sections: {
      requirements: {
        prompts: [
          "Which requirements are timing-critical, and which are safety-critical?",
          "What is the cycle budget of the current loop at 20 kHz?",
          "What must happen on each fault, and who decides?",
        ],
        keyPoints: [
          "Identifies the hard-real-time chain: ADC sample → Clarke/Park → PI → inverse Park → SVM → PWM update within one 50 µs period",
          "Separates protection that must be in hardware (2 µs overcurrent) from software supervision (100 ms comm timeout)",
          "Defines a safe state (all switches off or active short circuit, chosen by speed) and fault latching/reset policy",
        ],
      },
      architecture: {
        prompts: [
          "Which MCU features matter for motor control?",
          "How is work split between interrupts, the main loop and any RTOS?",
          "Where does the overcurrent protection actually act?",
        ],
        keyPoints: [
          "Motor-control MCU (Cortex-M4F/M7 or similar) with FPU, complementary PWM timers with dead-time, synchronised ADC triggering and a PWM break input",
          "Current loop in the ADC end-of-conversion ISR at the highest priority; speed loop and CAN handling at lower priorities or in an RTOS task",
          "Comparator-driven hardware break input disables the PWM outputs without CPU involvement",
          "Gate driver with its own desaturation/UVLO protection; isolated or level-shifted as the topology requires",
        ],
      },
      interfaces: {
        prompts: ["What goes into the CAN message set?", "How do the control loops share data safely?"],
        keyPoints: [
          "CAN messages with counters and CRC/checksums (end-to-end protection) for commands, plus periodic status/telemetry and fault frames",
          "Lock-free handover between loops (double buffering or single-word atomic writes), no blocking calls inside the current-loop ISR",
          "ADC sampling aligned to the PWM centre to avoid switching noise; DMA moves results",
        ],
      },
      failure: {
        prompts: ["List the fault classes and the detection for each.", "What if the firmware itself hangs?"],
        keyPoints: [
          "Fault table: overcurrent (HW break), overvoltage/undervoltage on the DC bus, overtemperature (NTC on FETs and motor), Hall/encoder plausibility, CAN timeout",
          "Independent windowed watchdog; a stuck ISR or runaway loop drives the safe state",
          "Torque ramp-down on comm loss rather than an abrupt stop where that is safer; regen limiting when the battery cannot absorb current",
        ],
      },
      verification: {
        prompts: ["How do you test control loops before risking hardware?", "How do you verify the 2 µs cut-off?"],
        keyPoints: [
          "Model-in-the-loop / HIL with a motor model; fixed-point or float algorithm tests on the host",
          "Oscilloscope measurement of break-input latency and dead-time; fault injection for every row of the fault table",
          "Loop timing measured with GPIO toggles or the cycle counter to prove worst-case ISR time fits in the period with margin",
        ],
      },
      production: {
        prompts: ["What is calibrated per unit?", "How is firmware updated in a vehicle?"],
        keyPoints: [
          "Per-unit current-sense offset/gain calibration and Hall angle offset stored with CRC",
          "CAN bootloader with signature check and a fallback image; update only when the vehicle is stationary",
          "Thermal derating curve and duty-cycle limits validated for the enclosure",
        ],
      },
    },
  },
  {
    slug: "linux-camera-pipeline",
    title: "Embedded Linux camera capture pipeline",
    track: "embedded-linux",
    level: "senior",
    brief:
      "An SoC-based doorbell camera captures 1080p30 video from a MIPI CSI-2 image sensor, runs it through the SoC's ISP, encodes H.264 and streams it, while also feeding frames to a small on-device person detector. Design the kernel and user-space architecture.",
    givens: [
      "Quad-core Cortex-A53 SoC with ISP, hardware H.264 encoder, NPU, 512 MB DDR.",
      "Sensor is controlled over I²C and streams over 2-lane CSI-2.",
      "Glass-to-network latency target: 200 ms. Detector runs at 5 fps.",
      "The product runs a Yocto-built Linux with a mainline-based kernel.",
    ],
    sections: {
      requirements: {
        prompts: ["What are the bandwidth and memory budgets?", "Which latencies matter and where are they spent?"],
        keyPoints: [
          "Bandwidth estimate: 1920×1080×1.5 bytes (NV12) × 30 fps ≈ 93 MB/s per copy — copies must be avoided",
          "Buffer budget: a handful of frames per stage (e.g. 4–6 × 3 MB) and where they live (CMA/contiguous or IOMMU-backed)",
          "Latency split across sensor exposure, ISP, encoder, network; jitter tolerance stated",
        ],
      },
      architecture: {
        prompts: ["Which kernel subsystems and drivers are involved?", "What runs in user space?"],
        keyPoints: [
          "V4L2 sub-device driver for the sensor (I²C, controls, power sequencing) bound via device tree, linked through the media controller to the CSI-2 receiver and ISP",
          "Encoder exposed as a V4L2 memory-to-memory device; NPU through its vendor driver",
          "User-space pipeline (libcamera or GStreamer) that configures links and moves buffers, not pixels",
          "Device tree describes endpoints (data lanes, clock), regulators, reset GPIOs and clocks",
        ],
      },
      interfaces: {
        prompts: ["How do frames get to the encoder and detector without copies?", "How does the sensor driver power up?"],
        keyPoints: [
          "dma-buf sharing between ISP, encoder and NPU (V4L2 EXPBUF / DMABUF import), with a downscaled ISP output for the detector",
          "Correct power-on sequence: regulators, clock, reset release with datasheet delays, using runtime PM",
          "Buffer queueing with VIDIOC_QBUF/DQBUF and poll(); timestamps propagated for A/V sync",
        ],
      },
      failure: {
        prompts: ["What if the sensor stops streaming?", "What happens under memory pressure?"],
        keyPoints: [
          "Stream watchdog in user space, sensor reset and pipeline restart; CSI-2 error interrupts counted and logged",
          "Contiguous memory reserved up front (CMA sized in device tree) so allocation cannot fail at runtime",
          "Detector frame drops are acceptable; the encoder path has priority (scheduler/cgroup settings)",
        ],
      },
      verification: {
        prompts: ["How do you measure glass-to-network latency?", "How do you test the driver?"],
        keyPoints: [
          "End-to-end latency measured by filming a running clock/LED and comparing timestamps",
          "v4l2-compliance for the drivers; tracing (ftrace/perf) to find where latency and CPU go",
          "Long-run soak tests watching for leaks, dropped frames and thermal throttling",
        ],
      },
      production: {
        prompts: ["How is the kernel and pipeline updated?", "How do you upstream or maintain the drivers?"],
        keyPoints: [
          "A/B rootfs (e.g. RAUC/SWUpdate/Mender) with signed images and rollback",
          "Drivers kept close to mainline to make kernel updates feasible; out-of-tree patches tracked",
          "Thermal budget: the encoder and NPU duty cycle measured in the enclosure",
        ],
      },
    },
  },
  {
    slug: "gpu-power-management-firmware",
    title: "GPU power and thermal management firmware",
    track: "gpu-semiconductor",
    level: "staff",
    brief:
      "Design the firmware for the power-management microcontroller inside a discrete GPU. It controls voltage and frequency (DVFS) for several clock domains, enforces the board power limit and thermal limits, and talks to the host driver.",
    givens: [
      "An embedded RISC-V microcontroller with its own SRAM, reachable from the host through a mailbox and shared memory.",
      "Board power limit 300 W, measured by current monitors on the 12 V input rails at 1 kHz.",
      "On-die thermal sensors; the junction limit is 95 °C.",
      "The voltage regulator is controlled over PMBus/SVID.",
    ],
    sections: {
      requirements: {
        prompts: ["What control loops exist and at what rates?", "Who has authority — firmware or driver?"],
        keyPoints: [
          "Distinguishes fast protection (power excursions handled in ≤1 ms) from slower thermal and policy loops (10–100 ms)",
          "Firmware is the authority on electrical and thermal safety; the driver only requests policy and performance targets",
          "Defines limits as a hierarchy: hardware fail-safe (thermal trip), firmware limits, driver/user policy",
        ],
      },
      architecture: {
        prompts: ["How is the firmware structured?", "Which work is periodic and which is event-driven?"],
        keyPoints: [
          "Small RTOS or cooperative scheduler with fixed-rate tasks for telemetry, power capping and thermal control",
          "DVFS table (V/F points per domain) with safe transition ordering: raise voltage before frequency, lower frequency before voltage",
          "Telemetry pipeline that filters sensor readings and exposes them to the host through shared memory",
          "Hardware-assisted fast path (comparators/clock slowdown) for sudden overcurrent that firmware alone cannot catch",
        ],
      },
      interfaces: {
        prompts: ["What is the host↔firmware protocol?", "How do you avoid races with the driver?"],
        keyPoints: [
          "Versioned mailbox command protocol with sequence numbers, timeouts and error codes; capability discovery",
          "Shared-memory telemetry with a seqlock or double buffer so the host never reads torn data",
          "PMBus transactions with retries and readback verification of the set voltage",
        ],
      },
      failure: {
        prompts: ["What if the firmware crashes or the driver disappears?", "What if a sensor reads garbage?"],
        keyPoints: [
          "Watchdog reset falls back to a conservative boot V/F point; independent hardware thermal trip remains in force",
          "Sensor plausibility checks (range, rate of change, cross-checking redundant sensors) with a fail-safe default",
          "Driver-unloaded and host-hang cases keep power and thermal protection running autonomously",
        ],
      },
      verification: {
        prompts: ["How do you test control loops before silicon?", "How do you validate on boards?"],
        keyPoints: [
          "Pre-silicon: firmware runs on an emulator/FPGA or a simulator with plant models for power and thermal",
          "Board validation under worst-case workloads (power viruses), thermal chambers and step-load transients",
          "Fault injection into sensors and PMBus; regression suite tied to the DVFS tables",
        ],
      },
      production: {
        prompts: ["How is the firmware authenticated and updated?", "What is fused or characterised per part?"],
        keyPoints: [
          "Firmware signed and verified by the GPU's boot ROM/security processor; anti-rollback counters",
          "Per-part characterisation (voltage/frequency binning) read from fuses to pick the V/F curve",
          "Field telemetry and limits change via signed firmware updates distributed with the driver",
        ],
      },
    },
  },
  {
    slug: "automotive-zonal-gateway",
    title: "Automotive zonal gateway ECU",
    track: "automotive",
    level: "senior",
    brief:
      "Design a zonal gateway for the front-left zone of a vehicle. It connects local CAN FD and LIN networks to the vehicle's Ethernet backbone, hosts some body-control functions, provides secure diagnostics, and supports over-the-air updates.",
    givens: [
      "4 CAN FD channels, 2 LIN channels, 2 × 100BASE-T1 and 1 × 1000BASE-T1 Ethernet ports.",
      "Some forwarded signals feed ASIL-B functions (e.g. lighting); the gateway itself is ASIL-B.",
      "Sleep current under 300 µA; wake-up on CAN or local inputs within 100 ms.",
      "AUTOSAR Classic is used on the safety MCU.",
    ],
    sections: {
      requirements: {
        prompts: ["Which functions carry safety or security requirements?", "What are the routing latency and throughput needs?"],
        keyPoints: [
          "Classifies functions by ASIL and by cybersecurity relevance (ISO 26262 and ISO/SAE 21434), separating QM from ASIL-B",
          "Quantifies routing: message counts, worst-case latency per route (e.g. <1 ms CAN→Ethernet for control signals)",
          "Network management: sleep/wake behaviour, partial networking and the quiescent current budget",
        ],
      },
      architecture: {
        prompts: ["Single SoC or MCU plus SoC?", "Where do routing, body functions and security live?"],
        keyPoints: [
          "Safety MCU (lockstep cores, AUTOSAR Classic) for CAN/LIN and ASIL-B functions, optionally with an application processor for Ethernet-heavy services",
          "Hardware routing/acceleration for CAN↔Ethernet (e.g. PDU router, SOME/IP or AVTP/CAN-over-Ethernet) and an Ethernet switch with VLANs",
          "HSM for secure boot, key storage and SecOC MAC computation",
          "Freedom from interference: memory protection and timing protection between ASIL and QM software",
        ],
      },
      interfaces: {
        prompts: ["How are signals protected end to end?", "How are diagnostics routed?"],
        keyPoints: [
          "AUTOSAR E2E protection (counter + CRC) for safety signals and SecOC authentication for security-relevant messages",
          "UDS over DoIP from the backbone, routed to local ECUs; security access/authentication before writes",
          "Firewall/filter rules per port: only expected IDs and services pass",
        ],
      },
      failure: {
        prompts: ["What happens if the backbone link drops?", "How do you contain a compromised ECU?"],
        keyPoints: [
          "Defined degraded modes: local functions continue with default/last-valid values and timeouts per signal",
          "Rate limiting and intrusion detection on routed traffic; a babbling node cannot flood the backbone",
          "Safety mechanisms: watchdog, voltage monitoring, RAM/flash ECC, with a safe state for ASIL-B outputs",
        ],
      },
      verification: {
        prompts: ["How is routing timing validated?", "How do you show safety and security compliance?"],
        keyPoints: [
          "HIL with restbus simulation measuring per-route latency and bus load at worst case",
          "Safety analyses (FMEA/FTA) and fault-injection tests tracing to safety requirements",
          "Penetration testing and TARA-driven security tests; fuzzing of UDS/DoIP and SOME/IP",
        ],
      },
      production: {
        prompts: ["How are OTA updates applied safely?", "How are keys provisioned?"],
        keyPoints: [
          "A/B partitions or delta updates with signature verification, coordinated by the vehicle OTA master, activated only in safe vehicle states",
          "Keys injected into the HSM in a secured end-of-line process; per-vehicle keys, no shared secrets in firmware",
          "Sleep-current verification at end of line and in vehicle-level tests",
        ],
      },
    },
  },
  {
    slug: "evtol-flight-control-computer",
    title: "Flight-control computer for an eVTOL aircraft",
    track: "avionics",
    level: "staff",
    brief:
      "Design the flight-control computer (FCC) architecture for a piloted electric vertical take-off and landing aircraft with eight rotors. It runs the control laws, reads redundant sensors and commands the motor controllers. Loss of control is catastrophic.",
    givens: [
      "Control laws run at 400 Hz; motor commands are sent over a deterministic bus.",
      "Triple-redundant air data and inertial sensors.",
      "Catastrophic failure conditions must be extremely improbable (on the order of 10⁻⁹ per flight hour).",
      "Software certified to DO-178C DAL A, hardware to DO-254 DAL A.",
    ],
    sections: {
      requirements: {
        prompts: ["What do the safety objectives imply for the architecture?", "Which timing must be guaranteed?"],
        keyPoints: [
          "Translates 10⁻⁹/FH into redundancy: no single failure (and no likely combination) may cause loss of control",
          "Deterministic 400 Hz frame with a bounded end-to-end latency budget from sensor sample to motor command",
          "Requirements flow via ARP4754A from aircraft functions down to FCC hardware/software requirements",
        ],
      },
      architecture: {
        prompts: ["How many channels, and how do they agree?", "How is software partitioned?"],
        keyPoints: [
          "Multiple FCC channels (e.g. triplex or quad) with cross-channel data links and voting/monitoring; command-monitor pairs within channels",
          "Dissimilarity considered against common-mode failures (different processors or independently developed monitor)",
          "ARINC 653-style partitioning: time and space isolation between control laws, health monitoring and maintenance functions",
          "Sensor voting/fusion (mid-value select with miscompare detection) feeding the control laws",
        ],
      },
      interfaces: {
        prompts: ["How do commands reach the motor controllers?", "How do channels exchange data?"],
        keyPoints: [
          "Deterministic bus (e.g. TTEthernet/AFDX-like or redundant CAN with time-triggered schedule) with integrity checks on every message",
          "Channel synchronisation strategy (frame-synchronous or asynchronous with tolerance) and cross-channel data exchange each frame",
          "Motor controllers voting or selecting between channel commands, with defined behaviour on disagreement",
        ],
      },
      failure: {
        prompts: ["What happens when one channel fails?", "How do you handle common-mode software errors?"],
        keyPoints: [
          "Failure detection, isolation and reconfiguration: a miscomparing channel is voted out, the aircraft remains controllable (fail-operational)",
          "Degraded control-law modes when sensors are lost, annunciated to the pilot",
          "Mitigation of common-mode errors through dissimilarity, robust partitioning, and WCET analysis so no overrun can stall all channels",
        ],
      },
      verification: {
        prompts: ["What does DO-178C DAL A require you to show?", "How is the system tested?"],
        keyPoints: [
          "Requirements-based testing with MC/DC structural coverage, bidirectional traceability and independence of verification",
          "Iron-bird / HIL rigs with failure injection, plus formal or static analysis for runtime errors",
          "WCET and stack analysis of every partition on the target hardware",
        ],
      },
      production: {
        prompts: ["How is software loaded and configured?", "What is the maintenance story?"],
        keyPoints: [
          "Controlled software loading (ARINC 615A-style) with part-number verification and configuration management",
          "Built-in test (power-up, continuous, maintenance) and fault logging for maintainers",
          "Change impact analysis for every modification; tool qualification (DO-330) where tools replace verification",
        ],
      },
    },
  },
  {
    slug: "fleet-ota-updates",
    title: "Secure OTA updates for a 100k-device IoT fleet",
    track: "interview-prep",
    level: "senior",
    brief:
      "A classic senior interview question: design end-to-end firmware updates for 100,000 Cortex-M devices on cellular (LTE-M) connections, from the build server to the bootloader. A bad update must never brick devices.",
    givens: [
      "Devices: Cortex-M33 with TrustZone, 1 MB internal flash, 8 MB external QSPI flash, 256 KB RAM.",
      "Cellular data costs money; typical image is 600 KB.",
      "Devices may lose power at any moment and are often offline for days.",
      "A security bug must be patchable fleet-wide within a week.",
    ],
    sections: {
      requirements: {
        prompts: ["What are the non-negotiables?", "What is the data cost and how would you reduce it?"],
        keyPoints: [
          "Non-negotiables: authenticity (only signed images run), atomicity (power loss at any point is survivable), rollback to a known-good image",
          "Cost estimate: 100k × 600 KB = 60 GB per full rollout; deltas cut this substantially",
          "Staged rollout with health metrics and the ability to pause or abort",
        ],
      },
      architecture: {
        prompts: ["What components exist on the server and on the device?", "How is flash laid out?"],
        keyPoints: [
          "Immutable first-stage bootloader (root of trust) verifying a second stage/app; e.g. MCUboot-style",
          "Flash layout with primary slot and a staging slot in external flash (swap or copy with scratch), encrypted at rest if external flash is untrusted",
          "Server side: signing service with keys in an HSM, update campaign manager, device registry with versions and health",
          "Download in resumable chunks (HTTP range or CoAP block-wise) so days offline do not restart the download",
        ],
      },
      interfaces: {
        prompts: ["What does the update manifest contain?", "How does the device report success?"],
        keyPoints: [
          "Signed manifest: version, hardware compatibility, image hash, size, minimum bootloader version, optional delta base",
          "Device confirms the new image only after a self-test passes (and ideally after server check-in); otherwise the bootloader reverts",
          "Telemetry for each stage (downloaded, verified, installed, confirmed, reverted) feeding rollout decisions",
        ],
      },
      failure: {
        prompts: ["What if power fails during the swap?", "What if the new firmware boots but cannot reach the server?"],
        keyPoints: [
          "Swap state persisted so the bootloader resumes or reverts after any reset",
          "Test-boot with watchdog: an image that hangs or fails its health check is reverted automatically",
          "Anti-rollback counter prevents downgrading to a known-vulnerable version, with care that it is bumped only after confirmation",
        ],
      },
      verification: {
        prompts: ["How do you test the update path itself?", "How do you de-risk a fleet rollout?"],
        keyPoints: [
          "Automated power-cut tests during every phase of download, swap and confirmation on real hardware",
          "Tests for corrupted, truncated, wrongly signed and wrong-hardware images",
          "Canary cohorts (internal → 1% → 10% → all) with automatic halt on elevated revert or crash rates",
        ],
      },
      production: {
        prompts: ["Where do signing keys live and how are they rotated?", "How do you handle devices that never update?"],
        keyPoints: [
          "Signing keys in an HSM with access control and audit; key rotation and revocation supported by the bootloader design",
          "Unique device identity (certificate/keys provisioned at manufacturing, protected by TrustZone/secure element)",
          "Reporting on version distribution and a policy for stragglers (forced update windows, end-of-life)",
        ],
      },
    },
  },
];

export function getScenario(slug: string): Scenario | undefined {
  return scenarios.find((s) => s.slug === slug);
}
