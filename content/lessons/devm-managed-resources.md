## The cleanup problem

A typical `probe()` acquires half a dozen resources: memory, a register mapping, a regulator, a clock,
an interrupt. Each can fail. Without help, every failure path must release exactly what was acquired
before it, in reverse order, and `remove()` must release all of it again. That is a lot of
hand-written cleanup, and cleanup paths are where reviewers find the bugs, because they almost never
run in testing.

**Managed resources** fix this. A `devm_` function acquires a resource and registers its release with
the device. When `probe()` fails, or when the device is later unbound, the driver core releases every
managed resource automatically, **in reverse order of acquisition**.

## A probe with no cleanup code

```c
static int acme_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	struct acme_dev *ad;
	int ret;

	ad = devm_kzalloc(dev, sizeof(*ad), GFP_KERNEL);                 /* 1 */
	if (!ad)
		return -ENOMEM;

	ad->base = devm_platform_ioremap_resource(pdev, 0);              /* 2 */
	if (IS_ERR(ad->base))
		return PTR_ERR(ad->base);

	ad->vdd = devm_regulator_get(dev, "vdd");                        /* 3 */
	if (IS_ERR(ad->vdd))
		return dev_err_probe(dev, PTR_ERR(ad->vdd), "no vdd supply\n");
	ret = regulator_enable(ad->vdd);
	if (ret)
		return ret;
	ret = devm_add_action_or_reset(dev, acme_regulator_off, ad->vdd); /* 4 */
	if (ret)
		return ret;

	ad->clk = devm_clk_get_enabled(dev, NULL);                       /* 5 */
	if (IS_ERR(ad->clk))
		return dev_err_probe(dev, PTR_ERR(ad->clk), "no clock\n");

	writel(ACME_CTRL_EN, ad->base + ACME_CTRL);
	ret = devm_add_action_or_reset(dev, acme_hw_stop, ad);           /* 6 */
	if (ret)
		return ret;

	ad->irq = platform_get_irq(pdev, 0);
	if (ad->irq < 0)
		return ad->irq;
	ret = devm_request_irq(dev, ad->irq, acme_irq, 0, dev_name(dev), ad); /* 7 */
	if (ret)
		return dev_err_probe(dev, ret, "cannot request IRQ\n");

	platform_set_drvdata(pdev, ad);
	return 0;                                    /* no remove() needed */
}
```

Two small helpers turn operations without a `devm_` variant into managed ones:

```c
static void acme_regulator_off(void *data)
{
	regulator_disable(data);
}

static void acme_hw_stop(void *data)
{
	struct acme_dev *ad = data;

	writel(0, ad->base + ACME_CTRL);             /* stop the block and mask its interrupts */
}
```

- **`devm_add_action_or_reset(dev, fn, data)`** registers any function as a managed cleanup step. If
  registering itself fails, it calls `fn` immediately ("or reset"), so no error path is left
  unbalanced.
- Each step uses the `devm_` form when one exists: `devm_kzalloc`, `devm_platform_ioremap_resource`,
  `devm_regulator_get`, `devm_clk_get_enabled`, `devm_request_irq`. Many subsystems add their own:
  `devm_iio_device_register`, `devm_gpiod_get`, `devm_regmap_init_i2c`.
- For a supply the driver never needs to touch again, `devm_regulator_get_enable()` gets and enables it
  in one call.

Every error path is now a plain `return`, and the driver needs no `remove()` at all.

## Release order at unbind

At unbind, the driver's `remove()` (if it has one) runs **first**, then the managed resources are
released, last acquired first:

| Order | Released | Why that order is right |
|---|---|---|
| 1 | IRQ freed (7) | No handler can run after this point |
| 2 | Hardware stopped (6) | Safe now: no interrupt handler will touch it |
| 3 | Clock disabled (5) | Block is idle |
| 4 | Regulator disabled (4) | Block is unclocked |
| 5 | Registers unmapped (2) | Nothing uses them any more |
| 6 | Memory freed (1) | Last user gone |

This is why acquisition order matters with `devm_`. It is your teardown order, written backwards.
Request the interrupt **last**, after everything the handler uses exists, and it will be freed
**first**, before any of that disappears.

Getting it wrong is a real bug. Suppose the driver requested the IRQ before enabling the clock. At
unbind the clock would be disabled while the IRQ was still registered, and an interrupt arriving in
that window would run a handler that reads registers of an unclocked block. Depending on the SoC that
hangs the bus or returns garbage.

## When devm is the wrong tool

`devm_` resources live exactly as long as the **binding** between device and driver. That is right for
most of what `probe()` acquires, and wrong in these cases:

- **Objects user space can still hold.** A character device's state may be used by an open file after
  the device is unbound. If that state was allocated with `devm_kzalloc()`, the next `read()` on the
  open file is a use-after-free. Give such objects their own reference count (a `kref`, or the
  lifetime rules of the subsystem you register with) and free them when the last user goes away.
- **Resources acquired outside probe.** A `devm_` allocation in `open()` or an `ioctl()` is freed only at
  unbind, so every call leaks until then. Use ordinary allocation with explicit freeing.
- **Teardown that must not be the exact reverse.** If the hardware needs a specific shutdown sequence
  that differs from reverse acquisition order, write it explicitly in `remove()` or a single managed
  action, rather than hoping the order works out.
- **Deferred work.** A workqueue item, timer or kthread still running after its data is freed is a
  classic crash. Cancel it explicitly in a managed action, or use helpers such as
  `devm_work_autocancel()` from `<linux/devm-helpers.h>`.
- **Mixing styles carelessly.** A resource released manually in `remove()` disappears *before* every
  `devm_` resource, including a managed IRQ whose handler may still use it. If `remove()` frees
  something by hand, make sure nothing managed still depends on it, or convert it to `devm_` too.

## Testing your cleanup

Cleanup code that never runs is cleanup code that does not work. Exercise it deliberately:

- Unbind and rebind repeatedly through sysfs while the device is active.
- Force probe failures at each step (temporarily, or with fault injection) and check for leaks with
  kmemleak.
- Run with KASAN and lockdep, which catch use-after-free and locking errors in teardown paths that
  would otherwise go unnoticed.

## References

- Linux kernel `Documentation/driver-api/driver-model/devres.rst` (devres and the list of managed interfaces).
- Linux kernel `drivers/base/devres.c` (release order at unbind).
