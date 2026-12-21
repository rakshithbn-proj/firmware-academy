## Client drivers sit on top of bus drivers

An I²C temperature sensor or an SPI ADC needs two drivers. The **controller** (adapter, master)
driver runs the SoC's I²C or SPI block and is usually provided with the SoC support. The **client**
driver, the one you typically write, knows the attached chip: its registers, its commands, its
quirks. It never touches the controller's registers. It describes transfers, and the bus core passes
them to whichever controller the chip is wired to.

The device tree connects the two. Child nodes of a controller describe the chips on that bus:

```dts
&i2c2 {
	clock-frequency = <400000>;
	status = "okay";

	sensor@48 {
		compatible = "acme,ts1";
		reg = <0x48>;                    /* 7-bit I2C address */
	};
};

&ecspi1 {
	status = "okay";

	adc@0 {
		compatible = "acme,adc12";
		reg = <0>;                       /* chip select 0 */
		spi-max-frequency = <10000000>;
	};
};
```

The bus core creates an `i2c_client` or `spi_device` for each child and matches it against client
drivers by `compatible`, just as the platform bus does. The examples below compile as modules against
a 6.17 kernel.

## An I²C client driver

```c
#define TS1_REG_TEMP	0x00	/* 16-bit, big-endian, 1/256 degC per LSB */
#define TS1_REG_ID	0x0F
#define TS1_ID		0xA1

/* Read a 16-bit big-endian register: write the register number, repeated START, read 2 bytes. */
static int ts1_read16(struct i2c_client *client, u8 reg, u16 *val)
{
	u8 buf[2];
	struct i2c_msg msgs[] = {
		{ .addr = client->addr, .flags = 0,        .len = 1, .buf = &reg },
		{ .addr = client->addr, .flags = I2C_M_RD, .len = 2, .buf = buf },
	};
	int ret = i2c_transfer(client->adapter, msgs, ARRAY_SIZE(msgs));

	if (ret < 0)
		return ret;                     /* e.g. -ENXIO / -EREMOTEIO on NACK, -ETIMEDOUT */
	if (ret != ARRAY_SIZE(msgs))
		return -EIO;                    /* partial transfer */
	*val = (buf[0] << 8) | buf[1];
	return 0;
}

/* The same read using the SMBus helper (adapter must support SMBus word reads). */
static int ts1_read_temp_mdeg(struct i2c_client *client, int *mdeg)
{
	int raw = i2c_smbus_read_word_swapped(client, TS1_REG_TEMP);  /* swaps to big-endian */

	if (raw < 0)
		return raw;
	*mdeg = ((s16)raw * 1000) / 256;
	return 0;
}

static int ts1_probe(struct i2c_client *client)
{
	struct device *dev = &client->dev;
	int id, mdeg, ret;
	u16 raw;

	if (!i2c_check_functionality(client->adapter, I2C_FUNC_SMBUS_BYTE_DATA |
						      I2C_FUNC_SMBUS_WORD_DATA))
		return -EOPNOTSUPP;

	id = i2c_smbus_read_byte_data(client, TS1_REG_ID);
	if (id < 0)
		return dev_err_probe(dev, id, "no response at 0x%02x\n", client->addr);
	if (id != TS1_ID)
		return dev_err_probe(dev, -ENODEV, "unexpected ID 0x%02x\n", id);

	ret = ts1_read16(client, TS1_REG_TEMP, &raw);
	if (ret)
		return ret;
	ret = ts1_read_temp_mdeg(client, &mdeg);
	if (ret)
		return ret;
	dev_dbg(dev, "temperature %d mdegC (raw 0x%04x)\n", mdeg, raw);
	return 0;                               /* a real driver registers with hwmon or IIO here */
}

static const struct of_device_id ts1_of_match[] = {
	{ .compatible = "acme,ts1" },
	{ }
};
MODULE_DEVICE_TABLE(of, ts1_of_match);

static const struct i2c_device_id ts1_id[] = {
	{ "ts1" },
	{ }
};
MODULE_DEVICE_TABLE(i2c, ts1_id);

static struct i2c_driver ts1_driver = {
	.driver = {
		.name           = "acme-ts1",
		.of_match_table = ts1_of_match,
	},
	.probe    = ts1_probe,
	.id_table = ts1_id,
};
module_i2c_driver(ts1_driver);
```

Things to notice:

- **`probe()` takes only the client** in current kernels; older drivers also had a `const struct
  i2c_device_id *` argument.
- **Two styles of transfer.** `i2c_transfer()` sends an array of messages as one bus transaction, with a
  repeated START between them and a single STOP at the end: exactly the "write register number, then
  read" pattern from the I²C lesson. The `i2c_smbus_*` helpers wrap common patterns (read a byte or a
  word from a register) and also work on adapters that only implement SMBus.
- `i2c_smbus_read_word_swapped()` exists because SMBus words are little-endian while many sensors send
  big-endian values.
- **Check the ID register** in probe. It catches wrong addresses and wrong parts before the driver
  registers anything, and gives a clear error message.
- The `i2c_device_id` table lets the device be instantiated without a device tree, for example from
  user space via `/sys/bus/i2c/devices/i2c-2/new_device`, handy for testing.

## An SPI client driver

SPI drivers describe **transfers** (one buffer out, one buffer in, or both at once) grouped into a
**message**, which runs as one chip-select-asserted transaction:

```c
struct adc12 {
	struct spi_device *spi;
	u8 tx[4] __aligned(ARCH_DMA_MINALIGN);  /* DMA-safe buffers: not on the stack */
	u8 rx[4];
};
```

```c
/* One transaction, chip select held for both transfers: command out, then 2 bytes in. */
static int adc12_read_channel(struct adc12 *adc, unsigned int ch, u16 *val)
{
	struct spi_transfer xfers[] = {
		{ .tx_buf = adc->tx, .len = 1 },
		{ .rx_buf = adc->rx, .len = 2 },
	};
	int ret;

	adc->tx[0] = ADC12_CMD_READ(ch);
	ret = spi_sync_transfer(adc->spi, xfers, ARRAY_SIZE(xfers));  /* sleeps until done */
	if (ret)
		return ret;
	*val = ((adc->rx[0] << 8) | adc->rx[1]) & 0x0FFF;
	return 0;
}
```

```c
static int adc12_probe(struct spi_device *spi)
{
	struct adc12 *adc;
	u8 cmd = ADC12_CMD_ID, id;
	u16 sample;
	int ret;

	adc = devm_kzalloc(&spi->dev, sizeof(*adc), GFP_KERNEL);
	if (!adc)
		return -ENOMEM;
	adc->spi = spi;

	spi->mode = SPI_MODE_0;          /* or take it from the DT: spi-cpol / spi-cpha */
	spi->bits_per_word = 8;
	ret = spi_setup(spi);
	if (ret)
		return ret;

	/* Small, simple exchanges: spi_write_then_read() copies through its own DMA-safe buffer. */
	ret = spi_write_then_read(spi, &cmd, 1, &id, 1);
	if (ret)
		return ret;
	if (id != 0x5A)
		return dev_err_probe(&spi->dev, -ENODEV, "unexpected ID 0x%02x\n", id);

	ret = adc12_read_channel(adc, 0, &sample);
	if (ret)
		return ret;
	spi_set_drvdata(spi, adc);
	return 0;
}
```

- **`spi_sync()` and its helpers sleep** until the message completes, so they are only for process
  context (probe, sysfs, threaded IRQs, work items). `spi_async()` queues a message with a completion
  callback for the rare cases that cannot sleep.
- **Buffers must be DMA-safe.** The controller may use DMA, which cannot work on stack memory and
  needs cache-line-aligned buffers. That is why the transfer buffers live in the allocated driver
  structure, aligned with `ARCH_DMA_MINALIGN`. For small exchanges, `spi_write_then_read()` copies
  through an internal DMA-safe buffer, so stack variables are fine there.
- Chip select stays asserted for every transfer in the message. Set `cs_change` on a transfer if the
  device needs CS released between parts.
- **Mode and speed**: describe them in the device tree (`spi-cpol`, `spi-cpha`, `spi-max-frequency`)
  where possible; set `spi->mode` in code only when the chip supports exactly one mode.

## Errors and retries

Bus errors are part of normal life on real boards: a sensor briefly busy, noise on a long cable, a
device NACKing during an internal write cycle.

- I²C transfers return negative errno values: commonly `-ENXIO` or `-EREMOTEIO` when the address is
  NACKed, `-ETIMEDOUT` when a target stretches the clock too long, `-EAGAIN` after losing arbitration.
  The exact code depends on the controller driver, so treat any negative value as failure.
- **Retry only where it makes sense.** An EEPROM that NACKs while it finishes writing a page should be
  polled until it ACKs, with a timeout. A sensor that fails three times in a row has a real problem;
  report it rather than retrying forever.
- Stuck buses are the controller's job: adapters that support it implement `i2c_recover_bus()`, which
  clocks SCL as described in the I²C lesson. Client drivers should not toggle the bus pins themselves.
- Propagate errors up. A sensor driver whose read fails should return the error to user space, not
  report a stale or zero value that looks like a real measurement.

## Expose data through a subsystem

These examples only log a reading. A real driver registers the chip with the subsystem that fits:
**hwmon** for temperatures, voltages and fans monitored by tools such as `sensors`; **IIO** for ADCs,
accelerometers and other sensors with buffered, triggered sampling; **input** for buttons and touch
controllers. A sibling lesson covers IIO and input. Using a subsystem gives you a standard user-space
interface for free, instead of a custom character device that every application has to learn.

For chips with many registers, **regmap** removes much of the boilerplate above: one configuration
describes register and value sizes, and you get read, write and update-bits helpers, caching and
debugfs dumps over I²C or SPI alike. The GPIO, pinctrl and regmap lesson shows it.

## References

- Linux kernel `Documentation/i2c/writing-clients.rst`.
- Linux kernel `Documentation/spi/spi-summary.rst`.
- Linux kernel `include/linux/i2c.h` and `include/linux/spi/spi.h`.
