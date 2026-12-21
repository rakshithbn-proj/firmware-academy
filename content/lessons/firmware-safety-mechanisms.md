## What safety mechanisms are for

ISO 26262 (see the fundamentals lesson) assigns each safety goal an ASIL and requires the system to
detect or control faults that could violate it. Software bugs are handled mainly by process: requirements,
reviews, testing. **Random hardware faults** cannot be designed out: a cosmic-ray neutron flips a RAM
bit, a transistor degrades, a clock stops. Safety mechanisms in hardware and firmware detect these faults
and bring the system to a **safe state** in time.

"In time" has a precise meaning. The **fault tolerant time interval (FTTI)** is how long a fault can
persist before it can cause a hazard. Detecting the fault and completing the reaction must together take
less than the FTTI. If a steering assist motor can produce a dangerous torque 50 ms after a fault, a
watchdog that notices a hung task after 100 ms does not help.

## Matching mechanisms to fault models

| Fault | Typical mechanisms |
|---|---|
| Bit flips in RAM, caches, flash | ECC (single-error correct, double-error detect), periodic scrubbing, startup memory tests |
| Wrong results from the CPU itself | Lockstep cores, software test libraries run periodically |
| Task hung, too slow, or running in the wrong order | Windowed or question-and-answer watchdog, program flow monitoring |
| One software component corrupting another | MPU partitioning, timing protection (freedom from interference) |
| Corrupted, lost, repeated or delayed messages | End-to-end (E2E) protection with CRC, counter and timeout |
| Clock too fast, too slow or stopped | Clock monitors comparing against an independent oscillator |
| Supply out of range | Voltage monitors, often in an external system basis chip (SBC) |
| Peripheral or configuration register corrupted | Periodic read-back and compare, register locking |
| Latent faults in the safety mechanisms themselves | Startup self-tests of the mechanisms (inject a fault, check it is caught) |

ISO 26262 part 5 quantifies how well a mechanism works as **diagnostic coverage**: the fraction of faults
it detects, typically rated low (60 %), medium (90 %) or high (99 %). Higher ASILs need higher coverage,
which is why ASIL D designs combine several mechanisms.

**Going deeper:** how diagnostic coverage is quantified in an FMEDA and feeds the SPFM and LFM metrics is in [Safety Analysis: FMEA, FTA, FMEDA and Diagnostic Coverage](/lessons/safety-analysis#fmeda-and-the-iso-26262-hardware-metrics).

## Watchdogs and program flow monitoring

A simple watchdog only proves that something kicks it. A task stuck in a loop that happens to contain
the kick, or a timer interrupt kicking it while the main loop is dead, defeats it. Safety watchdogs are
stricter:

- **Windowed watchdog**: the trigger must arrive inside a time window. Too early is as much a failure as
  too late, so a runaway loop kicking continuously is caught.
- **Question-and-answer watchdog**: the watchdog (often in the external SBC) sends a challenge, and
  firmware must compute the correct response, which proves the CPU still executes correctly.
- **Independent clock and reset path**: an external watchdog keeps working if the microcontroller's
  own clock fails.

**Program flow monitoring** checks the software, not just the hardware. Supervised entities report
checkpoints, and a watchdog manager (AUTOSAR's WdgM is one standard implementation) checks three things:
**alive supervision** (each periodic task reports often enough), **deadline supervision** (the time
between two checkpoints is within limits) and **logical supervision** (checkpoints arrive in an allowed
order). Only when all supervised entities are healthy does the manager trigger the hardware watchdog.

## Lockstep cores

In a **lockstep** pair, two identical cores execute the same instructions; a comparator checks their
outputs every cycle and signals a fault on any mismatch. **Delayed lockstep** runs the second core a
couple of cycles behind, so a single disturbance (a voltage glitch, a particle strike on shared logic)
hits the two cores at different points in the instruction stream and shows up as a mismatch. Cores such
as the Arm Cortex-R5 and Cortex-R52 are offered in lockstep configurations, and automotive
microcontrollers commonly build their safety story around them.

Lockstep detects; it does not correct. The mismatch goes to a fault collection unit, which triggers the
configured reaction: an interrupt, a reset, or driving outputs to the safe state. Where lockstep is not
available, a **software test library** runs instruction sequences with known results periodically,
reaching lower coverage at a cost in CPU time.

## Freedom from interference

Mixing software of different ASILs, or ASIL and non-safety (QM) software, on one microcontroller is
allowed only if the lower-integrity software cannot disturb the higher one. ISO 26262 asks for freedom
from interference in three dimensions:

| Dimension | Threat | Mechanism |
|---|---|---|
| Spatial | QM code writes into ASIL data or stack | MPU regions per partition; AUTOSAR OS memory protection |
| Temporal | QM code hogs the CPU or blocks an ASIL task | OS timing protection (execution budgets), deadline supervision, priorities |
| Communication | Corrupted or stale data passed between partitions or ECUs | E2E protection, plausibility checks |

The MPU must be configured so that each partition can write only its own data and stack, with
peripheral access granted only to the partition that owns the device. A memory protection fault then
becomes a detected fault with a defined reaction, instead of silent corruption.

## End-to-end protection

Communication stacks and buses are usually developed to QM, and frames pass through gateways, switches
and drivers that may corrupt, drop, repeat, delay or misroute them. **E2E protection** adds a check that
only the sender and the receiving application understand, so everything in between needs no safety
qualification. AUTOSAR defines several E2E profiles that combine a CRC, a sequence counter and a data
ID; the code below follows the same principles with a CRC-8 and a 4-bit counter. It compiles and passes
host tests, including the CRC's published check value (0x4B for the ASCII string "123456789"):

```c
/* CRC-8 SAE J1850: polynomial 0x1D, initial value 0xFF, final XOR 0xFF. */
static uint8_t crc8_j1850(const uint8_t *data, size_t len, uint8_t crc)
{
	size_t i;
	int bit;

	for (i = 0; i < len; i++) {
		crc ^= data[i];
		for (bit = 0; bit < 8; bit++)
			crc = (crc & 0x80) ? (uint8_t)((crc << 1) ^ 0x1D) : (uint8_t)(crc << 1);
	}
	return crc;
}

/* Protected message: [0] CRC, [1] low nibble = counter, [2..7] payload. */
#define E2E_LEN 8

static uint8_t e2e_crc(uint16_t data_id, const uint8_t *msg)
{
	uint8_t id[2] = { (uint8_t)data_id, (uint8_t)(data_id >> 8) };
	uint8_t crc = crc8_j1850(id, 2, 0xFF);		/* data ID is in the CRC, not sent */

	return crc8_j1850(&msg[1], E2E_LEN - 1, crc) ^ 0xFF;
}

static void e2e_protect(uint16_t data_id, uint8_t *msg, uint8_t *counter)
{
	msg[1] = (uint8_t)((msg[1] & 0xF0) | (*counter & 0x0F));
	msg[0] = e2e_crc(data_id, msg);
	*counter = (uint8_t)((*counter + 1) & 0x0F);
}
```

```c
enum e2e_status { E2E_OK, E2E_REPEATED, E2E_OK_SOME_LOST, E2E_WRONG_SEQUENCE, E2E_ERROR, E2E_NO_DATA };

struct e2e_rx {
	uint16_t data_id;
	uint8_t last_counter;
	uint8_t max_delta;		/* largest counter jump still accepted (some frames lost) */
	bool synced;
};

static enum e2e_status e2e_check(struct e2e_rx *rx, const uint8_t *msg, bool received)
{
	uint8_t counter, delta;

	if (!received)
		return E2E_NO_DATA;		/* deadline monitoring counts these */
	if (msg[0] != e2e_crc(rx->data_id, msg))
		return E2E_ERROR;		/* corrupted, or a message from another sender */
	counter = msg[1] & 0x0F;
	if (!rx->synced) {
		rx->synced = true;
		rx->last_counter = counter;
		return E2E_OK;
	}
	delta = (uint8_t)((counter - rx->last_counter) & 0x0F);
	if (delta == 0)
		return E2E_REPEATED;		/* same frame again: stuck sender or replay */
	if (delta > rx->max_delta)
		return E2E_WRONG_SEQUENCE;	/* too many lost, or out of order */
	rx->last_counter = counter;
	return delta == 1 ? E2E_OK : E2E_OK_SOME_LOST;
}
```

What each element detects:

- **CRC**: corrupted bits.
- **Data ID** included in the CRC but not transmitted: a frame from a different sender or signal
  (masquerading, misrouting) fails the CRC even if its layout is identical.
- **Counter**: repetition (a stuck sender or a buffer resending old data), loss, and reordering.
  Accepting small jumps (`max_delta`) tolerates occasional lost frames without accepting large gaps.
- **Timeout** (the `received == false` case): a sender that stopped completely. The application counts
  consecutive missing or erroneous frames, and a state machine decides when the signal is invalid and
  when to resynchronise, to stop the system reacting to a single glitch.

The receiving application must then do something sensible with the status: keep the last valid value
for a short time, switch to a degraded mode, or enter the safe state, depending on the safety goal.

## Startup and periodic self-tests

Many faults are **latent**: a broken comparator or a stuck ECC logic causes no symptom until a second
fault arrives. Tests at startup (and periodically, for long drive cycles) find them:

- Hardware BIST (logic and memory, as in the DFT lesson), triggered by firmware during startup.
- RAM tests (March algorithms) on regions not covered by hardware BIST, and flash integrity checks
  (CRC or signature over the image).
- **Fault injection into the safety mechanisms**: write a value with a deliberate ECC error and check the
  error is reported; trigger the lockstep comparator's self-test; let the watchdog expire once in a
  controlled way and check that the reset cause is recorded.
- Checks of clocks, voltage monitors and the safe-state path (can the outputs actually be switched off?).

## Safe states and reactions

Every safety goal has a defined safe state, and it is not always "off". Switching off electric power
steering at speed is itself dangerous; the safe state may be a reduced-assist mode that the driver can
handle. Firmware implements the reaction chain: detect, decide, act within the FTTI, record a diagnostic
trouble code, and signal the driver where required. Test the chain end to end by injecting each fault
type, since a mechanism that detects a fault but reacts too slowly or wrongly provides no safety.

## References

- ISO 26262-5:2018, Annex D, *Evaluation of the diagnostic coverage* (mechanisms and their achievable coverage).
- ISO 26262-6:2018, Annex D, *Freedom from interference between software elements* (timing, memory, exchange of information).
- AUTOSAR, *E2E Protocol Specification* (AUTOSAR_PRS_E2EProtocol) and *Specification of Watchdog Manager* (AUTOSAR_SWS_WatchdogManager).
- ISO 26262-11:2018, *Guidelines on application of ISO 26262 to semiconductors* (lockstep cores, ECC, hardware safety mechanisms).
