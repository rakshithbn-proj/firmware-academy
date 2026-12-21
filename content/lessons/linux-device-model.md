## Buses, devices and drivers

Every driver you write plugs into the same framework: the **Linux device model**. It has three
central ideas:

- A **bus** is a way devices are connected: `platform` (SoC peripherals described by the device tree),
  `i2c`, `spi`, `pci`, `usb` and others. Each bus knows how to decide whether a driver can handle a
  device.
- A **device** (`struct device`, embedded in `struct platform_device`, `struct i2c_client` and so on)
  represents one piece of hardware.
- A **driver** (`struct device_driver`, embedded in `struct platform_driver` and friends) handles a
  kind of device.

Devices and drivers register with their bus independently, in either order. Whenever a new device or
a new driver appears, the bus's **match** function compares them. For platform devices created from
the device tree, a match means a `compatible` string in the device's node equals one in the driver's
`of_match_table`. On a match, the driver core calls the driver's `probe()` with that device: the
device is now **bound** to the driver.

A fourth concept, the **class**, groups devices by what they do rather than how they are connected:
`/sys/class/net`, `/sys/class/input`, `/sys/class/hwmon`. User space usually finds devices through
classes.

## kobjects and sysfs

Underneath, each device, driver and bus contains a **kobject**: a reference-counted object with a
name and a parent. Every kobject appears as a directory in **sysfs**, mounted at `/sys`, which mirrors
the kernel's view of the hardware:

| Path | Shows |
|---|---|
| `/sys/devices/...` | The real hierarchy, following parents (SoC bus → controller → device) |
| `/sys/bus/platform/devices/` | Symlinks to every platform device |
| `/sys/bus/platform/drivers/acme-adc/` | The driver, with symlinks to the devices it is bound to |
| `/sys/class/<class>/` | Devices grouped by function |
| `/sys/devices/.../driver` | Symlink from a device to its bound driver (missing if unbound) |

Because devices are reference-counted, a `struct device` can outlive the driver's interest in it: an
open file or a sysfs reader may still hold a reference after `remove()`. The memory must be freed in
the device's `release` callback, never directly. For drivers, the `devm_` helpers handle this for the
data they allocate.

## The probe and remove lifecycle

- **`probe()`** runs when the driver binds. It acquires resources (registers, interrupts, clocks),
  initialises the hardware and registers with a subsystem. It returns 0 if the device is now usable,
  or a negative errno, in which case the driver core undoes the binding and frees `devm_` resources.
- **`remove()`** runs when the device is unbound: the module is unloaded, the device disappears, or
  someone unbinds it by hand. It must stop the hardware and undo what `probe()` did that `devm_` does not.

You can unbind and rebind a device from user space, which is a quick way to test that `remove()` and a
second `probe()` really work:

```text
echo 30a00000.adc > /sys/bus/platform/drivers/acme-adc/unbind
echo 30a00000.adc > /sys/bus/platform/drivers/acme-adc/bind
```

Run that in a loop with KASAN and kmemleak enabled and most cleanup bugs show themselves.

## Deferred probe

Devices depend on each other. An audio codec needs its clock, its regulator and its I²C bus, each
provided by another driver, and the order in which drivers load is not guaranteed. When `probe()`
asks for a resource whose provider has not bound yet, the request returns **`-EPROBE_DEFER`**. The
driver returns that code unchanged, and the core puts the device on a deferred list and retries it
whenever another driver binds successfully.

- Use `dev_err_probe(dev, ret, "...")` for these errors: it stays silent for `-EPROBE_DEFER` and records
  the reason, which appears in `/sys/kernel/debug/devices_deferred`.
- **fw_devlink** reads the device tree's phandle references (`clocks`, `resets`, `*-supply` and many
  more) and creates **device links**, so consumers are not even probed until their suppliers have
  bound. A device stuck "waiting for supplier" usually points to a supplier whose driver is missing
  or failed.
- A device that stays deferred forever is a bug, not a timing problem. After boot, check
  `devices_deferred` on any board where something is missing.

## Exposing attributes through sysfs

sysfs is also how drivers expose simple settings and status to user space. The rules are strict and
worth following: **one value per file**, in text, with a trailing newline. A complete platform driver
with one read-write attribute:

```c
struct acme_adc {
	struct mutex lock;
	u32 rate_hz;
};

static ssize_t rate_hz_show(struct device *dev, struct device_attribute *attr, char *buf)
{
	struct acme_adc *adc = dev_get_drvdata(dev);

	return sysfs_emit(buf, "%u\n", READ_ONCE(adc->rate_hz));
}

static ssize_t rate_hz_store(struct device *dev, struct device_attribute *attr,
			     const char *buf, size_t count)
{
	struct acme_adc *adc = dev_get_drvdata(dev);
	u32 rate;
	int ret;

	ret = kstrtou32(buf, 0, &rate);          /* accepts "1000\n" from echo */
	if (ret)
		return ret;
	if (rate < 1 || rate > 100000)
		return -EINVAL;

	mutex_lock(&adc->lock);
	WRITE_ONCE(adc->rate_hz, rate);           /* a real driver reprograms the hardware here */
	mutex_unlock(&adc->lock);
	return count;                             /* consumed the whole write */
}
static DEVICE_ATTR_RW(rate_hz);               /* rate_hz, mode 0644, uses the two functions above */

static struct attribute *acme_adc_attrs[] = {
	&dev_attr_rate_hz.attr,
	NULL,
};
ATTRIBUTE_GROUPS(acme_adc);                   /* defines acme_adc_groups */

static int acme_adc_probe(struct platform_device *pdev)
{
	struct acme_adc *adc;

	adc = devm_kzalloc(&pdev->dev, sizeof(*adc), GFP_KERNEL);
	if (!adc)
		return -ENOMEM;
	mutex_init(&adc->lock);
	adc->rate_hz = 1000;
	platform_set_drvdata(pdev, adc);          /* dev_get_drvdata() finds it again */
	dev_dbg(&pdev->dev, "bound\n");
	return 0;
}

static void acme_adc_remove(struct platform_device *pdev)
{
	dev_dbg(&pdev->dev, "unbound\n");        /* stop the hardware; devm_ undoes the rest */
}

static const struct of_device_id acme_adc_of_match[] = {
	{ .compatible = "acme,adc" },
	{ }
};
MODULE_DEVICE_TABLE(of, acme_adc_of_match);  /* lets udev autoload this module */

static struct platform_driver acme_adc_driver = {
	.probe  = acme_adc_probe,
	.remove = acme_adc_remove,
	.driver = {
		.name           = "acme-adc",
		.of_match_table = acme_adc_of_match,
		.dev_groups     = acme_adc_groups,  /* created with the device, before udev hears of it */
	},
};
module_platform_driver(acme_adc_driver);
```

From user space:

```text
$ cat /sys/bus/platform/devices/30a00000.adc/rate_hz
1000
$ echo 2000 > /sys/bus/platform/devices/30a00000.adc/rate_hz
```

Points worth noting:

- `DEVICE_ATTR_RW(rate_hz)` expects functions named `rate_hz_show` and `rate_hz_store` and creates
  the file with mode 0644. `DEVICE_ATTR_RO` and `DEVICE_ATTR_WO` exist too.
- `sysfs_emit()` is the safe way to format the output: it knows the buffer is one page and refuses to
  overflow it.
- `store()` validates its input and returns either a negative errno or the number of bytes consumed.
- Registering the attributes through **`.dev_groups`** creates them together with the device, before the
  "device added" event reaches user space. Creating files later in `probe()` with
  `device_create_file()` races with udev, which may look for them before they exist.
- New sysfs files are ABI. Document them in `Documentation/ABI/`, and do not change their format later.

## uevents, udev and module autoloading

When a device is added or removed, the kernel sends a **uevent** to user space. On most systems **udev**
(or **mdev** in BusyBox) receives it to create device nodes in `/dev` with the right permissions and
names, run rules, and load drivers.

Loading works through **modalias** strings. `MODULE_DEVICE_TABLE(of, acme_adc_of_match)` above
records an alias in the module (`of:N*T*Cacme,adc` for this driver). When the kernel creates a platform
device for a node with `compatible = "acme,adc"`, its uevent carries a matching modalias, and udev runs
`modprobe` with it. Forgetting `MODULE_DEVICE_TABLE` gives the classic "works when I insmod it by
hand, never loads at boot" bug.

## References

- Linux kernel `Documentation/driver-api/driver-model/` (overview, bus, device, driver).
- Linux kernel `Documentation/core-api/kobject.rst` and `Documentation/filesystems/sysfs.rst`.
- Linux kernel `Documentation/ABI/README` (documenting sysfs attributes).
