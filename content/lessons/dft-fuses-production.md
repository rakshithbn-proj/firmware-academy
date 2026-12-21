## Testing millions of chips, quickly

Every chip that ships has been tested, and the test equipment is expensive: on an automated test
equipment (ATE) system, seconds of test time per part add up to real cost at millions of parts. The
hardware therefore contains **design-for-test (DFT)** structures that make testing fast and thorough,
and **fuses** that record what each individual part needs. Firmware engineers meet both: firmware
triggers self-tests, reads and programs fuses, implements test modes for the factory, and must make
sure none of it can be abused in the field.

## Scan chains

Almost every flip-flop in a digital design is built as a **scan flip-flop**: a normal flip-flop with a
multiplexer in front. In test mode, the flip-flops are connected head-to-tail into long **scan chains**,
turning the whole design into a shift register:

1. **Shift in** a test pattern through the chains, setting every flip-flop to a chosen value.
2. **Capture**: run one (or two, for at-speed tests) functional clock cycles, so the logic between the
   flip-flops computes its outputs and the flip-flops capture them.
3. **Shift out** the captured values (while shifting in the next pattern) and compare with the
   expected result.

Tools generate the patterns automatically (ATPG, automatic test pattern generation) to detect modelled
faults: **stuck-at** faults (a node permanently 0 or 1) and **transition** faults (a node too slow to
switch, caught by at-speed capture). Compression logic on the chip lets a few tester pins drive hundreds
of internal chains, cutting test time.

What it means for firmware:

- During ATE scan testing, firmware does not run at all: the tester controls the chip directly.
- Scan gives access to every flip-flop, including those holding keys and security state. Production
  parts must **disable or lock scan access**, typically through fuses and the device's lifecycle state,
  and the chip should clear secrets when entering test mode.
- The same chains provide **scan dumps** for debugging hung silicon, as described in the bring-up
  lesson.

## Built-in self-test

**BIST** puts the tester on the chip, so it can run at full speed, without an ATE, and also in the
field.

**Memory BIST (MBIST)** tests the chip's SRAMs (caches, buffers, register files) with **March
algorithms**: sequences of reads and writes that sweep the memory up and down. March C-, shown here in
software form, detects stuck-at, transition, address-decoder and many coupling faults in 10 operations
per cell. It compiles and was tested on the host against a simulated memory with an injected stuck-at-0
cell, stuck-at-1 cell, and a coupling fault in each direction:

```c
/* March C-: {up(w0); up(r0,w1); up(r1,w0); down(r0,w1); down(r1,w0); up(r0)}
 * Detects stuck-at, transition, address-decoder and many coupling faults in 10n operations. */
static int march_c_minus(unsigned int n, unsigned int *fail_addr)
{
	unsigned int i;

#define CHECK(a, v) do { if (mem_read(a) != (v)) { *fail_addr = (a); return -EIO; } } while (0)
	for (i = 0; i < n; i++)			/* M0: ascending, write 0 */
		mem_write(i, 0);
	for (i = 0; i < n; i++) {		/* M1: ascending, read 0, write 1 */
		CHECK(i, 0);
		mem_write(i, 1);
	}
	for (i = 0; i < n; i++) {		/* M2: ascending, read 1, write 0 */
		CHECK(i, 1);
		mem_write(i, 0);
	}
	for (i = n; i-- > 0;) {			/* M3: descending, read 0, write 1 */
		CHECK(i, 0);
		mem_write(i, 1);
	}
	for (i = n; i-- > 0;) {			/* M4: descending, read 1, write 0 */
		CHECK(i, 1);
		mem_write(i, 0);
	}
	for (i = 0; i < n; i++)			/* M5: ascending, read 0 */
		CHECK(i, 0);
#undef CHECK
	return 0;
}
```

In hardware, an MBIST controller runs the same kind of algorithm on every memory in parallel. Large
memories have **spare rows and columns**: when MBIST finds a failing cell, the repair logic maps a spare
in its place, and the repair information is stored in fuses so it is applied at every power-up
(built-in self-repair).

**Logic BIST (LBIST)** uses the scan chains with an on-chip pseudo-random pattern generator and a
signature register (MISR) that compresses the responses into one value to compare with the expected
signature. Because it needs no tester, LBIST can run at every power-up or periodically in the field.
Automotive and other safety-critical chips use it to detect latent faults during operation, as safety
standards such as ISO 26262 expect.

Firmware's role: start MBIST or LBIST at boot or at defined intervals, wait for completion with a
timeout, read the result registers, report failures through the safety or error-reporting path, and
restore the state the test destroyed (LBIST overwrites every flip-flop, so it typically runs during a
reset sequence).

## eFuses and OTP

**eFuses** are one-time programmable bits: programming one forces a permanent change, by
electromigration in a fuse link, or by breaking down a thin oxide in an **antifuse**. They cannot be
reverted. At every power-up, a fuse controller **senses** the array and copies it into shadow registers
that hardware and firmware read.

| Fuse content | Programmed | Used by |
|---|---|---|
| Unique chip ID, wafer and lot position | Wafer test | Traceability, key derivation |
| Analog trims (reference voltages, oscillator frequency, sensor offsets) | Wafer or final test, after measurement | Hardware at power-up |
| Memory repair information | After MBIST at test | Repair logic at power-up |
| Feature and SKU configuration (cores enabled, maximum frequency) | Final test, after speed binning | Boot firmware, drivers |
| Root key hashes, key revocation, security version | Manufacturing or product provisioning | Boot ROM, security firmware |
| Lifecycle state and debug disable | End of manufacturing | Boot ROM, debug logic |

Irreversibility drives every rule for fuse-programming firmware:

```c
#define FUSE_ROWS	16

/* Program 'want' into a fuse row. Fuses only go 0 -> 1, so some requests are impossible. */
static int fuse_program_row(unsigned int row, uint32_t want)
{
	uint32_t have, todo;
	unsigned int bit;

	if (row >= FUSE_ROWS || (fuse_locked & (1u << row)))
		return -EPERM;			/* row locked after production programming */
	have = fuse_sense(row);
	if (have & ~want)
		return -EINVAL;			/* would need a blown fuse to become unblown */
	todo = want & ~have;
	if (!todo)
		return 0;			/* already programmed: safe to call again */
	if (!fuse_supply_ok())
		return -EAGAIN;			/* programming voltage missing or unstable */

	for (bit = 0; bit < 32; bit++)
		if ((todo & (1u << bit)) && fuse_burn_bit(row, bit))
			return -EIO;

	if (fuse_sense(row) != want)		/* re-sense and verify */
		return -EIO;
	return 0;
}
```

This routine was tested on the host, including a brown-out that stopped programming after two of four
bits and a retry that completed the row. Its rules:

- **Fuses only go from 0 to 1.** A request that would need a 1 to become 0 is refused before anything
  is blown, rather than half-applied.
- **Idempotent.** Asking for what is already there succeeds without blowing anything, so a test station
  can safely rerun a step after an interruption.
- **Check the programming supply first.** Programming needs a specific voltage or current; blowing with
  a weak supply can leave fuses partly programmed, sensing differently at different temperatures.
- **Verify by re-sensing**, and design the data so a partially programmed row is detectable: redundancy
  (each logical bit in several fuses, or ECC over a row) is common for anything that matters.
- **Lock rows** once their content is final, so even later firmware bugs cannot change them.
- **Keep fuse programming out of field firmware** where possible, or behind strict conditions. A bug that
  blows the wrong fuse on customer devices cannot be fixed by an update.

### Lifecycle states

Many chips keep a **lifecycle state** in fuses that only moves forward, for example: blank (fresh from
the fab, test access open), manufacturing (test and provisioning), production (debug locked, secure boot
enforced), and a return state for failure analysis that can reopen debug only after wiping secrets.
The boot ROM reads the state first and decides which test modes, debug ports and boot sources are
allowed.

## The production test flow

| Stage | Where | What is tested |
|---|---|---|
| Wafer sort | ATE with probe card, on the bare wafer | Scan, MBIST, basic parametrics; analog trims measured and fused; failing dies marked |
| Final test | ATE, packaged part | Repeat at temperature; speed binning; SKU fuses programmed |
| System-level test | Real system board running firmware | Boots real software to catch faults that structural tests miss |
| Board test | Manufacturing line for the product | Assembly faults (boundary scan, in-circuit test), functional test, calibration, provisioning |

At board level, firmware is usually central: a **factory test mode** or dedicated test image accepts
commands from the test station over UART, USB or the debug port, runs self-tests, drives peripherals for
measurement, performs calibration and provisioning, then locks itself away.

### Calibration

Analog parts are not identical. A two-point calibration measures the response at two known inputs and
stores a gain and offset for the device. This version uses fixed point and was checked on the host with
references at 0.1 V and 3.1 V; for the codes measured in the test (124 and 3843 on a 12-bit ADC) it
gives 806.67 µV per count and an offset of −26 µV:

```c
struct adc_cal {
	int32_t gain_q16;		/* microvolts per count, Q16.16 fixed point */
	int32_t offset_uv;		/* microvolts at code 0 */
};

/* Measured on the test station: codes read with two precise reference voltages applied. */
static struct adc_cal adc_calibrate(int32_t code_lo, int32_t uv_lo, int32_t code_hi, int32_t uv_hi)
{
	struct adc_cal c;

	c.gain_q16 = (int32_t)(((int64_t)(uv_hi - uv_lo) << 16) / (code_hi - code_lo));
	c.offset_uv = uv_lo - (int32_t)(((int64_t)code_lo * c.gain_q16) >> 16);
	return c;
}

static int32_t adc_to_uv(const struct adc_cal *c, int32_t code)
{
	return c->offset_uv + (int32_t)(((int64_t)code * c->gain_q16) >> 16);
}
```

Chip-level trims measured on the ATE go into fuses. Board-level calibration (sensor offsets, RF power
tables, display colour) goes into protected flash or EEPROM, with a checksum and a version so firmware
can detect missing or corrupt data and fall back to safe defaults rather than wildly wrong values.

### Provisioning and locking

The last steps on the line are irreversible in practice:

1. Write identity: serial number, MAC addresses, device certificates and keys (generated in or injected
   from a hardware security module, never stored in plain form on the test PC).
2. Program security fuses: root key hash, secure boot enable.
3. Disable factory test commands and move the lifecycle state to production.
4. Verify the locked state: try the test commands and debug access, and confirm they are refused.

## Design checklist for test firmware

- Every test command has a bounded execution time and a clear pass/fail result, because test time is
  money and stations run unattended.
- Steps are **idempotent and resumable**: power can fail at any point on a production line.
- Results and calibration data are logged by serial number for traceability.
- Test modes **cannot be re-enabled** in the field without an authenticated, logged process.
- Fuse maps and calibration formats are versioned and documented, because they outlive the engineers who
  defined them.

## References

- M. Bushnell and V. Agrawal, *Essentials of Electronic Testing for Digital, Memory and Mixed-Signal VLSI Circuits* (Springer, 2000): scan, ATPG and BIST.
- IEEE 1149.1-2013 (JTAG boundary scan), IEEE 1500-2005 (embedded core test) and IEEE 1687-2014 (IJTAG instrument access).
