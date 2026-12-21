## The debug chain

On-target debugging needs three pieces:

```text
 GDB (on your PC) ──TCP :3333──► OpenOCD / pyOCD / J-Link GDB server ──USB──► probe ──SWD──► MCU
```

- **The debug port on the chip.** Arm cores contain a Debug Access Port reachable over **JTAG**
  (4–5 pins, can chain several chips) or **SWD**, Serial Wire Debug (2 pins: SWDIO and SWCLK). On
  Cortex-M, SWD is the norm. Add GND and ideally reset and SWO (trace output). That is the 10-pin
  Cortex Debug connector every board should have.
- **A probe** that turns USB into SWD: ST-LINK, J-Link, CMSIS-DAP boards (often built into
  development kits), Black Magic Probe.
- **A GDB server** that speaks the GDB remote protocol to the debugger and drives the probe:
  OpenOCD, pyOCD, or SEGGER's J-Link GDB Server. The Black Magic Probe runs the server on the probe
  itself.

The debug logic keeps running while the core is halted, which is how a debugger can stop the CPU,
read registers and memory, and set breakpoints. Through the same port it can also read and write
memory *while the core runs*, which matters for live variable views.

## Starting a session

```sh
openocd -f interface/stlink.cfg -f target/stm32f4x.cfg      # terminal 1: starts the GDB server
arm-none-eabi-gdb build/app.elf                             # terminal 2
```

```gdb
(gdb) target extended-remote :3333
(gdb) monitor reset halt          # "monitor" passes a command to OpenOCD
(gdb) load                        # flash the ELF's loadable sections
(gdb) break main
(gdb) continue
```

GDB reads symbols and line information from the ELF, which must be the exact build that is on the
chip. Build with `-g3` (and keep optimization at `-Og` while debugging logic) so variables are not
all "optimized out". Debug info does not go into flash, so `-g` costs nothing on the target.

If the probe cannot connect, the usual suspects are:

- Firmware that reconfigures the SWD pins as GPIO, or enters a low-power mode that powers down the
  debug logic. Connect **under reset** (`reset_config srst_only connect_assert_srst` in OpenOCD) so the
  probe attaches before your code runs.
- Read-out protection enabled on the chip.
- A missing common ground, or SWD wires longer than about 20 cm.

## Breakpoints and watchpoints

- **Software breakpoints** replace an instruction with `BKPT`. They only work in RAM, so code in
  flash needs hardware breakpoints.
- **Hardware breakpoints** use the Flash Patch and Breakpoint unit (FPB). Cortex-M3/M4 have 6,
  M0/M0+ typically 4, M7 8. GDB and OpenOCD use them automatically for flash addresses. When you run
  out, GDB reports that it cannot insert the breakpoint.
- **Watchpoints** (data breakpoints) use the Data Watchpoint and Trace unit (DWT). They halt when an
  address is written (`watch`), read (`rwatch`) or either (`awatch`). Cortex-M3/M4 have 4, and
  each watches an aligned region.

```gdb
(gdb) watch rx_buffer[63]            # who writes past the end of my buffer?
(gdb) watch -l g_state.mode          # -l: watch the address, not the expression
(gdb) break uart.c:142 if len > 64   # conditional: the probe stops, GDB evaluates, resumes if false
```

Watchpoints are the fastest way to find memory corruption. When a global changes "by itself", put a
write watchpoint on it, run, and the core halts on the exact instruction that wrote it, even if that
instruction is a stray pointer in an unrelated module or a stack overflow. One caveat: a write by
**DMA** does not trigger a watchpoint, because the watchpoint unit only sees CPU accesses.

Conditional breakpoints are evaluated by GDB, not the hardware. Each hit halts the core, transfers
state over USB and resumes, which takes milliseconds. On a line executed thousands of times per
second the target slows dramatically. Put the condition in code instead (`if (len > 64) __BKPT(0);`)
when timing matters.

**Going deeper:** using watchpoints and other tools to hunt memory corruption is in [Debugging Memory Corruption](/lessons/memory-corruption-debugging).

## Seeing peripheral registers

Raw addresses are hard to read. A chip's **SVD file** describes every peripheral register and bit
field by name. IDEs (STM32CubeIDE, VS Code with Cortex-Debug, Ozone) load it to show decoded
registers. In plain GDB, a plugin such as PyCortexMDebug adds commands like:

```gdb
(gdb) svd USART2 SR
```

Reading some registers has **side effects**. Reading a UART data register pops a byte from its FIFO,
and reading some status registers clears flags. A debugger view that refreshes them can change the
behaviour you are trying to observe. Keep such registers out of auto-refreshing views.

## Useful commands

```gdb
(gdb) info registers                 # core registers, including xPSR, MSP, PSP
(gdb) x/16wx 0x20000000              # examine 16 words of memory in hex
(gdb) p/x *(uint32_t *)0xE000ED28    # read CFSR (fault status) directly
(gdb) bt                             # backtrace (needs frame info: -g, and not inside a broken stack)
(gdb) monitor reset halt             # reset and stop at the reset vector
(gdb) info threads                   # with OpenOCD's RTOS awareness: one thread per RTOS task
```

OpenOCD's RTOS awareness (`-rtos auto` on the target) reads the FreeRTOS or Zephyr task list from
memory, so `info threads` shows every task and you can backtrace a blocked task.

## Beyond halting

Halting a motor controller or a radio link mid-operation can destroy the thing you are debugging.
Non-halting tools help:

- **SWO / ITM trace**: `printf`-style output over a single pin, with timestamps, far faster than a UART.
- **SEGGER RTT**: a ring buffer in RAM that the probe reads in the background, usable with any J-Link.
- **DWT cycle counter** (`DWT->CYCCNT`): count cycles between two points to profile without a scope.

Use breakpoints for logic, watchpoints for corruption, and trace for timing.

## References

- Arm, *Arm Debug Interface Architecture Specification ADIv5.0 to ADIv5.2* (IHI 0031).
- GNU, *Debugging with GDB* (breakpoints, watchpoints, remote targets).
- OpenOCD, *OpenOCD User's Guide*.
