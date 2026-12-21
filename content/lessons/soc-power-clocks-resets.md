## Before a block can work, three things must be true

Every hardware block in an SoC, whether a UART, a video decoder or a PCIe controller, needs three
things before its registers respond and it does useful work:

1. **Power**: its power domain is switched on.
2. **Clocks**: its bus (interface) clock is running so registers can be accessed, and usually a
   functional (kernel) clock is running so the block can operate.
3. **Reset**: it has been released from reset, after its clocks were stable.

All three are off or asserted by default for most blocks, to save power and keep the chip in a known
state. Much of an SoC's bring-up code, and a large share of "the driver probes but the device is
dead" bugs, are about getting these three right, in the right order.

## Power domains, retention and isolation

A large SoC is divided into **power domains** (also called power islands), each of which can be
switched off independently by on-chip power switches. A GPU domain is cut when nothing is drawing;
a camera pipeline domain is off until the camera app opens. This **power gating** removes leakage
current, which dominates idle power on modern processes.

Switching domains off introduces two problems, each with a hardware answer:

- **State is lost.** Logic in an unpowered domain forgets everything. **Retention** keeps selected
  flip-flops or RAMs supplied at a low voltage while the rest of the domain is off, so the block can
  resume without software restoring every register. Where retention is not available, the driver
  saves and restores state itself.
- **Floating outputs.** The signals leaving an unpowered domain float at undefined levels and can
  cause false transitions or excess current in domains that are still on. **Isolation cells** clamp
  those outputs to fixed values whenever the domain is off.

Between domains at different voltages, **level shifters** translate the signals. An **always-on**
domain contains what must never sleep: the power management controller, wake-up logic, the RTC and
the reset logic.

Voltage is also adjusted, not just switched. **DVFS** (dynamic voltage and frequency scaling) lowers
a domain's voltage when its clock is reduced, because dynamic power scales with V² × f. Linux
describes the allowed pairs as operating performance points (OPPs) in the device tree.

## A typical sequence

The power controller often performs much of this in hardware, but the order is worth knowing because
it explains the failure modes:

```text
Power-up:   switch power on → wait for "power good" → enable clocks
            → remove isolation → release reset (clocks running) → configure registers

Power-down: stop new work and let the block go idle (bus quiesce) → save state (or rely on retention)
            → assert reset → enable isolation → gate clocks → switch power off
```

The exact order differs between SoCs: the reference manual's power chapter is the authority. Two
rules hold almost everywhere:

- **Resets usually need running clocks.** Many blocks have synchronous resets: asserting or
  releasing reset only takes effect on clock edges. Releasing reset while the clock is gated can leave
  the block half-initialised.
- **Quiesce before cutting.** Powering off a block in the middle of a bus transaction can hang the
  interconnect, and with it the whole SoC.

## The clock tree

An SoC clock tree starts at a few oscillators (a 24 MHz crystal, a 32.768 kHz RTC crystal), feeds
several PLLs, and fans out through **muxes** (choose a parent), **dividers** and **gates** (on/off) to
hundreds of leaf clocks.

```text
24 MHz osc ─► PLL1 (1.6 GHz) ─► mux ─► div /2 ─► CPU cluster
           ├► PLL2 (1 GHz)   ─► mux ─► div /4 ─► gate ─► UART2 functional clock (250 MHz → driver divides further)
           │                       └► div /5 ─► gate ─► AXI bus clock
           └──────────────────────────────────► gate ─► UART2 bus clock
```

Things to keep in mind:

- Changing a PLL or a mux affects **every** clock below it. A display driver that reprograms "its" PLL
  for a new pixel clock can change the rate of an unrelated peripheral sharing that PLL.
- Muxes on running clocks must be glitch-free, and some can only be switched while both parents run.
- A block often needs **two** clocks: a bus clock for register access and a functional clock for the
  actual work. Enabling only the first gives a block whose registers read correctly but which never
  does anything.

## The reset controller

Besides the global power-on reset, SoCs have a **reset controller** with individual reset lines for
blocks. Out of power-on most of them are asserted. A driver releases its block's reset when it starts,
and can assert it again to recover the block from a bad state without rebooting the system.

## How Linux describes all of this

In Linux, each block's needs are written in its device tree node, and drivers request them through
generic frameworks:

```dts
mydev@30a00000 {
    compatible = "acme,mydev";
    reg = <0x30a00000 0x1000>;
    clocks = <&ccu 12>, <&ccu 13>;
    clock-names = "bus", "core";
    resets = <&rcu 5>;
    power-domains = <&pd 3>;
};
```

```c
static int mydev_probe(struct platform_device *pdev)
{
    struct device *dev = &pdev->dev;
    struct reset_control *rst;
    struct clk *clk;

    clk = devm_clk_get_enabled(dev, "bus");           /* register access */
    if (IS_ERR(clk))
        return dev_err_probe(dev, PTR_ERR(clk), "bus clock\n");
    clk = devm_clk_get_enabled(dev, "core");          /* functional clock */
    if (IS_ERR(clk))
        return dev_err_probe(dev, PTR_ERR(clk), "core clock\n");

    rst = devm_reset_control_get_exclusive(dev, NULL);
    if (IS_ERR(rst))
        return dev_err_probe(dev, PTR_ERR(rst), "reset\n");
    reset_control_assert(rst);                        /* known state, with the clocks running */
    udelay(10);
    reset_control_deassert(rst);

    /* ... ioremap, configure, register with the subsystem ... */
    return 0;
}
```

- The **common clock framework** models the tree, with reference counts on every clock so a parent
  stays on while any child needs it. `devm_clk_get_enabled()` gets and enables a clock and disables it
  automatically when the driver detaches.
- The **reset framework** gives drivers their reset lines by name or index.
- A single `power-domains` entry is attached by the driver core automatically, and **runtime PM**
  (`pm_runtime_resume_and_get()`, `pm_runtime_put()`) switches the domain on only while the device is
  in use.
- `dev_err_probe()` handles **probe deferral**: if the clock or reset provider has not been probed
  yet, the driver returns `-EPROBE_DEFER` quietly and is retried later.

## Debugging a dead block

Symptoms of a block that is unpowered, unclocked or held in reset:

| Symptom | Common cause |
|---|---|
| Registers read back 0 (or a constant) and writes do not stick | Bus clock gated, or block held in reset |
| Register access hangs the CPU or raises an SError / external abort | Power domain off, or a bus clock missing in a way the interconnect cannot answer |
| Registers look fine but nothing ever happens | Functional clock missing, or reset not released |
| Driver never probes | Deferred probe: a clock, reset or power-domain provider is not available |

Linux gives you the tools to check each one:

- `/sys/kernel/debug/clk/clk_summary`: every clock with its enable count, rate and parent. Is your
  clock enabled, and at the rate you expect?
- `/sys/kernel/debug/pm_genpd/pm_genpd_summary`: the state of each power domain and its devices.
- `/sys/kernel/debug/devices_deferred`: devices waiting for a provider, with the reason.
- The reset controller's and clock controller's status registers, read with a debugger or `devmem`,
  compared against the reference manual.
- The vendor's BSP: when a mainline driver fails where the vendor kernel works, diffing the clock,
  reset and power-domain setup is often the quickest route to the answer.

## References

- Linux kernel `Documentation/driver-api/clk.rst` (common clock framework) and `Documentation/driver-api/reset.rst` (reset controller API).
- Linux kernel `Documentation/driver-api/pm/devices.rst` and the `power-domain` device tree bindings (`Documentation/devicetree/bindings/power/power-domain.yaml`).
- Arm, *Power Policy Unit Architecture Specification* (DEN 0051).
