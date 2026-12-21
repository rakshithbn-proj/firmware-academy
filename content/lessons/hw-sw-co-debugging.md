## The idea

Firmware bugs often live at the boundary: the code believes it sent a command, and the device believes
it received something else. A debugger shows only the software's view. To settle the question you
measure what really happened on the wires and inside the core. An **oscilloscope** shows voltages, a
**logic analyser** shows digital timing and decoded protocols, and **on-chip trace** shows what the
CPU executed, without stopping it. The skill is choosing the right instrument for a symptom, and
correlating software events with hardware signals on one time axis.

**Background:** low-disturbance software instrumentation (trace rings, the DWT cycle counter, why
`printf` hides races) is in [Root-Cause Debugging: A Method for Unfamiliar Failures](/lessons/debugging-methodology#instrument-without-hiding-the-bug). Signal integrity on fast serial buses is introduced in [SPI: Serial Peripheral Interface](/lessons/spi#speed-and-signal-integrity). This lesson is about the instruments.

## Why it matters

"Is it hardware or software?" is the question that blocks bring-up teams for days. Board, silicon and
firmware engineers each assume the bug is on someone else's side until a measurement settles it.
Interviewers for bring-up, BSP and silicon-validation roles ask how you would prove where a fault is,
and expect concrete instruments, triggers and numbers.

## Choosing the instrument

| Symptom | First instrument | What it shows |
|---|---|---|
| Device NACKs, wrong data at high clock rates, resets when a motor starts | **Oscilloscope** | analog truth: ringing, slow edges, wrong logic levels, supply droop, ground bounce |
| Wrong bytes on a bus, protocol errors, bad timing between chip select and clock | **Logic analyser** with protocol decoders | many channels over long captures; decoded I²C, SPI, UART and CAN frames |
| Interrupt latency, task timing, jitter, "how long does this take on target" | **GPIO markers** on a logic analyser | software events on the same time axis as the bus signals, at one store per marker |
| Printf-style output without stopping or slowing the code | **ITM over SWO** | text and 32-bit event values, timestamps, exception trace, PC samples |
| A crash or wrong branch that disappears under a debugger | **ETM instruction trace** (or the MTB on Cortex-M0+) | the exact instruction flow leading up to the event |
| Kernel or application flow on Cortex-A | **CoreSight ETM/ETE** with `perf` | instruction trace for one process or the kernel, decoded on the host |

A scope with 2–4 channels and enough bandwidth tells you whether a signal is *electrically* valid. A
logic analyser with 8–16 channels tells you whether the *sequence* is right. You often need both, one
triggering the other.

## Measurement basics that decide the result

- **Bandwidth and sample rate.** A scope's bandwidth should be about five times the signal's highest
  frequency of interest. For edges, bandwidth ≈ 0.35 / rise time, so a 1 ns edge needs about 350 MHz
  just to show it. A logic analyser should sample at least 4×, better 10×, the fastest signal, or a
  glitch shorter than one sample period is invisible.
- **Probing.** A long ground lead (the 15 cm clip) forms an inductive loop that adds ringing that is
  not on the board. Use the short ground spring for fast edges. A ×10 passive probe adds about 10 pF;
  on a weak open-drain I²C line that slows the edges you are trying to measure.
- **Thresholds.** A logic analyser decides 0 or 1 at a threshold. A 1.8 V signal sampled with a 3.3 V
  threshold (about 1.6 V) works, but marginally. Set the threshold for the logic family.
- **Triggers.** Trigger on the rare event, not on the clock. Use a protocol trigger ("SPI byte 0xFF
  after CS falls"), a pulse-width trigger (a glitch shorter than 50 ns), or a GPIO the firmware raises
  when it detects the error. Then look *before* the trigger with pre-trigger capture.

## GPIO markers: software timing on the wire

Raising a spare pin at a point in the code and lowering it later turns software timing into a waveform
next to the bus signals. On an STM32 the bit set/reset register makes each marker a single store
(compile-checked with clang for Cortex-M4 against the CMSIS and ST headers):

```c
/* Marker pins PE2..PE5 on a spare header. BSRR writes are single, atomic stores:
 * low half sets pins, high half resets them, so no read-modify-write and no lost updates. */
#define MARK_HI(n)  (GPIOE->BSRR = 1u << (n))
#define MARK_LO(n)  (GPIOE->BSRR = 1u << ((n) + 16))

enum { MK_ADC_ISR = 2, MK_FILTER = 3, MK_TX = 4 };

extern void process_samples(void);

void ADC_IRQHandler(void)
{
	MARK_HI(MK_ADC_ISR);
	ADC1->SR = ~ADC_SR_EOC;          /* clear the end-of-conversion flag */
	process_samples();
	MARK_LO(MK_ADC_ISR);
}
```

On the logic analyser, the ADC's conversion-complete signal (or the timer that triggers it) goes on one
channel and the marker on another:

- The distance from the hardware event to the marker's rising edge is **interrupt latency**.
- The marker's width is the **ISR execution time**.
- With an analyser that measures pulse statistics, a capture of thousands of pulses gives minimum,
  maximum and jitter directly, which is what you need for worst-case claims.

Use one pin per concern and keep a table of what each pin means in the repository. The cost is a few
cycles per edge, small enough to leave the markers in a debug build.

## ITM and SWO: printf without the cost

Cortex-M3/M4/M7/M33 cores include the **ITM** (Instrumentation Trace Macrocell). It has 32 *stimulus
ports*: a store to a port register becomes a packet that leaves through the single-wire **SWO** pin of
the debug connector, or through the parallel trace port. The **DWT** adds hardware-generated packets
(exception entry and exit, periodic PC samples, data watchpoint matches), and the **TPIU** serialises
everything. Writing a word costs a few cycles; the formatting happens on the host. Firmware-side set-up
on an STM32F4 (the debug probe can also do this over SWD):

```c
/* Firmware side of SWO on an STM32F4 (the debug probe can also do this over SWD). */
void swo_init(uint32_t cpu_hz, uint32_t swo_hz)
{
	CoreDebug->DEMCR |= CoreDebug_DEMCR_TRCENA_Msk;   /* power the trace blocks */
	DBGMCU->CR |= DBGMCU_CR_TRACE_IOEN;               /* TRACESWO on PB3, asynchronous mode */
	TPI->SPPR = 2;                                    /* SWO with NRZ (UART-style) encoding */
	TPI->ACPR = cpu_hz / swo_hz - 1;                  /* SWO bit rate = trace clock / (ACPR + 1) */
	TPI->FFCR = 0x100;                                /* formatter off: raw ITM/DWT packets */
	ITM->LAR = 0xC5ACCE55;                            /* unlock ITM registers */
	ITM->TCR = (1u << ITM_TCR_TRACEBUSID_Pos) | ITM_TCR_SWOENA_Msk |
		   ITM_TCR_TSENA_Msk | ITM_TCR_ITMENA_Msk;  /* local timestamps on */
	ITM->TPR = 0;                                     /* unprivileged code may use all ports */
	ITM->TER = (1u << 0) | (1u << 1);                 /* port 0: text, port 1: events */
}

/* A 32-bit event on stimulus port 1: one store, a few cycles, no formatting on the target. */
static inline void itm_event(uint32_t value)
{
	if ((ITM->TCR & ITM_TCR_ITMENA_Msk) && (ITM->TER & (1u << 1))) {
		while (ITM->PORT[1].u32 == 0)
			;                                 /* FIFO full: wait (only if SWO is too slow) */
		ITM->PORT[1].u32 = value;
	}
}
```

CMSIS's `ITM_SendChar()` does the same for text on port 0. On the host, OpenOCD (0.12 and later)
configures and captures SWO with its `tpiu` commands, for example
`stm32f4x.tpiu configure -protocol uart -traceclk 168000000 -pin-freq 2000000 -output swo.bin` followed
by `stm32f4x.tpiu enable`. Tools such as Orbuculum, pyOCD, SEGGER J-Link SWO Viewer and IDE trace
views decode the packets.

Limits: SWO is one pin, typically 1–4 Mbit/s, sometimes higher with a fast probe. A burst of events
fills the ITM FIFO, and the overflow packet tells you data was lost. Keep payloads small and binary,
for example an event ID in the top byte and a value in the rest, and decode them on the host.

## ETM: what the core actually executed

The **ETM** (Embedded Trace Macrocell) compresses the instruction stream into branch packets: taken or
not taken, plus addresses on indirect branches and exceptions. A host decoder rebuilds every executed
instruction from those packets and the program image.

- **Where the data goes.** Either a parallel trace port (TRACECLK plus 1–4 TRACEDATA pins) to a trace
  probe such as SEGGER J-Trace or Lauterbach, at hundreds of Mbit/s, or an **on-chip buffer**: the ETB
  or ETF on Cortex-M and small SoCs, the **MTB** on Cortex-M0+ (a ring in SRAM), or the ETR (a buffer
  in system DRAM) on Cortex-A. An on-chip buffer is small, so stop the capture on a trigger, such as a
  fault handler entry or a DWT comparator match.
- **What it answers.** "Which path led to this HardFault?" The last few thousand instructions before
  the fault are in the buffer, even when the stack is corrupted and the debugger's backtrace is
  useless. It also gives code coverage and cycle-accurate profiles without instrumenting the code.
- **On Cortex-A/Neoverse under Linux,** CoreSight ETMv4/ETE trace is exposed through `perf`:
  `perf record -e cs_etm//u --per-thread ./app` captures user-space instruction trace for one program, and
  `perf script` decodes it with the OpenCSD library. Armv9 cores add the TRBE, which writes trace
  straight to per-CPU memory buffers.

Trace needs the pins (or buffer) to exist in the silicon and on the board. Check early in a project
that the trace port is routed to a connector. Adding it after the first board spin is expensive.

## Proving which side is at fault

Work from the measurement, not from the theory:

1. **Capture the failing transaction and a good one** with the same trigger, and compare them. On the
   bus, does the device receive what the firmware intended to send? If not, the fault is upstream
   (driver, DMA, pin configuration). If it does, and still misbehaves, look at the device or its
   electrical environment.
2. **Correlate a software marker with the electrical event.** A marker raised when the driver sees a
   CRC error, captured together with the scope trace of the supply, shows whether the error follows a
   supply dip.
3. **Change one physical variable.** Halve the bus clock, shorten the cable, add a ground, cool or warm
   the board, power it from a bench supply. A bug that follows a physical change is electrical.
4. **Change one software variable.** Move the code, change the optimisation level, add a delay. A bug
   that follows the code layout or timing is in the software, or in the timing contract between the
   two.

## Debug this

*An SPI flash reads correctly at 10 MHz but returns occasional corrupted bytes at 40 MHz. The logic
analyser, sampling at 200 MS/s, decodes perfect data in both cases. The firmware's checksum still fails
at 40 MHz.*

Diagnosis: the logic analyser decides each bit at its own threshold and sampling instant, not at the
MCU's. It can read clean data while the MCU, which samples MISO at its own edge, is marginal. A scope on
MISO and SCK at the **MCU's pins** (not at the flash) shows the problem. At 40 MHz the flash's
clock-to-output delay, plus the board trace delay and the MCU's input setup time, no longer fit in
half an SCK period, and the data edge is still moving when the MCU samples it. Fix: enable the MCU's
delayed-sampling option, if it has one (many QSPI controllers have a sample-shift setting), reduce
the clock, or shorten the trace. Verify with a scope at the receiving pin, with the probe's short
ground spring.

## Interview answer

> **"How would you prove whether an intermittent fault is in hardware or software?"**
> "I'd measure instead of argue. First I pick the instrument: a scope if the symptom smells electrical,
> like failures at high clock rates or when a motor starts, a logic analyser with protocol decoding if
> the sequence or timing looks wrong, and trace if the software path is the question. Next, I add GPIO
> markers to the firmware, set with single BSRR stores, at the point where the software detects the
> error. Then I trigger the capture on that marker, with pre-trigger, so I see the bus and supply just
> before the failure on the same time axis. I compare a failing and a passing transaction. If the bytes
> on the bus are not what the code intended, it's upstream in software or configuration. If they are
> and the device still misbehaves, I look at signal integrity at the receiving pin. Then I change one
> variable at a time: clock speed or supply for the electrical side, code layout or timing for the
> software side. For crashes I use ETM or the MTB to get the instruction history before the fault, and
> ITM over SWO for printf-style events, because neither changes the timing much."

## References

- Arm, *Armv7-M Architecture Reference Manual* (DDI 0403), appendix on the ITM, DWT and TPIU; *Armv8-M
  Architecture Reference Manual* (DDI 0553) for M23/M33/M55.
- Arm, *CoreSight Architecture Specification* (IHI 0029) and *Embedded Trace Macrocell Architecture
  Specification ETMv4* (IHI 0064).
- CMSIS-Core `core_cm4.h` (ITM, DWT, TPI definitions and `ITM_SendChar`); ST RM0090, *STM32F405/407
  reference manual*, chapter "Debug support (DBG)".
- Linux kernel `Documentation/trace/coresight/coresight.rst` (v6.17), section on using perf with
  CoreSight; OpenOCD User's Guide, "ARM CoreSight TPIU and SWO support".
- Tektronix, *ABCs of Probes* (probe loading and ground leads).
