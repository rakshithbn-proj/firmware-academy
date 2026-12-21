## Use a subsystem, not a custom character device

A driver for an ADC, an accelerometer or a front-panel button could create its own character device
with its own `read()` format and its own `ioctl()` numbers. Every application would then need custom
code, and none of the standard tools would work. Linux already has subsystems that define the
user-space interface for each kind of device; the driver fills in a description and a few callbacks.

| Device | Subsystem | What user space sees |
|---|---|---|
| ADC, DAC, accelerometer, gyroscope, light or pressure sensor | **IIO** (Industrial I/O) | sysfs attributes per channel, buffered capture via `/dev/iio:deviceN` |
| Temperatures, voltages and fans watched for system health | **hwmon** | `/sys/class/hwmon/hwmonN/temp1_input` …, read by `sensors` |
| Buttons, keys, rotary knobs, touch controllers | **input** | `/dev/input/eventN`, used by every UI toolkit |
| LEDs | **LED** | `/sys/class/leds/<name>/brightness` and triggers |
| PWM outputs | **PWM** | `/sys/class/pwm/`, and consumers such as backlights and fans |
| Real-time clocks | **RTC** | `/dev/rtcN`, used by `hwclock` |

Rules of thumb: a sensor sampled by an application is IIO; a value monitored for system health is
hwmon (some chips register with both); anything a person presses or touches is input. A custom
character device is right only when no subsystem fits, such as a vendor-specific FPGA interface. The
examples below compile as modules against a 6.17 kernel.

## IIO: channels, attributes and scale

An IIO driver describes its **channels**. The core turns that description into sysfs attributes, so
the driver writes no sysfs code at all. Here is a 4-channel, 12-bit SPI ADC:

```c
#define ADC8_CHAN(n) {						\
	.type = IIO_VOLTAGE,					\
	.indexed = 1,						\
	.channel = (n),						\
	.info_mask_separate = BIT(IIO_CHAN_INFO_RAW),		\
	.info_mask_shared_by_type = BIT(IIO_CHAN_INFO_SCALE),	\
	.scan_index = (n),					\
	.scan_type = {						\
		.sign = 'u',					\
		.realbits = 12,					\
		.storagebits = 16,				\
		.endianness = IIO_CPU,				\
	},							\
}

static const struct iio_chan_spec adc8_channels[] = {
	ADC8_CHAN(0), ADC8_CHAN(1), ADC8_CHAN(2), ADC8_CHAN(3),
	IIO_CHAN_SOFT_TIMESTAMP(4),
};
```

`info_mask_separate` creates one attribute per channel (`in_voltage0_raw` … `in_voltage3_raw`);
`info_mask_shared_by_type` creates one attribute shared by all voltage channels (`in_voltage_scale`).
The core calls `read_raw()` when user space reads any of them:

```c
static int adc8_read_raw(struct iio_dev *indio_dev, struct iio_chan_spec const *chan,
			 int *val, int *val2, long mask)
{
	struct adc8 *adc = iio_priv(indio_dev);
	int ret;

	switch (mask) {
	case IIO_CHAN_INFO_RAW:
		if (!iio_device_claim_direct(indio_dev))
			return -EBUSY;		/* buffered capture is running */
		ret = adc8_read_sample(adc, chan->channel);
		iio_device_release_direct(indio_dev);
		if (ret < 0)
			return ret;
		*val = ret;
		return IIO_VAL_INT;
	case IIO_CHAN_INFO_SCALE:
		*val = adc->vref_mv;		/* mV per LSB = vref / 2^12 */
		*val2 = 12;
		return IIO_VAL_FRACTIONAL_LOG2;
	default:
		return -EINVAL;
	}
}
```

IIO's convention is that the driver reports **raw** values plus a **scale** (and sometimes an
**offset**), and user space computes `(raw + offset) × scale` in the channel type's standard unit:
millivolts for voltage, milli-degrees Celsius for temperature, m/s² for acceleration. The return value
says how to read `val` and `val2`: `IIO_VAL_FRACTIONAL_LOG2` means `val / 2^val2`. With a 3.3 V
reference:

```sh
$ cd /sys/bus/iio/devices/iio:device0
$ cat name in_voltage1_raw in_voltage_scale
adc8
2048
0.805664062
```

2048 × 0.805664062 ≈ 1650 mV: half of the reference, as expected for a mid-scale 12-bit reading.
Reporting raw values keeps the kernel free of floating point and lets applications choose their own
precision.

The probe function allocates the IIO device with room for driver data, fills in the description and
registers it:

```c
static int adc8_probe(struct spi_device *spi)
{
	struct device *dev = &spi->dev;
	struct iio_dev *indio_dev;
	struct adc8 *adc;
	int ret;

	indio_dev = devm_iio_device_alloc(dev, sizeof(*adc));
	if (!indio_dev)
		return -ENOMEM;
	adc = iio_priv(indio_dev);
	adc->spi = spi;
	ret = devm_mutex_init(dev, &adc->lock);
	if (ret)
		return ret;

	ret = devm_regulator_get_enable_read_voltage(dev, "vref");
	if (ret < 0)
		return dev_err_probe(dev, ret, "vref\n");
	adc->vref_mv = ret / 1000;

	indio_dev->name = "adc8";
	indio_dev->info = &adc8_info;
	indio_dev->modes = INDIO_DIRECT_MODE;
	indio_dev->channels = adc8_channels;
	indio_dev->num_channels = ARRAY_SIZE(adc8_channels);

	ret = devm_iio_triggered_buffer_setup(dev, indio_dev, iio_pollfunc_store_time,
					      adc8_trigger_handler, NULL);
	if (ret)
		return ret;

	return devm_iio_device_register(dev, indio_dev);
}
```

The reference voltage comes from a regulator named in the device tree (`vref-supply`), so the scale is
correct on every board. Registration comes last: once it returns, user space can read the device.

## Buffered capture

Reading sysfs once per sample is fine for a few readings a second. For a steady stream, IIO has
**triggered buffers**: a trigger (a timer, a data-ready interrupt, another device) fires, the driver
reads the enabled channels and pushes one **scan** into a kernel FIFO, and user space reads scans from
`/dev/iio:deviceN`.

```c
static irqreturn_t adc8_trigger_handler(int irq, void *p)
{
	struct iio_poll_func *pf = p;
	struct iio_dev *indio_dev = pf->indio_dev;
	struct adc8 *adc = iio_priv(indio_dev);
	struct {
		u16 samples[4];
		aligned_s64 timestamp;
	} scan = { };
	unsigned int bit, i = 0;
	int ret;

	iio_for_each_active_channel(indio_dev, bit) {
		ret = adc8_read_sample(adc, bit);
		if (ret < 0)
			goto done;
		scan.samples[i++] = ret;
	}
	iio_push_to_buffers_with_ts(indio_dev, &scan, sizeof(scan), iio_get_time_ns(indio_dev));
done:
	iio_trigger_notify_done(indio_dev->trig);
	return IRQ_HANDLED;
}
```

- The handler runs as a **threaded** interrupt, so SPI transfers (which sleep) are allowed.
  `iio_pollfunc_store_time` is the matching top half; it records the time the trigger fired.
- Only enabled channels are read, packed in `scan_index` order. The timestamp goes in the last 8-byte
  aligned slot, which `iio_push_to_buffers_with_ts()` fills in. The structure is zeroed so padding never
  leaks kernel stack contents to user space.
- `iio_device_claim_direct()` in `read_raw()` refuses single reads while a buffer is running, so the two
  paths never fight over the ADC.

From user space, with a high-resolution timer trigger (`iio-trig-hrtimer`, created through configfs):

```sh
mkdir /sys/kernel/config/iio/triggers/hrtimer/t0
echo 1000 > /sys/bus/iio/devices/trigger0/sampling_frequency   # check trigger*/name for t0
cd /sys/bus/iio/devices/iio:device0
echo t0 > trigger/current_trigger
echo 1 > scan_elements/in_voltage0_en
echo 1 > scan_elements/in_timestamp_en
echo 1 > buffer/enable
# read 16-byte scans (2-byte sample, padding, 8-byte timestamp) from /dev/iio:device0
```

`scan_elements/*_type` describes each element's format (for example `le:u12/16>>0`), so generic tools
such as `iio_generic_buffer` from the kernel's `tools/iio/` or the libiio library can decode any IIO
device.

## Input: events, not values

The input subsystem reports **events**: a type (`EV_KEY` for keys and buttons, `EV_REL` for relative
motion, `EV_ABS` for absolute axes such as a touchscreen), a code (`KEY_ENTER`, `REL_WHEEL`, `ABS_X`)
and a value. A **`SYN_REPORT`** event, sent by `input_sync()`, closes a packet of events that belong
together. Here is a front-panel knob with a push button:

```c
static irqreturn_t knob_push_irq(int irq, void *data)
{
	struct knob *k = data;

	input_report_key(k->input, KEY_ENTER, gpiod_get_value_cansleep(k->push));
	input_sync(k->input);			/* end of this event packet */
	return IRQ_HANDLED;
}

static irqreturn_t knob_turn_irq(int irq, void *data)
{
	struct knob *k = data;
	int dir = gpiod_get_value_cansleep(k->b) ? -1 : 1;	/* B's level at A's edge gives direction */

	input_report_rel(k->input, REL_WHEEL, dir);
	input_sync(k->input);
	return IRQ_HANDLED;
}
```

```c
	k->input = devm_input_allocate_device(dev);
	if (!k->input)
		return -ENOMEM;
	k->input->name = "Acme front-panel knob";
	k->input->phys = "acme-knob/input0";
	k->input->id.bustype = BUS_HOST;
	input_set_capability(k->input, EV_KEY, KEY_ENTER);
	input_set_capability(k->input, EV_REL, REL_WHEEL);

	ret = input_register_device(k->input);
	if (ret)
		return ret;
```

- **Declare capabilities before registering.** User space (and the core) only accepts events the device
  says it can produce. `input_set_capability()` sets the bits.
- **Report state, not changes, for keys.** `input_report_key()` with the current level is enough: the
  core drops repeated values, so a bouncing contact that reports "pressed" twice produces one event.
  The core also handles autorepeat if `EV_REP` is set.
- With `devm_input_allocate_device()`, the device is unregistered automatically when the driver unbinds;
  no `input_unregister_device()` call is needed.

Check the result with `evtest`, which lists devices and decodes their events:

```text
Event: time 1766224800.402117, type 1 (EV_KEY), code 28 (KEY_ENTER), value 1
Event: time 1766224800.402117, -------------- SYN_REPORT ------------
Event: time 1766224800.611384, type 1 (EV_KEY), code 28 (KEY_ENTER), value 0
Event: time 1766224800.611384, -------------- SYN_REPORT ------------
```

### Often you need no driver at all

For buttons on GPIOs, the in-tree **gpio-keys** driver does everything, including debounce and wake
from suspend, from a device tree description:

```dts
gpio-keys {
	compatible = "gpio-keys";

	key-power {
		label = "Power";
		gpios = <&gpio1 4 GPIO_ACTIVE_LOW>;
		linux,code = <KEY_POWER>;
		debounce-interval = <20>;	/* ms */
		wakeup-source;
	};
};
```

Similar generic drivers exist for rotary encoders (`rotary-encoder`, which decodes quadrature properly
rather than sampling one edge as the example above does), resistor-ladder buttons on an ADC
(`adc-keys`), keypad matrices (`gpio-matrix-keypad`) and polled buttons on controllers without
interrupts (`gpio-keys-polled`). Look for one before writing code; a device tree node is easier to
review and maintain than a driver.

## Common mistakes

- **Converting to physical units in the kernel** with integer arithmetic and losing precision. Report
  raw values and a scale, and let user space do the floating-point maths.
- **Forgetting `input_sync()`**: events sit in the packet and applications see nothing until a later
  sync, so a button appears to lag by one press.
- **Registering before the device is ready.** Both `iio_device_register()` and `input_register_device()`
  make the device visible at once; finish hardware setup first.
- **Stack buffers for SPI transfers** in an IIO driver: as in any SPI client, transfer buffers must be
  DMA-safe. IIO provides `IIO_DMA_MINALIGN` for aligning them inside the driver's private structure.

## References

- Linux kernel `Documentation/driver-api/iio/` (core, buffers, triggers) and `Documentation/iio/`.
- Linux kernel `Documentation/input/input-programming.rst`.
- Linux kernel `Documentation/ABI/testing/sysfs-bus-iio` (attribute names and units).
