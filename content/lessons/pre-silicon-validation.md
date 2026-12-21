## Firmware before the chip exists

A chip takes many months from tape-out to working samples, and the firmware has to be ready when the
first parts arrive: boot ROM, power and security firmware, drivers for bring-up. The boot ROM is worse
still. It is fixed in the silicon at tape-out, so **it must be finished and verified before the chip is
built**. Running firmware on pre-silicon platforms is how teams get there, and how they find hardware
bugs while the design can still be changed cheaply. This is often called **shifting left**.

## The platforms

| Platform | What it is | Typical speed | Visibility | Available |
|---|---|---|---|---|
| Virtual platform (functional model) | Software model of the SoC: QEMU, Arm Fast Models, SystemC/TLM models | Tens to hundreds of MIPS | Registers as modelled; no timing | Earliest, before RTL is complete |
| RTL simulation | The real hardware description, simulated cycle by cycle (commercial simulators, Verilator) | Hz to kHz for a large SoC | Every signal, every cycle | As soon as RTL exists |
| Emulation | RTL compiled onto special-purpose hardware (Palladium, Veloce, ZeBu class systems) | Around 1 MHz | Deep: signal traces over long windows | When RTL is stable enough to compile; expensive and shared |
| FPGA prototype | RTL synthesised onto FPGAs, often split across several | Tens of MHz | Limited: a few probed signals | Later; needs partitioning and substitutes for analog blocks |
| Hybrid | Fast CPU model connected to emulated or FPGA RTL for the rest | Mixed | Mixed | Used to boot software faster on emulated hardware |

The speeds are orders of magnitude, but they decide what is practical. Booting an operating system
takes billions of cycles. At 1 MHz in an emulator, 5 billion cycles take about 83 minutes; at 50 MHz on
an FPGA, under 2 minutes; at 100 Hz in RTL simulation, about 1.6 years. So RTL simulation runs short,
focused tests (the boot ROM, one driver's register sequence), emulation runs longer flows with full
visibility, and FPGAs run software stacks and long tests.

Each platform also differs from silicon in ways firmware must expect:

- **Virtual platforms** model what registers do, not when. Timing bugs, races with hardware and
  performance problems do not show up, and the model itself can have bugs or missing features.
- **RTL simulation** starts memories and some registers as unknown (`X`) values. Firmware that reads a
  register it never initialised may behave differently in simulation (where X can propagate or be
  forced to 0) than on silicon (where it is whatever the hardware powers up with).
- **Emulators and FPGAs** usually lack the analog parts: PLLs, PHYs, temperature sensors, fuses. They
  are replaced by fixed clocks and simple models, and run at a fraction of the real clock.

## Writing firmware that runs everywhere

The aim is **one firmware source, ideally one binary**, that runs on every platform, so tests written
pre-silicon run unchanged on the first chips. Platform differences are made explicit instead of
scattered through the code. A common pattern is a read-only register that each build of the design
ties to a different value. This code compiles and passes host tests with simulated registers:

```c
#define REG_PLATFORM_ID		0x0000F000u	/* tied off differently in each build of the design */
#define REG_SIM_CONSOLE		0x0000F004u	/* models and testbench print each byte written */
#define REG_TEST_STATUS		0x0000F008u	/* testbench ends the run when written */

enum platform { PLAT_SILICON, PLAT_FPGA, PLAT_EMULATOR, PLAT_RTL_SIM, PLAT_VIRTUAL };

struct platform_info {
	enum platform kind;
	uint32_t cpu_hz;		/* real clock on this platform */
	bool has_analog;		/* PLLs, PHYs, sensors: real only on silicon */
	bool fast_console;		/* magic register instead of a UART */
};

static const struct platform_info platforms[] = {
	[PLAT_SILICON]  = { PLAT_SILICON,  1000000000, true,  false },
	[PLAT_FPGA]     = { PLAT_FPGA,       50000000, false, false },
	[PLAT_EMULATOR] = { PLAT_EMULATOR,    1000000, false, true  },
	[PLAT_RTL_SIM]  = { PLAT_RTL_SIM,     1000000, false, true  },	/* simulated time */
	[PLAT_VIRTUAL]  = { PLAT_VIRTUAL,  1000000000, false, true  },
};

static const struct platform_info *plat;

static void platform_detect(void)
{
	uint32_t id = reg_read32(REG_PLATFORM_ID);

	plat = &platforms[id < sizeof(platforms) / sizeof(platforms[0]) ? id : PLAT_SILICON];
}
```

```c
/* Delays in real time units, derived from the platform's actual clock. */
static void udelay(uint32_t us)
{
	uint64_t end = read_cycle_counter() + (uint64_t)us * (plat->cpu_hz / 1000000);

	while (read_cycle_counter() < end)
		;
}

static int clocks_init(void)
{
	if (!plat->has_analog)
		return 0;		/* FPGA and models run from a fixed clock: no PLL to lock */
	/* ... program the PLL, wait for lock with a timeout, switch the clock mux ... */
	return 0;
}

static void log_putc(char c)
{
	if (plat->fast_console)
		reg_write32(REG_SIM_CONSOLE, (uint8_t)c);	/* one write instead of a UART frame */
	/* else: real UART driver */
}

/* End of a pre-silicon test: the same binary reports pass/fail on every platform. */
static void test_finish(bool pass, uint32_t code)
{
	reg_write32(REG_TEST_STATUS, (pass ? 0x600Du : 0xBADu) << 16 | (code & 0xFFFF));
}
```

- **Unknown IDs are treated as silicon**, the safest assumption: real delays, real analog setup.
- **Delays use the platform's real clock.** A hard-coded busy loop calibrated for a 1 GHz part waits
  20 times too long on a 50 MHz FPGA and would never finish in RTL simulation. Better still, use a
  hardware timer where one exists.
- **Analog setup is skipped where it does not exist**, by checking a capability, not the platform name
  in every driver. "Has analog" is a property; new platforms then work without touching each driver.
- **Logging is fast on slow platforms.** Printing through a UART model costs thousands of simulated
  cycles per character. A magic register that the model or testbench prints directly costs one write.
- **Tests report results in a machine-readable way.** `test_finish()` writes a pass or fail code that
  the simulation testbench, emulator script or FPGA harness can read to end the run and record the
  result, so the same tests feed automated regressions everywhere.
- Keep **timeouts generous and platform-aware**: a hardware operation that takes 10 µs on silicon may
  take seconds of wall-clock time in simulation, and firmware must not report a false failure.

## A pre-silicon test strategy

Plan which tests run where, based on what each platform is good at:

| Test | Best platform | Why |
|---|---|---|
| Register reset values and read/write behaviour | RTL simulation | Generated automatically from the register description (IP-XACT or SystemRDL), cheap, catches integration errors |
| Boot ROM: every boot path, every error path | RTL simulation, then emulation | The ROM cannot change after tape-out; it needs full coverage on the real RTL |
| Driver development and firmware logic | Virtual platform | Fast edit-run cycles, available months earlier |
| Interrupt, DMA and timing interactions | Emulation | Real RTL behaviour with deep visibility when something goes wrong |
| OS boot, long-running and stress tests | FPGA, emulation | Billions of cycles in reasonable time |
| Power-management flows | Emulation with power-aware RTL | Checks that isolation and retention work when domains switch off |
| Performance estimates | Emulation, cycle-accurate models | Needs real timing |

Principles that make the plan work:

- **Reuse firmware tests as hardware verification.** A driver test that runs in RTL simulation is also a
  test of the RTL. Running firmware early finds real hardware bugs: a register at the wrong address, an
  interrupt that never fires, a reset that leaves a block in a bad state.
- **Track coverage of the boot ROM** at source and RTL level, including fault injection (corrupted
  images, failed reads, bad signatures), because every path in it is permanent.
- **Run regressions continuously** as RTL changes, with results reported by the test-finish mechanism.
- **Write the bring-up plan pre-silicon.** The first-power-on sequence, the scripts and the expected
  results should already run on the FPGA or emulator before samples arrive (the next lesson).
- **Keep a list of model differences**: features missing or behaving differently on each platform, so a
  test that fails on one platform is not wrongly blamed on firmware.

## Common failures

- A test passes on the virtual platform and fails on RTL: the model was more forgiving than the real
  hardware (for example, accepting a register write before a clock was enabled).
- Firmware hangs only in simulation: a busy-wait sized for silicon speed, or polling a status bit that
  the simplified model never sets.
- Different results on FPGA and silicon: reliance on uninitialised memory or reset values, or on an
  analog block that the FPGA replaced with a stub.
- A boot ROM path that was never exercised pre-silicon turns out to be broken on silicon, and now needs
  a workaround in fuses or a metal fix.

## References

- IEEE 1666-2023, *Standard for Standard SystemC Language Reference Manual* (TLM virtual platforms).
- IEEE 1800.2-2020, *Standard for Universal Verification Methodology Language Reference Manual*.
- Accellera, *Portable Test and Stimulus Standard (PSS)* 2.1 (reusing tests across simulation, emulation and silicon).
