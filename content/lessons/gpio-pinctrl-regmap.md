## Three helpers almost every board driver uses

A driver for a small chip on a board usually needs three things besides its bus: a few **GPIO lines**
(reset, enable, an interrupt or a button), the SoC pins **multiplexed** to the right function with the
right electrical settings, and **register access** that does not reinvent read-modify-write for the
hundredth time. The kernel has a subsystem for each: the gpiod consumer API, pinctrl, and regmap. The
examples below compile as modules against a 6.17 kernel.

## GPIO lines as descriptors

The device tree says which lines a device uses. The property name is `<function>-gpios`, and each entry
gives the GPIO controller, the line number on that controller and flags:

```dts
&i2c2 {
	adc@48 {
		compatible = "acme,ab1";
		reg = <0x48>;
		reset-gpios  = <&gpio3 5 GPIO_ACTIVE_LOW>;
		enable-gpios = <&gpio3 6 GPIO_ACTIVE_HIGH>;
	};
};
```

The driver asks for the line by function name and gets an opaque `struct gpio_desc *`:

```c
	/* "reset-gpios" in the DT. Request it asserted (logical 1) to hold the chip in reset. */
	ab->reset = devm_gpiod_get(dev, "reset", GPIOD_OUT_HIGH);
	if (IS_ERR(ab->reset))
		return dev_err_probe(dev, PTR_ERR(ab->reset), "reset GPIO\n");

	/* Optional line: NULL if the board does not wire it, an error only if it is broken. */
	ab->enable = devm_gpiod_get_optional(dev, "enable", GPIOD_OUT_LOW);
	if (IS_ERR(ab->enable))
		return PTR_ERR(ab->enable);

	gpiod_set_value_cansleep(ab->enable, 1);	/* no-op when enable is NULL */
	usleep_range(100, 200);
	gpiod_set_value_cansleep(ab->reset, 0);		/* release reset */
	msleep(5);
```

The rules that make this API pleasant:

- **Values are logical.** `1` means "asserted" and `0` means "deasserted". The `GPIO_ACTIVE_LOW` flag in
  the device tree makes the core invert the electrical level, so the driver writes `1` to put the chip
  into reset whether the board wires an active-low or active-high reset. Board differences stay in the
  device tree. (`gpiod_set_raw_value()` exists for the rare case that needs the physical level.)
- **The direction and initial value are set at request time** (`GPIOD_IN`, `GPIOD_OUT_LOW`,
  `GPIOD_OUT_HIGH`), so there is no glitch between requesting a line and configuring it.
- **`_cansleep` or not.** A GPIO on an I²C expander needs a bus transfer to change, which sleeps. Use the
  `_cansleep` accessors in process context; the plain `gpiod_set_value()` is for atomic context and warns
  if the controller can sleep.
- **Optional lines** return `NULL`, and every gpiod call accepts `NULL` as "do nothing", so the driver
  needs no `if (ab->enable)` around each use. A real error (such as `-EPROBE_DEFER` while the GPIO
  controller has not probed yet) must still be returned.
- **devm** releases the lines when the driver unbinds.

The old integer API (`gpio_request()`, `gpio_set_value()` with a global number) is deprecated: the
numbers depend on probe order and are meaningless across boards. New code uses descriptors only.

### Interrupts, debounce and arrays

```c
	button = devm_gpiod_get(dev, "button", GPIOD_IN);
	if (IS_ERR(button))
		return PTR_ERR(button);
	ret = gpiod_set_debounce(button, 5000);	/* microseconds; -ENOTSUPP if no hardware debounce */
	if (ret && ret != -ENOTSUPP)
		return ret;

	irq = gpiod_to_irq(button);
	if (irq < 0)
		return irq;
	ret = devm_request_threaded_irq(dev, irq, NULL, btn_irq,
					IRQF_TRIGGER_RISING | IRQF_TRIGGER_FALLING | IRQF_ONESHOT,
					"acme-button", button);
	if (ret)
		return ret;

	/* "led-gpios = <...>, <...>, <...>, <...>;" : four lines set together. */
	leds = devm_gpiod_get_array(dev, "led", GPIOD_OUT_LOW);
	if (IS_ERR(leds))
		return PTR_ERR(leds);
	if (leds->ndescs > 4)
		return -EINVAL;
	bitmap_write(values, 0x5, 0, leds->ndescs);	/* LEDs 0 and 2 on */
	return gpiod_set_array_value_cansleep(leds->ndescs, leds->desc, leds->info, values);
```

`gpiod_to_irq()` maps a line to an interrupt number when the GPIO controller is also an interrupt
controller. The handler is threaded (`NULL` primary handler, `IRQF_ONESHOT`) because reading a GPIO on
an expander can sleep. The array API sets several lines in one call, and in one register write when
they share a controller and the controller supports it.

### GPIO from user space

The sysfs interface (`/sys/class/gpio/export`) is deprecated. User space uses the GPIO character device
(`/dev/gpiochipN`) through **libgpiod** and its tools:

```sh
gpioinfo                       # every line, its name, direction and current consumer
gpioget -c gpiochip3 5         # read line 5 of gpiochip3
gpioset -c gpiochip3 6=1       # drive line 6 high; holds the line until the command exits
gpiomon -c gpiochip3 7         # print edge events with timestamps
```

A line already requested by a kernel driver shows its consumer in `gpioinfo` and cannot be taken by
user space. That is deliberate: either a driver owns a line or an application does, never both.

## Pinctrl: one pin, many possible functions

An SoC pad can usually be a GPIO, a UART transmit line, a PWM output or something else, chosen by a mux
register. The pad also has electrical settings: pull-up or pull-down, drive strength, slew rate, input
buffer enable. The **pin controller** driver owns those registers, and the device tree describes
**states**: named sets of pin configurations that a device needs.

```dts
&pinctrl {
	uart2_default: uart2-default-pins {
		pins = "gpio20", "gpio21";
		function = "uart2";
		bias-pull-up;
		drive-strength = <4>;		/* mA */
	};

	uart2_sleep: uart2-sleep-pins {
		pins = "gpio20", "gpio21";
		function = "gpio";
		bias-pull-down;			/* keep the pads quiet and leak-free in suspend */
	};
};

&uart2 {
	pinctrl-names = "default", "sleep";
	pinctrl-0 = <&uart2_default>;
	pinctrl-1 = <&uart2_sleep>;
	status = "okay";
};
```

`pinctrl-names` lists the states, and `pinctrl-N` gives the configuration for the Nth name. The
property names inside a configuration node come from the pin controller's binding. Many controllers use
the generic ones shown (`pins`, `function`, `bias-*`, `drive-strength`); others, such as NXP i.MX with
its `fsl,pins` table of pad-mux macros and raw pad values, have their own. Always copy the format from
the binding document and your SoC's existing `.dtsi` files.

What a driver has to do with pinctrl is usually nothing:

- **The driver core applies the `default` state before calling `probe()`** (and an `init` state first,
  if one is listed). A UART or SPI controller driver normally contains no pinctrl code at all.
- For power management, `pinctrl_pm_select_sleep_state(dev)` in suspend and
  `pinctrl_pm_select_default_state(dev)` in resume switch to and from the `sleep` state. Both return 0
  when the state is not defined, so calling them is always safe.
- Drivers that change pin function at run time (for example, an I²C controller that turns its pins into
  GPIOs to recover a stuck bus) look up extra states with `devm_pinctrl_get()` and
  `pinctrl_lookup_state()` and switch with `pinctrl_select_state()`.

A pin can be claimed by only one state owner at a time. If two nodes mux the same pad, the second
device fails to probe with a pin-conflict message in the kernel log, which is a common first-bring-up
error. `/sys/kernel/debug/pinctrl/` shows which device owns which pin and how each pin is configured.

## Regmap: register access done once

Most chip drivers contain the same code: read a register over I²C or SPI, change some bits, write it
back, poll a status bit with a timeout, restore everything after suspend. **Regmap** provides all of it
from one description of the chip's register map:

```c
static bool ab1_volatile(struct device *dev, unsigned int reg)
{
	switch (reg) {
	case AB1_REG_STATUS:
	case AB1_REG_DATA_H:
	case AB1_REG_DATA_L:
		return true;			/* always read from the chip */
	default:
		return false;			/* served from the cache */
	}
}

static bool ab1_writeable(struct device *dev, unsigned int reg)
{
	return reg == AB1_REG_CTRL;
}

static const struct regmap_config ab1_regmap_config = {
	.reg_bits      = 8,
	.val_bits      = 8,
	.max_register  = AB1_REG_MAX,
	.volatile_reg  = ab1_volatile,
	.writeable_reg = ab1_writeable,
	.cache_type    = REGCACHE_MAPLE,
};
```

```c
	ab->map = devm_regmap_init_i2c(client, &ab1_regmap_config);
	if (IS_ERR(ab->map))
		return PTR_ERR(ab->map);

	ret = regmap_read(ab->map, AB1_REG_ID, &id);
	if (ret)
		return ret;
	if (id != 0x42)
		return dev_err_probe(dev, -ENODEV, "unexpected ID 0x%02x\n", id);

	/* Read-modify-write of one field; skipped on the bus if the value would not change. */
	ret = regmap_update_bits(ab->map, AB1_REG_CTRL, AB1_CTRL_GAIN | AB1_CTRL_EN,
				 FIELD_PREP(AB1_CTRL_GAIN, 3) | AB1_CTRL_EN);
	if (ret)
		return ret;

	ret = regmap_read_poll_timeout(ab->map, AB1_REG_STATUS, status,
				       status & BIT(0), 1000, 50000);
	if (ret)
		return dev_err_probe(dev, ret, "never became ready\n");

	ret = regmap_bulk_read(ab->map, AB1_REG_DATA_H, data, sizeof(data));
```

What the configuration buys:

- **Bus independence.** The same driver code works over SPI by calling `devm_regmap_init_spi()` instead;
  `devm_regmap_init_mmio()` covers memory-mapped blocks. Many chips ship with both I²C and SPI
  interfaces, and regmap lets one driver serve both.
- **Caching.** Registers not marked volatile are cached after the first read or write, so
  `regmap_update_bits()` costs one bus write instead of a read and a write, and no bus access at all if
  the bits already have the requested value. Status and data registers that the chip changes on its own
  **must** be marked volatile, or the driver reads stale values. Forgetting this is the classic regmap
  bug.
- **Access checks.** A write to a register that `writeable_reg` rejects fails with an error instead of
  reaching the chip. `readable_reg` and `precious_reg` (registers whose read has side effects, such as
  clear-on-read status) work the same way.
- **Locking.** Every regmap call is serialized by the regmap's own lock: a mutex for buses that sleep,
  a spinlock for fast MMIO. Separate read-modify-write sequences from two threads cannot interleave.
- **Debugging.** `/sys/kernel/debug/regmap/<device>/registers` dumps every readable register, which
  often answers "what did the driver actually program?" during bring-up.

### Suspend and resume with the cache

If the chip loses power in suspend, the cache already holds what the registers should contain:

```c
static int ab1_suspend(struct device *dev)
{
	struct ab1 *ab = dev_get_drvdata(dev);

	regcache_cache_only(ab->map, true);	/* writes now only update the cache */
	regcache_mark_dirty(ab->map);		/* the chip loses its registers */
	gpiod_set_value_cansleep(ab->enable, 0);
	return pinctrl_pm_select_sleep_state(dev);
}

static int ab1_resume(struct device *dev)
{
	struct ab1 *ab = dev_get_drvdata(dev);
	int ret;

	ret = pinctrl_pm_select_default_state(dev);
	if (ret)
		return ret;
	gpiod_set_value_cansleep(ab->enable, 1);
	msleep(5);
	regcache_cache_only(ab->map, false);
	return regcache_sync(ab->map);		/* write the cached values back to the chip */
}
```

`regcache_sync()` writes back the cached registers that differ from the defaults given in
`reg_defaults` (all cached writable registers if no defaults are given) and skips volatile ones. While
cache-only mode is on, configuration changes from user space still land in the cache and reach the chip
at resume.

## Common failures

| Symptom | Usual cause |
|---|---|
| `devm_gpiod_get()` returns `-ENOENT` | Property misspelled: the function name `reset` needs `reset-gpios` (or the older `reset-gpio`) |
| Probe defers forever | The GPIO or pin controller never probed: check its `status` and driver |
| Chip held in reset after boot | Active-low line described as `GPIO_ACTIVE_HIGH`, so logical values are inverted |
| Warning from `gpiod_set_value()` | Line on a sleeping controller (I²C expander) used without `_cansleep` |
| "pin already requested" in the log | Two devices mux the same pad; check `/sys/kernel/debug/pinctrl/` |
| Status register always reads the same value | Register not marked volatile, so regmap serves it from the cache |

## References

- Linux kernel `Documentation/driver-api/gpio/consumer.rst` (GPIO descriptors).
- Linux kernel `Documentation/driver-api/pin-control.rst`.
- Linux kernel `include/linux/regmap.h` (regmap configuration and caching).
