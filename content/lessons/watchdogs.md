## The last line of defence

A watchdog is a hardware timer that resets the chip unless software restarts ("kicks", "feeds",
"refreshes") it before it expires. Stuck in an infinite loop, deadlocked between two tasks, or
spinning on a peripheral that will never answer? The firmware stops kicking, and the watchdog puts
the device back into a known state.

A watchdog does not fix bugs. It turns a hang that needs a human with a power switch into a short
outage the device recovers from by itself, and, if you record why it fired, into a bug report.

## Independent and window watchdogs

Most MCUs have two kinds. On STM32 they are called IWDG and WWDG.

| | Independent watchdog (IWDG) | Window watchdog (WWDG) |
|---|---|---|
| Clock | Its own low-speed RC oscillator (LSI) | The APB clock |
| Survives a clock failure | Yes: keeps running if the main clock dies | No: stops with the bus clock |
| Kick too late | Reset | Reset |
| Kick too **early** | Allowed | **Reset** (outside the window) |
| Warning before reset | No | Early-wakeup interrupt just before the reset |
| Can be stopped once running | No (only by a reset) | No |
| Accuracy | Poor: LSI varies a lot between chips and with temperature | Good: derived from the system clock |

The **independent** watchdog is the safety net for everything, including a dead main oscillator.
The **window** watchdog also catches code that runs *too fast*: a loop that skips its work, or a
runaway that happens to execute the kick in a tight loop. It needs the kick to happen in a time
window, not merely before a deadline.

## Configuring the independent watchdog

The IWDG counts down from a reload value at LSI ÷ prescaler. Its registers are protected by keys
written to the key register:

```c
/* About 1 s with a nominal 32 kHz LSI: 64 x 500 / 32000 Hz. */
void iwdg_start(void)
{
    DBGMCU->APB1FZ |= DBGMCU_APB1_FZ_DBG_IWDG_STOP;  /* pause it while the debugger halts the core */

    IWDG->KR  = 0xCCCC;          /* start the watchdog (this also starts the LSI) */
    IWDG->KR  = 0x5555;          /* unlock PR and RLR */
    IWDG->PR  = 4;               /* prescaler /64 */
    IWDG->RLR = 499;             /* count 500 ticks */
    while (IWDG->SR != 0) { }    /* wait until the new values reach the LSI clock domain */
    IWDG->KR  = 0xAAAA;          /* reload ("kick") */
}
```

```text
timeout = (4 × 2^PR) × (RLR + 1) / f_LSI = 64 × 500 / 32 000 Hz = 1.0 s (nominal)
```

The LSI on an STM32F4 is specified somewhere between about 17 and 47 kHz, so that "1 s" can be
anywhere from roughly 0.7 s to 1.9 s on a given chip. Design for the **shortest** timeout when
planning how often to kick, and the **longest** when estimating how fast the device recovers.

Two practical points:

- **Debugging.** Without the freeze bit, the watchdog keeps counting while the debugger halts the
  core, and every breakpoint ends in a reset.
- **Hardware start.** Option bytes can start the IWDG automatically at reset, before any code runs.
  That protects against a corrupted startup path, at the cost of needing to kick even in the
  bootloader.

## Window watchdog in brief

The STM32 WWDG has a 7-bit down-counter. It resets the chip when the counter drops from `0x40` to
`0x3F`, and also when software reloads it while the counter is still above the window value `W`. The
valid kick window is therefore between `W` and `0x40`. The early-wakeup interrupt fires at `0x40`,
one tick before the reset: just enough time to write a breadcrumb to RAM, not enough to recover.

## Feeding it the right way

The watchdog only proves what the code that kicks it proves. Kicking it from a timer interrupt proves
that the timer interrupt works, and nothing else: the main loop can be dead while the ISR keeps the
watchdog happy forever. Kicking it inside a long busy loop proves only that the loop is running.

A good strategy makes the kick depend on evidence that **every** important activity is still making
progress. In an RTOS, each monitored task checks in after doing real work, and a supervisor kicks
only when all of them have checked in since the last kick:

```c
enum {
    WD_SENSOR  = 1u << 0,
    WD_CONTROL = 1u << 1,
    WD_COMMS   = 1u << 2,
    WD_ALL     = WD_SENSOR | WD_CONTROL | WD_COMMS,
};

static atomic_uint wd_checkins;

/* Each monitored task calls this once per loop, after doing real work. */
void wd_checkin(unsigned task_bit)
{
    atomic_fetch_or(&wd_checkins, task_bit);
}

/* Called by a low-priority supervisor several times per watchdog timeout. */
void wd_supervise(void)
{
    static unsigned seen;
    seen |= atomic_exchange(&wd_checkins, 0u);
    if (seen == WD_ALL) {
        IWDG->KR = 0xAAAA;        /* every task has proved it is alive */
        seen = 0;
    }
    /* Otherwise do nothing: if a task stays silent, the watchdog resets the chip. */
}
```

Design notes:

- The supervisor runs at **low** priority. If a high-priority task hogs the CPU, the supervisor
  starves and the watchdog fires, which is the behaviour you want.
- Check in after the work, not at the top of the loop, so a task blocked forever on a queue or a
  mutex is detected.
- Tasks that legitimately wait a long time (for a rare command, say) should check in from a timeout
  path, or be monitored differently, rather than be left out silently.
- On Cortex-M3 and above these atomics compile to `LDREX`/`STREX`. On an M0, which has no exclusive
  access instructions, use a short critical section instead.
- The watchdog timeout must exceed the longest legitimate gap between kicks, including flash erases,
  which can block for tens or hundreds of milliseconds. Erase in smaller pieces, or kick between
  them, rather than raising the timeout until it protects nothing.

## Knowing why you reset

A device that resets quietly in the field and comes back up looks healthy, while hiding a bug.
Read the reset cause at every boot, store or report it, then clear it. On STM32 the flags live in
`RCC->CSR`:

```c
typedef enum {
    RESET_POWER_ON, RESET_BROWN_OUT, RESET_INDEPENDENT_WDG, RESET_WINDOW_WDG,
    RESET_SOFTWARE, RESET_LOW_POWER, RESET_PIN,
} reset_cause_t;

reset_cause_t reset_cause_read(void)
{
    uint32_t csr = RCC->CSR;
    RCC->CSR |= RCC_CSR_RMVF;                    /* clear the flags for next time */

    if (csr & RCC_CSR_LPWRRSTF) return RESET_LOW_POWER;
    if (csr & RCC_CSR_WWDGRSTF) return RESET_WINDOW_WDG;
    if (csr & RCC_CSR_IWDGRSTF) return RESET_INDEPENDENT_WDG;
    if (csr & RCC_CSR_SFTRSTF)  return RESET_SOFTWARE;
    if (csr & RCC_CSR_PORRSTF)  return RESET_POWER_ON;   /* power-on also sets BORRSTF */
    if (csr & RCC_CSR_BORRSTF)  return RESET_BROWN_OUT;
    return RESET_PIN;                            /* only the NRST pin flag was set */
}
```

The order of the checks matters. Internal resets also drive the reset pin on STM32, so the pin flag
is set for nearly every reset and must be checked last.

The flags say *that* the watchdog fired, not *which* task stopped. For that, keep a small record in a
RAM section the startup code does not zero (a `.noinit` section). Before the reset, the supervisor or
the WWDG early-wakeup handler writes the missing check-in bits and a timestamp there; after the reset,
the firmware validates the record with a magic number and a checksum and reports it. Count watchdog
resets as well, and after several in a row fall back to a safe mode instead of rebooting forever.

## References

- STMicroelectronics, *RM0090: STM32F405/415, STM32F407/417, STM32F427/437 and STM32F429/439 reference manual*, chapters "Independent watchdog (IWDG)" and "Window watchdog (WWDG)".
- J. Ganssle, *Great Watchdog Timers for Embedded Systems* (ganssle.com).
