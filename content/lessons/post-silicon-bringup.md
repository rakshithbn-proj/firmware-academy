## First samples on the bench

When the first packaged parts arrive, months of pre-silicon work meet reality. Bring-up is the
methodical process of getting a new chip (and usually a new board) from first power to running the
full software stack, while finding out which problems belong to the board, the silicon, or the
firmware. It goes fastest when it is planned and rehearsed before the samples arrive, as the
pre-silicon lesson described.

Preparation before first power:

- **Board checks without the chip powered**: resistance of every rail to ground, to catch shorts.
- **Current-limited bench supplies** (or the board's regulators with limits set low), so a short or a
  mis-sequenced rail does not destroy one of the few samples.
- **Debug access ready**: JTAG or SWD probe, scripts, the debugger configuration for the chip's debug
  topology, all tested on the FPGA or emulator.
- **Known-good test images**: a minimal program that runs from internal SRAM and blinks a GPIO or writes
  to the UART, plus the full firmware.
- **A written plan with expected results** for every step, and a log to record what was actually seen.

## The bring-up order

Work from the bottom up, and do not move on until a step is understood. Each step depends on the ones
before it, and skipping ahead turns one simple problem into several confusing ones.

| Step | What to check | Typical tools |
|---|---|---|
| 1. Power | Every rail at the right voltage, ramping in the specified order; current draw plausible | Multimeter, oscilloscope, supply current readout |
| 2. Clocks | Reference oscillator running at the right frequency and amplitude | Oscilloscope, frequency counter |
| 3. Reset and boot mode | Reset released after rails and clocks are stable; boot-mode pins read as intended | Oscilloscope, logic analyser |
| 4. Debug access | JTAG reads the expected IDCODE; debugger can halt the CPU and read registers | JTAG/SWD probe |
| 5. Boot ROM | ROM runs and reports progress (boot status register, UART, GPIO); fails over to recovery as designed | Debugger, UART |
| 6. Internal SRAM | Load and run a test program through the debugger | Debugger |
| 7. PLLs and clock tree | PLLs lock; clocks measured at outputs or through on-chip frequency counters | Debugger scripts, scope on clock-out pins |
| 8. DRAM | Controller and PHY initialised, training passes, memory tests pass across temperature and voltage | Firmware memory tests, training logs |
| 9. Boot from storage | Real boot chain from flash: ROM, first stage, main firmware | UART, debugger |
| 10. Peripherals one by one | Interrupts, timers, DMA, then I/O such as PCIe link training, USB, Ethernet, display | Drivers, protocol analysers |
| 11. Operating system | OS boots; drivers probe; stress tests | Full software stack |
| 12. Characterisation | Performance, power, thermal behaviour; voltage, frequency and temperature margins | Lab automation, thermal chambers |

### A first DRAM test

After DRAM training reports success, check the data and address connections before trusting the
memory for anything else. A wrong or shorted line on the board or package often hides behind
"random" crashes later. These tests compile and were run on the host against simulated memory with
injected faults: one stuck data bit, and every address line stuck low, stuck high or shorted to the next
line. Each fault was detected.

```c
/* Data bus: walk a single 1 through every bit at one address. Returns failing pattern or 0. */
static uint32_t test_data_bus(volatile uint32_t *addr)
{
	uint32_t pattern;

	for (pattern = 1; pattern != 0; pattern <<= 1) {
		WRITE(addr, pattern);
		if (READ(addr) != pattern)
			return pattern;
	}
	return 0;
}

/* Address bus: power-of-two offsets catch address lines stuck high, stuck low or shorted.
 * 'words' must be a power of two. Returns the failing word offset, or 0 if the bus is good. */
static uint32_t test_address_bus(volatile uint32_t *base, uint32_t words)
{
	const uint32_t pattern = 0xAAAAAAAA, antipattern = 0x55555555;
	uint32_t off, test;

	for (off = 1; off < words; off <<= 1)		/* the pattern at every power-of-two offset */
		WRITE(&base[off], pattern);
	WRITE(&base[0], antipattern);

	for (off = 1; off < words; off <<= 1)		/* a line stuck high or shorted to another */
		if (READ(&base[off]) != pattern)
			return off;

	WRITE(&base[0], pattern);
	for (test = 1; test < words; test <<= 1) {	/* one offset at a time: lines stuck low */
		WRITE(&base[test], antipattern);
		if (READ(&base[0]) != pattern)
			return test;
		for (off = 1; off < words; off <<= 1)
			if (off != test && READ(&base[off]) != pattern)
				return test;
		WRITE(&base[test], pattern);
	}
	return 0;
}
```

`WRITE()` and `READ()` are plain volatile 32-bit accesses on the target; in the host test they went
through the fault-injecting memory model.

- The **data bus test** writes a single 1 through every bit position. A stuck or shorted data line
  returns the wrong pattern immediately.
- The **address bus test** uses only power-of-two offsets, so each write exercises exactly one address
  line. If a line is stuck or shorted, two offsets alias to the same physical location, and writing one
  changes the other.
- These run in seconds. Afterwards, a full test (every location, several patterns, while varying
  temperature and voltage) checks the memory cells and the robustness of training.

## When nothing boots

The hardest day of bring-up is when the chip is powered and clocked, and nothing happens. Work through
the layers:

1. **Re-measure power, clocks and reset** at the chip's pins, not at the regulators. A rail sagging
   under load or a reset held by another device is far more common than a silicon bug.
2. **JTAG**: reading the IDCODE proves that the debug logic is powered and the scan chain is wired. If
   even that fails, suspect board wiring, debug power domain, or JTAG disabled by fuses.
3. **Halt and read state.** If the debugger can connect, halt the CPU and read the program counter and
   fault status. A PC in the boot ROM tells you how far it got. Many ROMs also write progress codes to a
   sticky register that survives reset.
4. **External debug without the CPU's help.** Arm CoreSight debug lets a probe sample the PC (through
   the PC sample register) and read memory over the debug access port even when the core is stuck.
   Trace, where available, shows the instructions leading up to the hang.
5. **Scan dumps.** If the chip is so stuck that even debug access fails, stop the clocks and use the
   **scan chains** from design-for-test (next lesson) to shift out the value of every flip-flop.
   Mapping the bits back to RTL signal names shows the internal state: a state machine waiting for an
   acknowledgement that never came, a bus transaction outstanding, a clock gate closed. Silicon debug
   engineers then reproduce that state in simulation.
6. Beyond that, failure analysis labs have physical techniques (focused ion beam edits, laser probing),
   but those take weeks and are reserved for the hardest cases.

## Silicon bug or firmware bug?

When something fails, the first question is who owns it. Evidence, not opinion, decides:

- **Run the same firmware on the emulator or FPGA.** If it fails there too, the bug is in the firmware
  or in the RTL logic, and full visibility makes it easy to find. If it passes there but fails on
  silicon, look at timing, analog behaviour, physical design or manufacturing.
- **Try several parts.** A failure on one sample out of ten suggests a manufacturing defect; on every
  sample, a design issue.
- **Sweep voltage, frequency and temperature.** A **shmoo plot** (pass/fail over a grid of voltage and
  frequency) separates timing problems, which move with voltage and frequency, from logic bugs, which
  do not.
- **Compare the register sequence with the specification and with simulation.** Many "silicon bugs"
  are a programming sequence the hardware designers never intended: a missing delay, a wrong order of
  enabling clock and reset.
- **Ask the designers early.** A two-line summary with the evidence often gets an answer in hours that
  would take days to work out alone.

## Errata and workarounds

Confirmed silicon bugs become **errata**, documented in an errata sheet for each revision: an ID, a
description, the conditions under which it occurs, its impact, the workaround, and the revisions
affected. Fixes come as new **steppings**: a **metal-layer fix** (A0 to A1, for example) rewires spare
cells and is relatively quick and cheap; a **base-layer respin** (A to B) changes the transistors and
takes much longer.

Firmware applies workarounds according to the chip revision it reads at boot:

```c
#define REV(major, minor)	((major) << 4 | (minor))	/* A0 = REV(0xA, 0), B1 = REV(0xB, 1) */

struct erratum {
	const char *id;			/* matches the errata sheet */
	uint32_t first_rev, last_rev;	/* affected range, inclusive */
	void (*apply)(void);
};

static const struct erratum errata[] = {
	{ "ERR-0012 PCIe L1 exit hangs link",     REV(0xA, 0), REV(0xA, 1), wa_pcie_l1_exit },
	{ "ERR-0031 DMA bursts >16 corrupt data", REV(0xA, 0), REV(0xB, 0), wa_dma_burst16 },
	{ "ERR-0040 SRAM retention unreliable",   REV(0xB, 0), REV(0xB, 0), wa_sram_retention },
};

static void apply_errata(void)
{
	uint32_t rev = read_chip_revision();	/* from an ID register or fuses */
	unsigned int i;

	for (i = 0; i < sizeof(errata) / sizeof(errata[0]); i++)
		if (rev >= errata[i].first_rev && rev <= errata[i].last_rev) {
			errata[i].apply();	/* and log errata[i].id, so reports show it */
		}
}
```

- **Key on revision ranges**, so a workaround stops being applied when the fix arrives.
- **Use the errata ID** in names, comments and logs, so anyone can find the full description.
- **Log which workarounds are active**: a bug report from the field then says exactly what code ran.
- Linux has the same pattern at scale; for example, arm64 kernels select CPU errata workarounds at boot
  according to the CPU's identification registers.

## Common failures

- **Moving on too fast**: starting DRAM work with a marginal power rail, then chasing memory errors for
  days.
- **No record of what was tried**: the same experiment repeated by three engineers. Keep a bring-up log.
- **Blaming silicon without evidence**: most early failures are board or firmware issues.
- **Workarounds applied unconditionally**: they then cost performance on fixed steppings, or break them.

## References

- IEEE 1149.1-2013, *Standard for Test Access Port and Boundary-Scan Architecture* (JTAG).
- Arm, *CoreSight Architecture Specification* v3.0 (IHI 0029).
- P. Mishra and F. Farahmandi (eds.), *Post-Silicon Validation and Debug* (Springer, 2019).
