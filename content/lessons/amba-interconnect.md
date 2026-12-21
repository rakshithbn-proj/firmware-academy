## The buses inside the chip

Every load and store that leaves a CPU core travels over an on-chip bus to its target: a memory
controller, on-chip RAM, or a peripheral register. On Arm-based chips those buses follow Arm's
**AMBA** specifications (Advanced Microcontroller Bus Architecture). Knowing roughly how they work
explains several things that otherwise look like magic: why a register read can cost hundreds of
cycles, why a write can "complete" before it has happened, and why a fault can be reported long
after the instruction that caused it.

## APB, AHB and AXI

| | APB | AHB / AHB-Lite | AXI |
|---|---|---|---|
| Used for | Simple, slow peripherals: UART, I²C, timers, GPIO on many parts | Microcontroller main bus, on-chip SRAM, faster peripherals | Application processors, DRAM, GPUs, high-bandwidth masters |
| Pipelining | None: setup phase, then access phase | Address of the next transfer overlaps data of the current one | Fully separate channels |
| Outstanding transactions | One at a time | One at a time per manager | Many, tagged with IDs |
| Bursts | No | Yes | Yes, up to 256 beats (AXI4 incrementing bursts) |
| Complexity and power | Lowest | Medium | Highest |

An APB access takes at least two bus cycles: a setup cycle with the address and control signals, then
an access cycle, extended with wait states (the `PREADY` signal) for as long as the peripheral needs.
That simplicity keeps peripherals small and low power, which is why most register blocks live on APB
even in big SoCs.

AHB pipelines transfers: while one transfer's data moves, the next transfer's address is already on
the bus. It is the backbone of Cortex-M microcontrollers, connected through the bus matrix described
in the memory map lesson.

## AXI: channels, IDs and outstanding transactions

AXI splits a transaction into five independent **channels**:

| Channel | Direction | Carries |
|---|---|---|
| AW | Manager → subordinate | Write address and control |
| W | Manager → subordinate | Write data |
| B | Subordinate → manager | Write response |
| AR | Manager → subordinate | Read address and control |
| R | Subordinate → manager | Read data and response |

Every channel uses the same handshake: the sender raises `VALID`, the receiver raises `READY`, and a
transfer happens on a clock edge where both are high. Either side can stall.

Because the channels are independent, a manager can issue **many read addresses before the first
data returns**. A CPU or DMA engine keeps several requests in flight to DRAM, hiding its latency
behind throughput. Each transaction carries an **ID**: responses with the same ID return in order,
while responses with different IDs may return out of order, so a fast on-chip RAM need not wait
behind a slow DRAM access.

Burst types matter too: incrementing bursts for ordinary transfers, **wrapping** bursts for cache-line
fills (the critical word first, then wrapping around the line), and fixed-address bursts for FIFOs.

For coherency between CPU clusters, GPUs and accelerators, AMBA adds **ACE** and **CHI**, which carry
snoop traffic so caches can stay consistent in hardware. The caches and coherency lesson covers them.

## The interconnect

Between managers (CPUs, DMA, GPU, display, USB) and subordinates (DRAM, SRAM, peripherals) sits an
**interconnect**: a crossbar on smaller chips, a network-on-chip on large ones. It routes transactions
by address, arbitrates when several managers want the same target, converts between protocols
(AXI to AHB to APB through **bridges**), and crosses between clock domains.

**Quality of service** settles who waits. Some masters have hard real-time needs: a display
controller that does not get its pixels in time shows a glitch (an underrun), and an audio DMA that
falls behind produces a click. AXI carries QoS signals, and interconnects add priority and bandwidth
regulation so a CPU running a memory benchmark cannot starve the display. Many SoCs expose these
settings in registers; when a display flickers under heavy load, QoS configuration is one of the
places to look.

## Why peripheral access is slow

On a Cortex-A SoC, a register read typically crosses the core's bus interface, the main interconnect,
one or more bridges and several clock-domain crossings into a peripheral clocked at perhaps 100 MHz,
then comes all the way back. A few hundred nanoseconds for a single read is not unusual, which is
several hundred core cycles. And the CPU cannot do much in the meantime, because Device memory
forbids speculation.

Practical consequences:

- **Avoid polling in tight loops.** Use interrupts, or poll with a delay between reads.
- **Minimise register accesses on hot paths.** Keep a shadow copy of a control register in RAM and
  write it, instead of read-modify-write on the device.
- **Move bulk data with DMA**, not with CPU loops over a data register.

## Posted writes

Writes are handled differently from reads. To avoid stalling the CPU, a bridge or interconnect buffer
can accept a write and send the write response back immediately, before the data has reached the
peripheral. This is a **posted** write (Device-nGnRE memory permits exactly this "early write
acknowledgement"). The CPU moves on while the write is still travelling.

Most of the time this is harmless. It bites in three situations:

1. **Clearing an interrupt.** A handler clears the interrupt flag in the device and returns. The write
   has not arrived yet, the interrupt line is still asserted, and the handler runs again for nothing.
2. **Timing.** A driver writes a "reset" bit and then waits 10 µs with a delay loop. The delay may
   start before the write lands, so the device gets less time than intended.
3. **Ordering across devices.** Writes to two different peripherals may take different paths and
   arrive in a different order than they were issued.

The fix is to **read back from the same device**. A read cannot return until the write before it, on
the same path, has completed:

```c
static irqreturn_t mydev_irq(int irq, void *data)
{
    struct mydev *dev = data;

    u32 status = readl(dev->base + MYDEV_IRQ_STATUS);
    writel(status, dev->base + MYDEV_IRQ_STATUS);     /* write-1-to-clear the bits we handle */
    (void)readl(dev->base + MYDEV_IRQ_STATUS);        /* read back: the clear has now reached the device */

    handle_events(dev, status);
    return IRQ_HANDLED;
}
```

Barriers alone are not enough. A `DSB` waits for the write response, but if a bridge sent that
response early, the write may still be in flight. Only a read from the device proves arrival.
Cortex-M has the same issue at smaller scale, which is why the NVIC lesson recommends a read-back or
`__DSB()` before leaving an ISR.

## Errors that arrive late

Bus transactions can fail: an address that decodes to nothing (`DECERR`), or a peripheral that
rejects the access (`SLVERR`, for example because its clock is off). For a read, the error returns
with the data, and the CPU raises a synchronous abort pointing at the faulting instruction.

For a posted write, the error arrives after the CPU has moved on. On Cortex-A it is reported as an
**asynchronous SError**, possibly many instructions later. On Cortex-M it appears as an **imprecise
BusFault**, with no valid fault address. Both make the instruction in the crash log the wrong place to
look. While debugging, making such accesses precise helps: on Cortex-M, disabling write buffering
(`DISDEFWBUF` in `SCnSCB->ACTLR` on M3/M4) turns imprecise faults into precise ones, as the HardFault
analysis lesson describes.

## References

- Arm, *AMBA AXI and ACE Protocol Specification* (IHI 0022).
- Arm, *AMBA 5 AHB Protocol Specification* (IHI 0033) and *AMBA APB Protocol Specification* (IHI 0024).
