## Battery life is an average

A sensor node on a 220 mAh coin cell that must last two years can draw on average:

```text
220 mAh / (2 × 8760 h) ≈ 12.6 µA
```

Its radio may draw 10 mA while transmitting and its MCU 3 mA while awake. Those numbers fit only
because the device spends more than 99.9 % of its time asleep. Low-power design is mostly about the
**sleep current** and the **duty cycle**, not about making the awake code a little faster.

```text
I_avg = (I_active × t_active + I_sleep × t_sleep) / (t_active + t_sleep)
```

Example: awake 5 ms at 4 mA, then asleep 995 ms at 2 µA, once per second:

```text
I_avg = (4000 µA × 5 + 2 µA × 995) / 1000 ≈ 20 + 2 = 22 µA
```

Here the sleep current is under 10 % of the total. With a 10 µA sleep floor (one forgotten pull-up
or peripheral) it would be a third. Both terms matter, and you only find out which dominates by
measuring.

## Sleep modes

Names differ between vendors. On STM32 they are Sleep, Stop and Standby, with Shutdown on some
parts, but the trade-off is universal: **the deeper the mode, the lower the current and the more you
lose.**

| Mode (STM32 naming) | Typical current | CPU clock | RAM and registers | Wake-up time | Wake sources |
|---|---|---|---|---|---|
| Sleep | mA range | stopped (`WFI`), peripherals run | kept | ~immediate | any interrupt |
| Stop | 1–10 µA | stopped, most clocks off | kept | µs, plus clock restart | EXTI lines, RTC, some peripherals (LPUART, LPTIM) |
| Standby | ~0.3–1 µA | off | **lost**, except backup domain | like a reset | wake-up pins, RTC alarm, reset |
| Shutdown | tens of nA | off | lost, RTC may run | reset | wake-up pins |

- **Sleep** is what an RTOS idle task does between ticks: `__WFI()` stops the core until the next
  interrupt. Easy and safe, but the savings are modest.
- **Stop** keeps RAM and peripheral configuration, so execution continues after the `WFI`
  instruction, but the high-speed clocks are off. After wake-up the clock tree must be restored (PLL
  restart), which takes tens to hundreds of microseconds.
- **Standby/Shutdown** lose RAM. Wake-up is a reset: `main()` starts again, reads a "woke from
  standby" flag and restores state from backup registers, retained RAM or flash.

For an RTOS, **tickless idle** stops the periodic tick while all tasks are blocked and programs a
low-power timer to wake at the next timeout. Without it, a 1 kHz tick wakes the CPU a thousand times
a second and Stop mode never gets a chance.

## Wake sources and retained state

Choose what can wake the device:

- **RTC alarm or wake-up timer** for periodic work.
- **External interrupt** (EXTI) on a GPIO for buttons, sensor data-ready pins or radio IRQs.
- **Low-power peripherals** (LPUART, LPTIM, comparators) that keep running in Stop and wake the CPU
  only when something happens, such as a received start bit or a threshold crossed.

In Standby, keep state that must survive in the **backup domain** (a few backup registers, sometimes
a few KB of backup SRAM, powered even in Standby), or in flash for rarely changed data. A sequence
counter for radio packets is a typical example: losing it on every wake-up would break protocols.

## The current you did not expect

Datasheet sleep figures are for the chip alone with everything off. Real boards draw more, and the
difference almost always comes from the board or the configuration:

- **Floating GPIOs.** An input left floating oscillates and draws current through its input buffer.
  Configure every unused pin as analog (lowest leakage) or with a defined pull.
- **Pull-ups fighting a load.** A 10 kΩ pull-up on a line held low costs 330 µA at 3.3 V, about 25
  times the entire budget above.
- **Peripherals and clocks left on.** A forgotten ADC, a debug UART or the PLL still running.
- **The debugger.** An attached probe keeps the debug domain powered and can prevent deep sleep.
  Measure with it disconnected; many chips also have a "debug in low-power mode" bit that must be off.
- **Other parts on the board**: LDO quiescent current, LEDs, sensors that were never put to sleep,
  voltage dividers for battery measurement. Switch a divider off with a MOSFET when not measuring.

## Measuring

You cannot optimize what you do not measure, and a multimeter cannot show a 5 ms burst on top of a
2 µA floor. Use a tool with a wide dynamic range and fast sampling: Nordic PPK2, Joulescope, Otii,
or a source-measure unit. Then:

1. Measure the **sleep floor** with everything configured as in production.
2. Capture **one full duty cycle** and integrate it to get charge per cycle.
3. Compute the average and the **battery life**, with margins for temperature (battery capacity drops
   in the cold), self-discharge and ageing. Then derate by 20–30 %.
4. Repeat after every firmware change that touches power. Make it part of the release checklist, or
   regressions will reach customers.

## Design habits

- Sleep by default. Wake for work, do it quickly, sleep again.
- Batch work: one radio transmission with ten readings costs far less than ten transmissions.
- Run fast, then sleep ("race to idle") when the active current scales mostly with time awake. Run
  slower when peripherals, not the CPU, set the pace.
- Let DMA and low-power peripherals do the waiting while the core sleeps.
- Put power budgets in the requirements: average current, sleep floor and peak current, which the
  battery and regulator must be able to deliver.

## References

- Arm, *Cortex-M4 Devices Generic User Guide* (DUI 0553), "Power management" (WFI, WFE, SLEEPDEEP, sleep-on-exit).
- E. White, *Making Embedded Systems*, 2nd edition (O'Reilly, 2024), chapter on reducing power consumption.
