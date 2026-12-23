// Semiconductor scenarios (PW-29): bring-up, power sequencing and secure provisioning. The facts come from the
// lessons post-silicon-bringup, soc-power-clocks-resets, dft-fuses-production and firmware-signing-and-security.
import type { Scenario } from "./design";

export const siliconScenarios: Scenario[] = [
  {
    slug: "post-silicon-bringup-plan",
    title: "Bring-up plan and firmware for a new accelerator SoC",
    track: "gpu-semiconductor",
    level: "staff",
    brief:
      "First silicon (A0) of an accelerator SoC arrives in ten weeks. You own the bring-up firmware and plan: from first power to an OS booting with the driver loaded, with evidence good enough to decide whether A0 can ship, needs a metal fix, or needs a respin.",
    givens: [
      "24 packaged A0 samples in the first shipment, 6 bring-up boards, two more shipments four weeks apart.",
      "The SoC has a boot ROM, a control CPU, a compute array, LPDDR5 and PCIe Gen5. An FPGA prototype and an emulator run the same firmware, without real analog blocks.",
      "The go/no-go decision for A0 is due 8 weeks after the samples arrive.",
      "Test access goes through JTAG and a UART; part of the team is in another time zone.",
    ],
    sections: {
      requirements: {
        prompts: [
          "What exactly must be proven before the go/no-go decision, and in which order?",
          "What has to be ready before the first sample arrives?",
          "How do 24 samples and 6 boards limit the plan?",
        ],
        keyPoints: [
          "Turns the go/no-go into exit criteria per block (function, performance, voltage/frequency/temperature margin), ranked by what a respin would be needed for",
          "Front-loads the work: scripts, test images and the whole bring-up sequence rehearsed on the FPGA and emulator before the samples arrive",
          "Treats samples and boards as the scarce resource: allocates them (bring-up, characterisation, software), keeps some untouched, and uses current-limited supplies for first power",
          "States what pre-silicon could not show: analog behaviour, PLLs, DRAM training, PCIe signal quality, real power",
        ],
      },
      architecture: {
        prompts: [
          "Which firmware images do you need, and what is the smallest one?",
          "How does a test run when DRAM, or even the boot ROM, doesn't work?",
          "How do you change a setting without rebuilding firmware?",
        ],
        keyPoints: [
          "A ladder of images: an SRAM-only test loaded over JTAG, a bring-up monitor with register peek/poke and block tests, then the production boot chain",
          "Every step can start without the one after it: tests run from internal SRAM, boot modes and straps allow recovery, clocks can bypass the PLLs",
          "Block initialisation is table- or script-driven (DRAM timings, PLL settings, link parameters), so experiments don't need a rebuild",
          "Errata workarounds live in one table keyed on chip revision ranges and are logged when applied",
        ],
      },
      interfaces: {
        prompts: [
          "What does the chip report when it stops early in boot?",
          "How do the lab, the firmware and remote engineers share the same facts?",
          "What do you record for every test run?",
        ],
        keyPoints: [
          "Progress codes in a register that survives reset, plus UART output, so a hang can be placed without a debugger",
          "Host automation drives boards remotely: power, reset, JTAG, UART and instruments behind one scriptable interface",
          "Each result is stored with sample id, stepping, board, firmware version, voltage, frequency and temperature",
          "A bring-up log and an issue tracker with one owner per open question",
        ],
      },
      failure: {
        prompts: [
          "Nothing boots on day one. What do you check, in order?",
          "How do you decide whether a failure is silicon, board or firmware?",
          "What if a critical block is dead on every sample?",
        ],
        keyPoints: [
          "Works bottom-up: rails at the pins, clocks, reset, JTAG IDCODE, CPU halt and program counter, ROM progress codes",
          "Separates causes with evidence: the same firmware on the emulator, several samples, a second board, then a voltage/frequency/temperature sweep (shmoo)",
          "Has a last resort for a dead core: external debug access, then scan dumps mapped back to RTL names",
          "Plans around dead blocks: bypasses and workarounds keep the other blocks moving, and the finding goes to the metal-fix list early",
        ],
      },
      verification: {
        prompts: [
          "How do you show a block has margin and doesn't just work on the bench?",
          "Which tests run every night on every board?",
          "What evidence goes into the go/no-go review?",
        ],
        keyPoints: [
          "Characterises across voltage, frequency, temperature and several samples, not one good part at nominal conditions",
          "DRAM: data- and address-line tests first, then full patterns and retraining across temperature; PCIe: link training, error counters under load",
          "A nightly regression on all boards, with the same tests also run on the emulator, so a new failure is noticed within a day",
          "A review pack per exit criterion: measured result, sample count, open errata, workaround and its cost",
        ],
      },
      production: {
        prompts: [
          "Which bring-up tests become production tests?",
          "What has to be removed or locked before the firmware ships?",
          "How do the workarounds end?",
        ],
        keyPoints: [
          "Hands over tests, limits and characterisation data to the production test team; guard bands come from the measured spread",
          "Debug and peek/poke features are compiled out or locked by lifecycle state in production images",
          "Each workaround names an erratum and a revision range, so it stops applying on the fixed stepping",
        ],
      },
    },
  },
  {
    slug: "power-sequencer-card",
    title: "Power sequencing controller for an accelerator card",
    track: "arm-soc",
    level: "senior",
    brief:
      "Design the microcontroller firmware and hardware split that powers an accelerator card up and down in the right order, protects it when a rail fails, and tells the host what happened. A wrong sequence or a slow shutdown can destroy an expensive chip.",
    givens: [
      "12 V input at up to 250 W. Six rails; the core rail is 0.8 V at up to 250 A from a multiphase regulator on PMBus (400 kHz). The others have enable and power-good pins.",
      "The chip needs I/O before core before memory on power-up, the reverse on power-down, and no more than 20 ms from the first rail to the last.",
      "After an over-voltage or over-current fault all rails must be off within 100 µs.",
      "The input has 1000 µF of bulk capacitance; the card must survive the host cutting 12 V without warning.",
    ],
    sections: {
      requirements: {
        prompts: [
          "Which deadlines are too fast for firmware?",
          "How much energy is left after the input disappears, and how long does it last?",
          "What must never happen, whatever the firmware does?",
        ],
        keyPoints: [
          "Notices that one PMBus word read takes about 120 µs at 400 kHz (5 bytes, 9 bits each, plus start and stop), so polling can't meet the 100 µs shutdown",
          "Computes hold-up: ½ · 1000 µF · (12² − 10²) ≈ 22 mJ, about 88 µs at 250 W, so the load has to drop first",
          "Lists hard safety rules (no reverse order, no core power without I/O, no rail enabled while a fault is latched) apart from the goals such as telemetry",
          "Bounds each step of the 20 ms sequence with its own timeout",
        ],
      },
      architecture: {
        prompts: [
          "What does hardware do alone, and what does the microcontroller decide?",
          "How is the sequence represented in firmware?",
          "What powers the microcontroller itself?",
        ],
        keyPoints: [
          "Fast protection in hardware: regulator OCP/OVP and comparators drive a shared fault line that turns every rail off without firmware",
          "Firmware owns order, timing and diagnosis: an explicit state machine (off, ramping rail n, on, ramping down, fault latched)",
          "The sequence is a table (rail, enable, power-good, timeout, minimum delay), so a board revision changes data and not code",
          "The controller runs from its own always-on supply with a diode and capacitor, so it outlives the main input and can record the fault",
        ],
      },
      interfaces: {
        prompts: [
          "How does each step confirm that a rail is really up?",
          "What does the host see, and over which bus?",
          "How is the power-loss warning generated?",
        ],
        keyPoints: [
          "Advances on power-good plus a settling delay, and cross-checks the voltage with the ADC or PMBus; never on time alone",
          "An input-voltage comparator raises an early-warning interrupt and asserts the chip's throttle or reset pin directly",
          "Host interface over SMBus/I²C: state, last fault with rail and measured values, counters; no command that can bypass the sequence",
          "Chip reset is held until all rails and the reference clock are stable, and asserted before any rail drops",
        ],
      },
      failure: {
        prompts: [
          "A rail never reports power-good. What happens to the rails already on?",
          "The microcontroller hangs while the card is running. What happens?",
          "When may the card try again after a fault?",
        ],
        keyPoints: [
          "Timeout on any step runs the ordered power-down from the point reached and latches the fault",
          "Enable pins default to off through pull-downs, so a reset or unprogrammed controller leaves the card unpowered",
          "Watchdog reset has a defined outcome: a safe shutdown, or a warm restart that reads the actual rail states before touching an enable",
          "Limited, delayed retries for transient faults; none after over-current or over-voltage without a host or operator decision",
        ],
      },
      verification: {
        prompts: ["How do you test faults without destroying cards?", "How do you prove the 100 µs and 20 ms figures?"],
        keyPoints: [
          "Host-side tests of the state machine with simulated rails: each power-good missing, late, or dropping while running",
          "Fault injection on a board with dummy loads: forced power-good lines, shorted rail through a current limit, 12 V cut at every step of the sequence",
          "Oscilloscope captures of all rails, enables and the fault line, at minimum and maximum load and temperature",
          "Shutdown time measured from the fault to the last rail below its threshold, including discharge into the output capacitors",
        ],
      },
      production: {
        prompts: ["Can the sequencer firmware be updated in the field?", "What helps you diagnose a returned card?"],
        keyPoints: [
          "Field update of the sequencer is staged and applied at the next power cycle; outputs hold a safe state while it is reprogrammed",
          "A fault log in non-volatile memory with rail, state, voltage, temperature and uptime, written from the always-on supply",
          "Margining (rails at ±3 to 5 %) in production test finds weak cards before customers do",
        ],
      },
    },
  },
  {
    slug: "secure-provisioning-line",
    title: "Fuse and key provisioning at a contract manufacturer",
    track: "gpu-semiconductor",
    level: "senior",
    brief:
      "Design how a secure microcontroller gets its fuses, keys and identity on a production line you don't control. Every device must leave with secure boot enforced and debug locked. A leaked key or a wrongly blown fuse can't be fixed later.",
    givens: [
      "2 million units a year at a contract manufacturer, 250 days a year, 20 hours a day; the provisioning step may take 30 s per unit.",
      "The chip has OTP fuses for a root key hash with four key slots, revocation bits, a 32-bit security version counter, a debug disable and a lifecycle state (blank, manufacturing, production, return).",
      "Each device needs a unique identity key and a certificate for the cloud service.",
      "The factory network can be offline for hours. Factory staff are not trusted with secrets.",
    ],
    sections: {
      requirements: {
        prompts: [
          "Who are the attackers: a factory employee, a stolen test station, a later device owner?",
          "How many stations does the volume need?",
          "Which steps can never be undone?",
        ],
        keyPoints: [
          "Throughput: 2 M / (250 × 20 h) = 400 units an hour, one every 9 s, so 30 s per unit needs at least 4 stations plus a spare",
          "Threat model covers overproduction and cloned devices, a stolen station, key extraction from a device, and re-enabling debug",
          "Separates reversible from irreversible steps, and puts the irreversible ones last, after the tests that could reject the unit",
          "No private key is ever visible to the factory: not the firmware signing key, not device identity keys",
        ],
      },
      architecture: {
        prompts: [
          "Where is each key created and where does it live?",
          "What does the test station do, and what does a security module do?",
          "How does the line keep running when the network is down?",
        ],
        keyPoints: [
          "The device generates its identity key pair on chip and exports only the public key; the private key never leaves it",
          "Firmware signing stays in an HSM at the company; the factory receives signed images and the public root key hash only",
          "A tamper-resistant HSM on the line signs device certificates with an intermediate key that has a unit quota and can be revoked",
          "Offline operation from that quota and a local queue; records are uploaded and reconciled later",
        ],
      },
      interfaces: {
        prompts: [
          "What is the exact order of the provisioning steps?",
          "How does the station authenticate to the device, and the device to the station?",
          "What is recorded per unit?",
        ],
        keyPoints: [
          "Order: functional test, generate identity, certificate, fuse key hash and secure boot, verify by booting a signed image, lock debug, advance the lifecycle state",
          "Provisioning firmware is itself signed, runs only in the manufacturing state, and refuses to run in production state",
          "Fuse rows are sensed first, burned, sensed again and compared; a row that would need a 1 turned into a 0 is refused",
          "Per unit: chip id, public key, certificate serial, firmware version, station, time and result, with integrity protection",
        ],
      },
      failure: {
        prompts: [
          "Power fails halfway through burning a fuse row. What now?",
          "A station is stolen. What can the thief do, and for how long?",
          "The root key of slot 0 leaks after a million units shipped.",
        ],
        keyPoints: [
          "The process can resume: every step checks the actual fuse state first, so a rerun completes or rejects the unit and never guesses",
          "Fuse supply voltage is checked before burning, and redundancy or ECC protects important bits against marginal fuses",
          "A stolen station yields no signing key; its certificate quota is capped and its intermediate key is revoked",
          "Key slots allow recovery: sign with the next slot, then revoke slot 0 on devices through an update; the security version counter blocks old images",
        ],
      },
      verification: {
        prompts: ["How do you test a process that destroys what it tests?", "How do you prove that a locked unit is locked?"],
        keyPoints: [
          "Fuse logic is tested against a fuse model and with emulated shadow registers first; only then on a counted batch of real parts",
          "Negative tests on finished units: unsigned image, old security version, wrong key, debug connection and factory commands must all be refused",
          "A sample from every shift is audited independently of the station's own report",
          "Fault tests on the line process: power cut in each step, duplicate unit, network loss, HSM quota exhausted",
        ],
      },
      production: {
        prompts: ["How do you handle returned units for failure analysis?", "What do you monitor over the years of production?"],
        keyPoints: [
          "The return state reopens debug only after device secrets are erased, and needs an authorisation tied to that chip id",
          "Reconciles units built, certificates issued and devices seen by the cloud; a mismatch points to overproduction or cloning",
          "Security version fuses are few (32), so the version is raised only for security fixes",
          "Yield and time per step are tracked by station, so a marginal fuse supply shows up as a trend",
        ],
      },
    },
  },
];
