## Platform devices

Peripherals on an SoC's internal bus are not discoverable, so the kernel creates **platform devices**
for them from device tree nodes. A **platform driver** says which `compatible` strings it handles; when
one matches, the driver core calls its `probe()` with that device.

## A complete skeleton

```c
#include <linux/clk.h>
#include <linux/interrupt.h>
#include <linux/io.h>
#include <linux/mod_devicetable.h>
#include <linux/module.h>
#include <linux/platform_device.h>
#include <linux/property.h>

struct acme_tmr {
    void __iomem *base;
    struct clk *clk;
    u32 period_us;
};

static irqreturn_t acme_tmr_irq(int irq, void *data)
{
    struct acme_tmr *t = data;

    if (!(readl(t->base + 0x04) & BIT(0)))
        return IRQ_NONE;              /* not ours (shared line) */
    writel(BIT(0), t->base + 0x04);   /* acknowledge */
    return IRQ_HANDLED;
}

static int acme_tmr_probe(struct platform_device *pdev)
{
    struct device *dev = &pdev->dev;
    struct acme_tmr *t;
    int irq, ret;

    t = devm_kzalloc(dev, sizeof(*t), GFP_KERNEL);
    if (!t)
        return -ENOMEM;

    t->base = devm_platform_ioremap_resource(pdev, 0);   /* first "reg" entry */
    if (IS_ERR(t->base))
        return PTR_ERR(t->base);

    t->clk = devm_clk_get_enabled(dev, NULL);
    if (IS_ERR(t->clk))
        return dev_err_probe(dev, PTR_ERR(t->clk), "no clock\n");

    if (device_property_read_u32(dev, "acme,period-us", &t->period_us))
        t->period_us = 1000;          /* optional property with a default */

    irq = platform_get_irq(pdev, 0);
    if (irq < 0)
        return irq;
    ret = devm_request_irq(dev, irq, acme_tmr_irq, 0, dev_name(dev), t);
    if (ret)
        return ret;

    platform_set_drvdata(pdev, t);
    dev_info(dev, "period %u us\n", t->period_us);
    return 0;
}

static const struct of_device_id acme_tmr_of_match[] = {
    { .compatible = "acme,timer" },
    { }
};
MODULE_DEVICE_TABLE(of, acme_tmr_of_match);

static struct platform_driver acme_tmr_driver = {
    .probe = acme_tmr_probe,
    .driver = {
        .name = "acme-timer",
        .of_match_table = acme_tmr_of_match,
    },
};
module_platform_driver(acme_tmr_driver);
MODULE_LICENSE("GPL");
```

The matching DT node:

```dts
timer@40010000 {
    compatible = "acme,timer";
    reg = <0x40010000 0x40>;
    interrupts = <GIC_SPI 20 IRQ_TYPE_LEVEL_HIGH>;
    clocks = <&rcc 3>;
    acme,period-us = <500>;
};
```

## What each piece does

- **`of_match_table`** + **`MODULE_DEVICE_TABLE(of, …)`**: binding at runtime, plus module aliases so
  udev can autoload the module when the device appears.
- **`devm_platform_ioremap_resource(pdev, 0)`** reads the first `reg` range, requests it and maps it.
  Access registers only with `readl`/`writel` on the returned `__iomem` pointer.
- **`platform_get_irq(pdev, 0)`** translates the node's first `interrupts` entry into a Linux IRQ
  number. It is a *virtual* number, not the hardware interrupt ID.
- **`devm_clk_get_enabled`** gets and prepares/enables the clock, and disables it again on unbind.
- **`device_property_read_*`** reads properties through the firmware-agnostic API (it works for DT and
  ACPI). The `of_property_read_*` functions are the DT-only equivalents.
- **`dev_err_probe`** logs the error *unless* it is `-EPROBE_DEFER`, and records why the probe is
  deferred.

## Deferred probing

If a resource's provider (clock, regulator, GPIO controller) has not probed yet, the getter returns
**`-EPROBE_DEFER`**. Return it unchanged: the driver core will retry your probe after other drivers bind.
Never busy-wait for a dependency inside `probe()`.

## Why devm everywhere

Every `devm_*` resource is released automatically, in reverse order, when probe fails or the device
unbinds. That removes most error-path bugs. Here no `remove()` callback is needed at all. When you do
need one, note that since Linux 6.11 `.remove` returns `void`.

## References

- Linux kernel `Documentation/driver-api/driver-model/platform.rst`.
- Linux kernel `Documentation/driver-api/driver-model/driver.rst` (probe, deferred probe, remove).
