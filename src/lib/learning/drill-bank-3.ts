// Drill bank, part 3 (PW-11): applied practice for MISRA C, CAN, UDS, AUTOSAR, DO-254 and SOTIF.
// Every factual claim here is taught in the lessons each drill links.
import type { Drill } from "./drills";

export const drillsPart3: Drill[] = [
  // ─── MISRA C review ────────────────────────────────────────────────────────
  {
    slug: "misra-code-review",
    title: "Review this function against MISRA C",
    category: "coding",
    level: "advanced",
    minutes: 15,
    prompt: `You are reviewing this function for an ASIL C ECU whose coding standard is MISRA C:2012. It compiles with the project's default warnings. \`adc_read\` returns 0 on success and fills a 12-bit reading (0–4095).

\`\`\`c
extern int32_t adc_read(uint8_t ch, uint16_t *out);

uint8_t level_pct(uint8_t ch, int n)
{
    uint16_t raw;
    uint32_t acc;

    for (int i = 0; i < n; i++) {
        adc_read(ch, &raw);
        acc += raw;
    }
    if (n > 0)
        return acc * 100 / (n * 4095);
    else if (n == 0)
        return 0;
}
\`\`\`

List the findings: name the MISRA rule where you can, and separate rule violations from outright defects. Then write a compliant version and say how you would handle a rule the project genuinely has to break.`,
    rubric: [
      {
        id: "defects",
        label: "Finds the real defects: `acc` read uninitialised, no return value when `n` < 0, and a failed `adc_read` silently counted",
        critical: true,
      },
      {
        id: "types",
        label:
          "Essential types: `acc * 100` (unsigned) mixed with `n * 4095` (signed) is Rule 10.4; returning a `uint32_t` expression as `uint8_t` narrows it, Rule 10.3",
        critical: true,
      },
      {
        id: "control",
        label:
          "Rule 17.7 (ignored return of `adc_read`), 15.6 (unbraced `if`/`else` bodies), 15.7 (`else if` chain without a final `else`)",
      },
      {
        id: "rewrite",
        label:
          "Rewrite: unsigned, range-checked count; initialised accumulator; checked read with fault reporting; explicit cast after the arithmetic is bounded; every path returns",
      },
      {
        id: "deviation",
        label:
          "Deviation process: a documented, justified, approved deviation record (or permit) for required/advisory rules only; never for mandatory rules; undocumented violation is non-compliance",
      },
      {
        id: "tools",
        label:
          "Notes that tools differ: a rule-checker flags patterns; a sound analyser is needed to show no overflow or division by zero on any path",
      },
    ],
    modelAnswer: `**Defects (these break the function whatever the standard says):**
- \`acc\` is never initialised, so the sum starts from whatever was on the stack.
- For \`n < 0\` neither branch returns: the caller reads an indeterminate value.
- \`adc_read\`'s status is ignored, so a failed read adds a stale or garbage \`raw\` to the average.

**MISRA C:2012 findings:**
| Rule | Where | Why it matters |
|---|---|---|
| 17.7 | \`adc_read(ch, &raw);\` | Ignored error code: exactly the defect above |
| 10.4 | \`acc * 100 / (n * 4095)\` | Unsigned \`acc\` mixed with signed \`n\` in one expression: hidden signed/unsigned conversion |
| 10.3 | \`return acc * 100 / …\` into \`uint8_t\` | Silent narrowing of a 32-bit result |
| 15.6 | \`if\`/\`else\` bodies without braces | Statements that look guarded but are not |
| 15.7 | \`if … else if\` with no final \`else\` | Forces the author to handle the remaining case, here \`n < 0\` |

Also worth raising: an \`int\` count for something that can't be negative, and no upper bound (\`acc * 100\` overflows 32 bits for large \`n\`).

**Compliant version:**
\`\`\`c
#define MAX_SAMPLES 64u   /* 64 × 4095 × 100 = 26,208,000: fits in uint32_t */

uint8_t level_pct(uint8_t ch, uint16_t n)
{
    uint32_t acc = 0u;
    uint8_t pct = 0u;
    bool ok = true;

    if ((n == 0u) || (n > MAX_SAMPLES)) {
        report_fault(FAULT_LEVEL_ARGS);
        ok = false;
    } else {
        for (uint16_t i = 0u; (i < n) && ok; i++) {
            uint16_t raw = 0u;
            if (adc_read(ch, &raw) != 0) {
                report_fault(FAULT_ADC_READ);
                ok = false;
            } else {
                acc += (uint32_t)raw;
            }
        }
    }
    if (ok) {
        pct = (uint8_t)((acc * 100u) / ((uint32_t)n * 4095u));
    } else {
        pct = 0u;
    }
    return pct;
}
\`\`\`
Every operand is now unsigned 32-bit before the arithmetic, the bound on \`n\` makes overflow impossible, and the result is at most 100 before the explicit cast. The behaviour changed (failures now report and return 0), which is typical: fixing MISRA findings often fixes real bugs.

**When a rule must be broken** (an integer-to-pointer cast for a register block, say): MISRA allows a **deviation** for required and advisory rules, never mandatory ones. Record the rule, the location, why it's necessary, why it's safe, and who approved it, or use a reusable deviation permit, and list it in the guideline compliance summary. An undocumented violation is non-compliance; a documented deviation is not.

**Tooling:** a MISRA checker finds the patterns above. Showing that no overflow, out-of-bounds access or division by zero can happen on any input needs a sound analyser (abstract interpretation), which may raise false alarms to resolve by tightening the code or the analysis.`,
    pitfalls: [
      "Listing rule numbers but missing the uninitialised accumulator and the missing return, which are the bugs that would ship",
      "Fixing 10.3 with a cast on the final result while the multiplication can still overflow",
      "Proposing a deviation for a mandatory rule, or a deviation with no written justification",
      "Assuming a clean compile with default warnings means the code is compliant",
    ],
    followUps: [
      {
        id: "decidable",
        question: "Some MISRA rules are 'undecidable'. What does that mean for how you check them?",
        keyPoints: [
          "Decidable: a tool can always tell from the source whether code complies; undecidable: in general it can't (often data-flow properties)",
          "Undecidable rules need deeper analysis (data-flow or sound analysis), review, or both",
          "A tool reporting nothing on an undecidable rule is not proof of compliance",
        ],
      },
      {
        id: "malloc",
        question:
          "A colleague wants `malloc` in an initialisation path only, never after start-up. What does MISRA say and what would you accept?",
        keyPoints: [
          "Rule 21.3 forbids the standard library allocation functions",
          "Their concern is unbounded failure and fragmentation; allocation once at start-up removes fragmentation but still needs a deviation",
          "Prefer static allocation or a fixed-block pool; if deviating, document it and show allocation failure is handled",
        ],
      },
      {
        id: "cert",
        question: "Where does CERT C fit next to MISRA C on this project?",
        keyPoints: [
          "CERT C focuses on security defect classes such as integer wrap and out-of-bounds indexing",
          "MISRA restricts the language for predictability and reviewability",
          "Many projects apply MISRA for structure and selected CERT C rules for defect classes",
        ],
      },
      {
        id: "baseline",
        question: "The codebase has 4,000 existing MISRA findings. How do you get to compliance without stopping development?",
        keyPoints: [
          "Freeze a baseline and block new violations on every change (CI), so the count can only fall",
          "Triage the backlog by risk: mandatory rules and real defects first",
          "Agree project deviations and permits early instead of suppressing findings ad hoc",
        ],
      },
    ],
    lessons: ["coding-standards-static-analysis", "integer-types-and-promotion"],
  },

  // ─── CAN ───────────────────────────────────────────────────────────────────
  {
    slug: "can-bus-off-debug",
    title: "A new ECU keeps going bus-off",
    category: "debugging",
    level: "intermediate",
    minutes: 12,
    prompt: `Your team's new body ECU was brought up on a bench with a USB-CAN adapter and worked at 500 kbit/s. Fitted to the vehicle's 500 kbit/s bus with six other ECUs, it transmits for a few seconds, then stops; the other ECUs log bursts of error frames whenever it is connected, and its controller reports **bus off**. Its firmware enables automatic bus-off recovery.

Walk through how you would find the cause, in order, saying what each measurement or register tells you. Then say what the firmware should do about bus-off in production.`,
    rubric: [
      {
        id: "ohms",
        label:
          "First measures CAN_H–CAN_L with power off: ≈ 60 Ω expected; ≈ 40 Ω means an extra terminator (likely the new board's own 120 Ω kept from bench bring-up)",
        critical: true,
      },
      {
        id: "counters",
        label:
          "Reads TEC/REC and the last-error-code register: a transmit error adds 8, a good frame subtracts 1; > 127 error passive, > 255 bus off; the error type (bit, stuff, CRC, form, ACK) points at the cause",
        critical: true,
      },
      {
        id: "timing",
        label:
          "Checks bit rate and sample point against the other nodes (prescaler, time quanta, sample point around 75–90 %, often 87.5 %)",
      },
      { id: "transceiver", label: "Checks the transceiver: supply, standby/silent pin, and that TX/RX are not swapped" },
      {
        id: "bench",
        label: "Explains why the bench hid it: the adapter terminated and acknowledged, so a bench with one controller proves little",
      },
      {
        id: "policy",
        label:
          "Production bus-off policy: recover, count bus-off events, and fall back to a degraded mode after too many in a short time; a failing node must not keep disturbing the bus",
      },
    ],
    modelAnswer: `**1. Wiring first: resistance between CAN_H and CAN_L, power off.** Two 120 Ω terminators in parallel give **≈ 60 Ω**. 120 Ω means one is missing; **40 Ω means one too many**. A board that was brought up on a bench very often still has its own termination fitted, which is wrong for a node in the middle of a vehicle harness. Too much termination (or a missing one) distorts edges, and nodes start seeing bit and form errors.

**2. The controller's error counters and last error code.** Every error adds to the counters (a transmit error **+8**), every good frame subtracts 1. TEC or REC > 127 means **error passive**; TEC > 255 means **bus off**. A node that climbs to bus off in seconds is seeing errors on most of its own frames. The last-error-code register says which kind:
- **bit / form / stuff errors**: signal integrity or timing (termination, wiring, sample point);
- **CRC errors** on receive: timing mismatch or noise;
- **ACK errors**: nobody acknowledges, e.g. wrong bit rate, or this node alone on a segment.

**3. Bit timing against the rest of the bus.** Same bit rate, compatible sample point. Recompute from the clock: for example 42 MHz APB1, prescaler 6 → 7 MHz, 14 tq per bit; 1 sync + 11 before the sample point + 2 after → 12/14 ≈ 86 %. A node sampling at 50 % on a bus where everyone else samples at 87.5 % can work on a short bench cable and fail on a long harness.

**4. The transceiver.** Correct supply, standby or silent pin in normal mode, TX and RX not swapped.

**5. Look at the bus.** A USB-CAN adapter with \`candump\` shows the traffic and the error frames, and when they start relative to this node's transmissions.

**Why the bench lied:** the adapter provided termination and acknowledged every frame, so one controller plus one adapter exercised almost nothing that differs on the vehicle.

**Production bus-off policy:** after bus off, the controller may rejoin only after seeing 128 × 11 recessive bits, and automatic recovery (\`ABOM\` on bxCAN) makes that happen without software. Rejoining immediately and forever lets a node with a hardware fault keep disturbing the bus; never rejoining lets one glitch silence the node until the next power cycle. The usual compromise: recover, **count bus-off events**, and switch to a **degraded mode** (and record a DTC) after too many within a time window.`,
    pitfalls: [
      "Changing bit-timing registers before measuring the termination",
      "Reading only 'bus off' and not the last error code that says why",
      "Testing with one controller and one adapter and calling the bus validated",
      "Leaving unconditional automatic recovery on a node with a hardware fault",
    ],
    followUps: [
      {
        id: "alone",
        question:
          "On the bench with the adapter unplugged, the ECU's TEC rises and then stops at error passive instead of going bus off. Why?",
        keyPoints: [
          "Alone on the bus nobody acknowledges, so every frame gets an ACK error and is retransmitted forever",
          "The node becomes error passive and keeps retrying without reaching bus off",
          "Use loopback mode or a second node for bench testing",
        ],
      },
      {
        id: "priority",
        question: "The ECU's status frame uses ID 0x050 because 'it was free'. Any concern?",
        keyPoints: [
          "The identifier is the priority: lower IDs win arbitration",
          "0x050 outranks most traffic; a chatty status message can delay brake or steering frames",
          "Assign IDs by deadline; diagnostics and status go high; never two nodes on one ID",
        ],
      },
      {
        id: "load",
        question: "How do you estimate the bus load this ECU adds if it sends four 8-byte frames every 10 ms?",
        keyPoints: [
          "Use the worst-case frame length with stuffing: about 135 bits for a standard 8-byte frame (111 without stuffing)",
          "400 frames/s × 135 bits = 54 kbit/s, about 11 % of 500 kbit/s",
          "Add it to the existing load and keep margin for retransmissions",
        ],
      },
      {
        id: "filters",
        question: "Once it works, the ECU spends 30 % of its CPU in the CAN receive interrupt. What do you check?",
        keyPoints: [
          "Hardware acceptance filters: is it receiving every frame and filtering in software?",
          "Configure ID/mask filters so only the IDs it uses raise interrupts",
          "Match: ((id ^ filter) & mask) == 0",
        ],
      },
    ],
    lessons: ["can-basics"],
  },

  // ─── UDS ───────────────────────────────────────────────────────────────────
  {
    slug: "uds-flash-nrc",
    title: "Why does reprogramming fail? (UDS trace)",
    category: "debugging",
    level: "advanced",
    minutes: 12,
    prompt: `An end-of-line station reflashes your ECU's application over CAN (ISO-TP) using UDS. Two traces from failing stations (→ tester to ECU, ← ECU to tester):

**Station 1**
\`\`\`text
t=0.00   → 10 02                     ← 50 02 …
t=0.40   → 27 11                     ← 67 11 3A 9C 11 F2
t=0.45   → 27 12 <key>               ← 67 12
t=0.50   → 31 01 FF 00 <addr> <size> ← 7F 31 78
t=5.50   tester: timeout, aborts
\`\`\`
The flash erase of this region takes about 8 s. The tester waits 5 s after a response-pending reply.

**Station 2** (erase now succeeds)
\`\`\`text
→ 34 00 44 <addr> <size>      ← 74 20 0F FA
→ 36 01 <4094 bytes of data>  ← 7F 36 13
\`\`\`

Diagnose each failure, say which side should change, and describe how the ECU's diagnostic code should be written so that these failures are clear and safe.`,
    rubric: [
      {
        id: "pending",
        label:
          "Station 1: one 0x78 (response pending) stretches the deadline to P2* only once; for an 8 s erase the ECU must keep sending 0x78 before each P2* expires",
        critical: true,
      },
      {
        id: "nonblocking",
        label: "The ECU must not block silently in a long erase: run it in the background (or in chunks) and keep answering",
        critical: false,
      },
      {
        id: "blocklen",
        label:
          "Station 2: NRC 0x13 (incorrect message length) because the TransferData request exceeds the maxNumberOfBlockLength (0x0FFA) returned by RequestDownload; the tester must size blocks from that response",
        critical: true,
      },
      {
        id: "order",
        label: "Validates length and session/security preconditions before parsing parameters, returning the specific NRC testers rely on",
      },
      {
        id: "sequence",
        label:
          "Knows the surrounding sequence: programming session, security access, erase routine, 34/36/37, check-dependencies routine, reset",
      },
      { id: "counter", label: "TransferData block counter starts at 1 and wraps after 0xFF; tester and ECU must agree on it" },
    ],
    modelAnswer: `**Station 1: the ECU sent one response-pending and then went silent.** After a request the tester waits **P2** (e.g. 50 ms) for a response. A negative response \`7F 31 78\` (**response pending**) extends that to **P2\\*** (e.g. 5 s), but only until the next response. An 8 s erase needs the ECU to send \`7F 31 78\` **again** before each P2\\* runs out (for example every 2–4 s) and then the final positive response \`71 01 FF 00 …\`. The tester was right to give up.

Fix on the **ECU** side: the erase must not block the diagnostic stack. Run it as a background job or in chunks from the main loop, and let Dcm (or your UDS layer) send 0x78 periodically while it runs. Making the tester wait longer only hides the bug from one station.

**Station 2: the TransferData request is too long.** The positive response to RequestDownload, \`74 20 0F FA\`, carries **maxNumberOfBlockLength = 0x0FFA (4090 bytes)**: the largest TransferData request the ECU accepts, sized to the bootloader's buffer. The tester sent \`36 01\` plus 4094 data bytes, so the ECU correctly answered **NRC 0x13, incorrect message length**. Fix on the **tester** side: read maxNumberOfBlockLength from the 0x74 response and size each block to fit (SID and counter included).

**How the ECU code should be written:**
- Check the **message length** and the **session and security preconditions first**, before touching parameters, and return the precise NRC (0x13 length, 0x7F not supported in this session, 0x33 security denied, 0x22 conditions not correct, 0x31 out of range). Testers and line engineers diagnose from those codes.
- Keep long operations asynchronous with periodic 0x78.
- Track the TransferData **block counter** (starts at 1, wraps after 0xFF) and reject an unexpected one.
- Expect the whole flow: \`10 02\` programming session, \`27\` seed/key, \`31 01 FF 00\` erase, \`34\`/\`36\`/\`37\`, \`31 01 FF 01\` check programming dependencies (CRC or signature), \`11 01\` reset.`,
    pitfalls: [
      "Increasing the tester's timeout instead of fixing the ECU's single response-pending",
      "Blaming ISO-TP for NRC 0x13 when the UDS block length is the problem",
      "Parsing parameters before checking length and session, so malformed requests return the wrong NRC or crash",
    ],
    followUps: [
      {
        id: "s3",
        question:
          "During a long manual test in the extended session, requests start failing with NRC 0x7F after the engineer pauses for a while. What happened?",
        keyPoints: [
          "A non-default session falls back to default when the S3 timer (typically 5 s) expires without traffic",
          "0x7F: service not supported in the active (now default) session",
          "Testers send TesterPresent 3E 80 (response suppressed) to keep the session alive",
        ],
      },
      {
        id: "security",
        question: "How should SecurityAccess behave against a station trying keys repeatedly?",
        keyPoints: [
          "Fresh random seed each time; wrong key gives 0x35",
          "Limit attempts (0x36 exceeded number of attempts), then enforce a delay (0x37) that persists across resets",
          "Avoid one secret algorithm for the whole fleet: per-ECU keys in an HSM or 0x29 certificate-based authentication",
        ],
      },
      {
        id: "throughput",
        question:
          "Roughly how long does a 1 MB application take to transfer over classic CAN at 500 kbit/s, and what would you change if that is too slow?",
        keyPoints: [
          "About 4500 frames/s × 7 bytes ≈ 31.5 kB/s payload, so more than 33 s before STmin and flash programming time",
          "Tune STmin/block size, and overlap flash writes with reception",
          "CAN FD (64-byte frames) or DoIP over Ethernet for large ECUs",
        ],
      },
      {
        id: "dtc",
        question: "Why do flashing sequences send 85 02 and 28 03 01 to all ECUs first?",
        keyPoints: [
          "85 02 stops DTC storage so missing messages during flashing do not set faults",
          "28 03 01 disables normal communication, freeing bus bandwidth for the transfer",
          "Both are turned back on (85 01, 28 00 01) at the end",
        ],
      },
    ],
    lessons: ["uds-diagnostics", "can-bootloader-flashing"],
  },

  // ─── AUTOSAR Classic ───────────────────────────────────────────────────────
  {
    slug: "autosar-signal-integration",
    title: "AUTOSAR integration bugs: a speed signal",
    category: "system-design",
    level: "intermediate",
    minutes: 12,
    prompt: `On an AUTOSAR Classic ECU, a hill-start-assist software component reads \`VehicleSpeed\` (16 bits, 0.01 km/h per bit) through the RTE; the signal comes from the brake ECU over CAN. Integration found three problems:

1. For the first 300 ms after the ECU boots, hill-start assist sometimes clamps the brakes while the car is rolling at 30 km/h. Its runnable treats speed < 2 km/h as "stopped".
2. After the network database was converted from DBC to ARXML, 123.45 km/h arrives as 146.40 km/h; small speeds jump around.
3. To "save latency", another team proposes reading the speed from a global variable written by a component on the same ECU, bypassing the RTE.

Explain each problem in terms of the RTE and the communication stack, and how you would fix it.`,
    rubric: [
      {
        id: "rteread",
        label:
          "Problem 1: the runnable acts on the initial value 0 before the first frame arrives; check Rte_Read's return (RTE_E_NEVER_RECEIVED, RTE_E_MAX_AGE_EXCEEDED) and choose a safe default (no intervention)",
        critical: true,
      },
      {
        id: "byteorder",
        label: "Problem 2: byte order/start-bit mismatch (Intel vs Motorola) from the DBC→ARXML conversion: 0x3039 read as 0x3930 = 14640",
        critical: true,
      },
      {
        id: "stack",
        label: "Describes the path: SWC → RTE → COM → PduR → CanIf → Can driver, and COM's packing, scaling and reception timeouts",
      },
      {
        id: "global",
        label:
          "Problem 3: bypassing the RTE hides the dependency from timing and safety analysis and breaks remapping the component to another ECU; the RTE call may already be a plain copy on the same ECU",
      },
      { id: "config", label: "Fixes go into the ARXML/configuration and regenerated code, never edits to generated files" },
      { id: "implicit", label: "Mentions explicit vs implicit access (consistent inputs for a preempted runnable, at the cost of copies)" },
    ],
    modelAnswer: `**1. Acting on a signal that was never received.** Until COM has received the first frame, the RTE returns the configured initial value (here 0, i.e. "stopped"). \`Rte_Read_VehicleSpeed_Value\` reports that through its return value: **\`RTE_E_NEVER_RECEIVED\`** before the first reception, **\`RTE_E_MAX_AGE_EXCEEDED\`** when COM's reception timeout has expired. The runnable ignored it. Fix:

\`\`\`c
void HillStart_Run10ms(void)
{
    uint16 speed;
    boolean hold = FALSE;

    if (Rte_Read_VehicleSpeed_Value(&speed) == RTE_E_OK) {
        hold = (speed < HOLD_BELOW_RAW) ? TRUE : FALSE;   /* 2.00 km/h = 200 */
    }
    /* no valid speed: safe default is no intervention */
    (void)Rte_Write_HoldRequest_Value(hold);
}
\`\`\`
Also check that COM has a reception timeout configured for the signal, so a brake ECU that stops sending is detected as well.

**2. Byte order lost in the DBC→ARXML conversion.** 12345 (0x3039) packed little-endian (Intel) is bytes \`39 30\`. Decoded as big-endian (Motorola) it reads 0x3930 = 14640, i.e. 146.40 km/h: the low byte has become the high byte, which is why small changes jump around. DBC files give a Motorola signal's most significant bit as the start bit, and tools disagree about conventions, so conversions are a classic source of this. Fix the signal's byte order and start bit in the ARXML (and check scaling: physical = raw × factor + offset) and regenerate; compare the packed bytes against the sender's layout.

**3. Don't bypass the RTE.** Components talk only through their ports so that they can be mapped to any ECU: if both are on this ECU, the generated \`Rte_Read\` may already be a plain copy, so the latency saved is close to nothing. A global variable hides the dependency from timing and safety analysis and breaks the day the producer moves to another ECU. If consistency under preemption matters, use **implicit** access (\`Rte_IRead\`), which copies inputs once before the runnable starts.

**The path, for the record:** sender SWC → RTE → COM (packs signals into the I-PDU, transmission mode, update bits) → PduR → CanIf (PDU to CAN ID and buffer) → Can driver → bus, and the reverse on the receiver, where COM unpacks, scales and runs the reception timeout. All of it is configured in ARXML and generated: fix the configuration, never the generated \`*_Cfg.c\` files.`,
    pitfalls: [
      "Fixing problem 1 with a start-up delay instead of checking the RTE status",
      "Editing the generated COM configuration code by hand",
      "Treating the 146.40 km/h as a scaling-factor error",
    ],
    followUps: [
      {
        id: "task",
        question: "Under load the 10 ms runnable sometimes runs 40 ms late. Where do you look?",
        keyPoints: [
          "The runnable-to-task mapping in the configuration sets its priority and timing",
          "A 10 ms runnable mapped to a low-priority or background task misses deadlines under load",
          "Check the OS task configuration and timing protection",
        ],
      },
      {
        id: "cdd",
        question: "When is a complex device driver the right choice instead of a standard BSW stack?",
        keyPoints: [
          "Hardware with tight timing or no standard module (e.g. injection control, a custom sensor protocol)",
          "A sanctioned escape hatch that may access hardware directly",
          "It still needs a defined interface to the RTE and the same analysis as other code",
        ],
      },
      {
        id: "wdgm",
        question: "How would WdgM catch a runnable that silently stops being called?",
        keyPoints: [
          "WdgM supervises that runnables run often enough and in the right order (checkpoints)",
          "On a violation it stops triggering the watchdog, leading to a reset or safe state",
          "Supervision is configured per supervised entity",
        ],
      },
    ],
    lessons: ["autosar-classic", "can-basics"],
  },

  // ─── DO-254 ────────────────────────────────────────────────────────────────
  {
    slug: "do-254-fpga-review",
    title: "Review a DAL A FPGA verification plan (DO-254)",
    category: "safety-review",
    level: "senior",
    minutes: 15,
    prompt: `A flight control computer uses an **SRAM-based FPGA** to implement the cross-channel voter and the SPI link to the processor. The system safety assessment assigns **DAL A**. The FPGA team's plan:

- Requirements-based tests run in HDL simulation; "100 % statement coverage" is reached by adding extra tests written against the HDL where requirements tests leave gaps.
- Synthesis and place-and-route are not assessed: "the vendor's tools are widely used".
- The register map shared with the software team lives in a spreadsheet the FPGA team edits as needed.
- The voter's output during reset "is whatever the flip-flops power up to" and isn't in the requirements.
- Single event upsets are "not applicable: the design has no RAM".

You are the reviewer. What do you accept, what do you reject, and what must the plan add before you sign it?`,
    rubric: [
      {
        id: "device",
        label: "Rejects simulation-only verification: requirements must also be verified on the programmed device under realistic timing",
        critical: true,
      },
      {
        id: "coverage",
        label:
          "Coverage tests written against the HDL don't count as requirements-based; uncovered elements must be analysed (elemental analysis / Appendix B additional assurance for DAL A)",
        critical: true,
      },
      {
        id: "tools",
        label: "Requires a tool assessment: the synthesis argument only holds if device-level tests are thorough; otherwise qualification",
      },
      {
        id: "icd",
        label:
          "The hardware/software interface (register map, reset values, interrupts, timing) must be one controlled document both teams verify against",
      },
      {
        id: "derived",
        label: "The reset output state is a derived requirement and must be specified and fed back to the system safety assessment",
      },
      {
        id: "seu",
        label:
          "SEUs apply: the configuration memory of an SRAM-based FPGA is SRAM; needs scrubbing, ECC/TMR, or a flash/antifuse device, with upset rates in the safety analysis",
      },
    ],
    modelAnswer: `**Reject or require changes on all five points.**

1. **Simulation alone is not verification.** Simulation of the HDL or the post-layout netlist is useful, but DO-254 needs the requirements verified on the **actual programmed device**, because synthesis, timing and the physical part can change behaviour. Add device-level tests (normal and abnormal: invalid inputs, error injection, reset during operation, clock and timing corners), traced to requirements.

2. **Coverage padding defeats the purpose.** For DAL A, DO-254's Appendix B asks for **additional design assurance**. **Elemental analysis** shows that the *requirements-based* tests exercise every element of the design. Tests written against the HDL to fill coverage gaps prove only that the HDL does what the HDL says. Each gap must be analysed: a missing requirement (add it, and possibly a derived requirement), a missing test, or dead logic to remove. Other Appendix B options (architectural mitigation such as dissimilar monitors, formal methods) can complement it.

3. **Tools need an assessment.** "Widely used" is not an argument. If the synthesis and place-and-route output is not independently verified, the tools may need qualification. The usual argument is that device-level testing against the requirements would catch a synthesis error, which only holds once point 1 is fixed and those tests are thorough. Simulation tools used for verification credit need the same care.

4. **The register map must be a controlled interface document.** Register layout, reset values, interrupt behaviour and timing belong in one document under configuration management that the FPGA and software teams both verify against. A spreadsheet one team edits at will is how a driver and an FPGA end up disagreeing about a bit after a revision.

5. **The reset output is a derived requirement.** "Whatever the flip-flops power up to" for a voter output is an unspecified behaviour of a DAL A function. Specify the safe output during and after reset, verify it, and feed it to the **system safety assessment**.

6. **SEUs apply.** In an SRAM-based FPGA the **configuration memory itself is SRAM**: an upset can change the circuit until it is reconfigured. Options: configuration **scrubbing** (read back, check against ECC/CRC, rewrite corrupted frames), TMR for critical registers, monitors, or a flash-based or antifuse device for the critical function, with upset rates in the safety analysis.

**Also check:** the PHAC agreed with the authority, a hardware accomplishment summary at the end, and evidence for any licensed IP (for example the SPI core) sufficient for DAL A.`,
    pitfalls: [
      "Accepting 100 % code coverage without asking how it was reached",
      "Forgetting that the configuration memory of an SRAM FPGA is itself upset-prone",
      "Treating the HW/SW interface as the software team's problem",
      "Leaving reset behaviour to the implementation instead of the requirements",
    ],
    followUps: [
      {
        id: "simple",
        question: "Could this FPGA be classified as 'simple hardware' to reduce the process?",
        keyPoints: [
          "Simple only if comprehensive tests and analyses can show correct behaviour under all foreseeable conditions",
          "A voter plus an SPI interface with state machines is almost certainly complex",
          "Complex hardware needs the full design assurance process",
        ],
      },
      {
        id: "softcore",
        question: "Next year the design adds a soft-core processor running monitoring code. What changes for certification?",
        keyPoints: [
          "The processor's HDL (often licensed IP) is hardware under DO-254",
          "The code running on it is software under DO-178C",
          "Both need assurance at the DAL the function needs, and a controlled interface between them",
        ],
      },
      {
        id: "cots",
        question: "Why doesn't the processor on the same board need a DO-254 life cycle like the FPGA?",
        keyPoints: [
          "COTS devices are handled through component selection, usage-domain analysis and service experience",
          "DO-254 is applied to custom micro-coded components (FPGAs, PLDs, ASICs) whose design the applicant develops",
          "The FAA and EASA recognise this through AC 20-152A / AMC 20-152A",
        ],
      },
    ],
    lessons: ["do-254-hardware", "do-178c", "redundancy-and-voting"],
  },

  // ─── SOTIF ─────────────────────────────────────────────────────────────────
  {
    slug: "sotif-aeb-triggering",
    title: "Phantom braking with no fault (SOTIF)",
    category: "safety-review",
    level: "advanced",
    minutes: 15,
    prompt: `A camera-and-radar automatic emergency braking (AEB) function has completed its ISO 26262 work: ASIL assigned, safety mechanisms in place, no open faults. Field data now shows (a) hard phantom braking under some motorway bridges and over certain manhole covers, and (b) late or no braking for pedestrians when driving towards a low sun. The programme manager says: "Nothing failed, the ISO 26262 case is closed, so this is a performance tweak, not a safety issue."

Respond. Explain what kind of problem this is, how you would analyse and reduce it, and how you would show the result is acceptable, including a rough number for how much driving evidence a validation target implies.`,
    rubric: [
      {
        id: "insufficiency",
        label:
          "Distinguishes faults (ISO 26262) from functional insufficiencies of the intended function (ISO 21448, SOTIF): nothing failed, the design is insufficient in those situations",
        critical: true,
      },
      {
        id: "triggers",
        label:
          "Names the triggering conditions (metal bridge joints/manhole covers → radar sees a stationary object; low sun → camera saturates) and the specification vs performance insufficiency distinction",
      },
      {
        id: "areas",
        label:
          "Uses the four scenario areas: move known unsafe (2) to safe (1) by design change or restriction, and discover unknown unsafe (3) through exploration",
      },
      {
        id: "target",
        label:
          "Acceptance criterion → validation target; e.g. < 1 hazardous event per 10⁷ km at 95 % confidence with zero events needs ≈ 3.0 × 10⁷ km (−ln 0.05 ≈ 3), more if events are seen",
        critical: true,
      },
      {
        id: "evidence",
        label:
          "Combines evidence because driving alone is infeasible: scenario-based tests, validated simulation, HIL/proving ground, replay and shadow mode, field monitoring",
      },
      {
        id: "measures",
        label:
          "Measures: sensor diversity and cross-plausibility, self-monitoring of competence (glare, blockage), ODD restrictions, with requirements, tests and traceability like ISO 26262 mechanisms",
      },
    ],
    modelAnswer: `**This is a safety issue, just not an ISO 26262 one.** ISO 26262 covers hazards from **faults**: hardware failures and software that behaves other than specified. Here every component works as designed; the **intended functionality is insufficient** in some situations. That is exactly the scope of **ISO 21448 (SOTIF)**: absence of unreasonable risk from functional insufficiencies or reasonably foreseeable misuse. The two standards are applied together; closing one says nothing about the other.

**Analyse: triggering conditions and insufficiencies.**
| Triggering condition | Insufficiency | Hazardous behaviour |
|---|---|---|
| Metal bridge joint, manhole cover | Radar return looks like a stationary object (performance) | Phantom braking at speed |
| Low sun ahead | Camera saturates (performance) | Missed pedestrian, late or no braking |

Also ask whether the **specification** covered these scenarios at all (a specification insufficiency), and look for more triggering conditions from sensor physics, previous systems' field data, simulation and structured brainstorming.

**Reduce: work the four areas.** These are now **known unsafe (area 2)** scenarios. Move them to **known safe (area 1)** by:
- **design**: cross-plausibility between radar and camera (require camera confirmation before hard braking on a radar-only stationary object), better sensors or algorithms;
- **self-monitoring**: detect glare or low confidence and degrade or warn the driver;
- **restriction**: limit the function's operational design domain where it can't perform;
then **verify** that each measure works. In parallel, search **area 3 (unknown unsafe)** by large-scale simulation with varied parameters and field monitoring, and treat what you find as known.

**Show it is acceptable: acceptance criterion and validation target.** Agree a criterion, e.g. fewer than 1 hazardous braking event per 10⁷ km, compared with a reference. If events are random at a constant rate (Poisson) and none is observed, 95 % confidence needs about **3.0 × 10⁷ km** (−ln 0.05 ≈ 3.0); one observed event raises it to about 4.7 × 10⁷ km. Repeating that after every significant change is infeasible by driving alone, so combine **scenario-based testing**, **simulation validated against real sensor data**, **HIL and proving-ground** tests, **recorded-data replay and shadow mode**, and **field monitoring** after release.

**Firmware's share:** the plausibility checks, blockage and glare detection, ODD limiting and handover logic, and the data recording for field monitoring are firmware. They need requirements, tests and traceability like any ISO 26262 safety mechanism.`,
    pitfalls: [
      "Agreeing that 'no fault' means 'no safety issue'",
      "Proposing only more test kilometres, without design changes or ODD restriction",
      "Quoting validation distances without stating the acceptance criterion and confidence level behind them",
      "Treating SOTIF as a test campaign at the end instead of analysis that shapes the design",
    ],
    followUps: [
      {
        id: "misuse",
        question: "Drivers start relying on AEB to stop for every object. Is that in scope?",
        keyPoints: [
          "Yes: SOTIF includes reasonably foreseeable misuse by people",
          "Mitigate with clear limits, driver monitoring and HMI warnings",
          "Treat it as a triggering condition in the analysis",
        ],
      },
      {
        id: "dataset",
        question: "The perception model has 99 % recall on the test set. Why isn't that enough evidence?",
        keyPoints: [
          "Averages hide per-scenario performance (children, wheelchairs, night, glare)",
          "Training and test data must cover the ODD and stay separate",
          "Measure per scenario and per triggering condition",
        ],
      },
      {
        id: "shadow",
        question: "What does shadow mode give you, and what are its limits?",
        keyPoints: [
          "New software runs alongside production in customer vehicles, decisions logged but not acted on",
          "Large real-world exposure and discovery of unknown triggering conditions",
          "It can't show what would have happened had the new software acted; needs logging bandwidth and analysis",
        ],
      },
    ],
    lessons: ["sotif-iso-21448", "iso-26262-fundamentals"],
  },
];
