## The idea

Linux manages power at three levels, and a driver takes part in two of them:

| Level | What happens | Driver's role |
|---|---|---|
| **System sleep** (suspend-to-idle, suspend-to-RAM, hibernate) | the whole system stops; devices are suspended in dependency order, then resumed in reverse | `.suspend`/`.resume` (and `_late`, `_noirq` variants) in `struct dev_pm_ops` |
| **Runtime PM** | each device powers down when idle, while the system runs | `.runtime_suspend`/`.runtime_resume` plus get/put calls around hardware access |
| **CPU idle and frequency** | `cpuidle` picks idle states, `cpufreq` picks operating points (DVFS) | usually none, but drivers' latency needs constrain them (PM QoS) |

Underneath, **generic power domains** (genpd, `drivers/pmdomain/core.c`) switch a domain off when every
device in it is runtime-suspended. On many SoCs that is delegated to SCMI firmware running on a system
control processor.

## Why it matters

Battery life on phones and laptops, thermal headroom on GPUs and SoCs, and idle power on automotive ECUs
that must stay "on" with the ignition off all come from devices being off most of the time. Qualcomm,
NVIDIA Tegra and Arm platform teams expect drivers to be runtime-PM correct. The bugs are nasty: register
accesses to an unclocked block hang the bus, and a missed `put` keeps a domain on forever, which shows up
only as a battery complaint.

## The runtime PM model

Each device has a **usage count** and a state (active, suspending, suspended, resuming). The PM core
(`drivers/base/power/runtime.c`) calls your callbacks when the state must change:

- `pm_runtime_resume_and_get(dev)`: increments the count and resumes the device synchronously if it was
  suspended. On failure it drops the count again. Prefer it to `pm_runtime_get_sync()`, which leaves the
  count raised on error, a classic leak.
- `pm_runtime_put_autosuspend(dev)`: decrements the count. When it reaches zero, suspend is scheduled
  after the **autosuspend delay**, which stops a burst of accesses from power-cycling the block each time.
  Since Linux 6.17 this call also marks the device last-busy. Older kernels need
  `pm_runtime_mark_last_busy()` first.
- Parents are kept active while any child is active. **Device links** express other dependencies, for
  example a display controller that needs its PHY.

The state a powered-off block loses must be saved and restored by the driver:

```c
struct sensor {
	void __iomem *base;
	struct clk *clk;
	u32 saved_ctrl;          /* context lost when the power domain turns off */
};
```

```c
static int sensor_runtime_suspend(struct device *dev)
{
	struct sensor *s = dev_get_drvdata(dev);

	s->saved_ctrl = readl(s->base + REG_CTRL);   /* save what the hardware will forget */
	clk_disable_unprepare(s->clk);
	return 0;
}

static int sensor_runtime_resume(struct device *dev)
{
	struct sensor *s = dev_get_drvdata(dev);
	int ret;

	ret = clk_prepare_enable(s->clk);
	if (ret)
		return ret;
	writel(s->saved_ctrl, s->base + REG_CTRL);   /* restore before anyone touches it */
	return 0;
}

/* System sleep reuses the runtime callbacks: force the device down and back up. */
static DEFINE_RUNTIME_DEV_PM_OPS(sensor_pm_ops, sensor_runtime_suspend,
				 sensor_runtime_resume, NULL);
```

`DEFINE_RUNTIME_DEV_PM_OPS` wires the system-sleep callbacks to `pm_runtime_force_suspend()` and
`pm_runtime_force_resume()`, so one pair of functions serves both. Register the ops with
`.pm = pm_ptr(&sensor_pm_ops)`, so they compile away when `CONFIG_PM` is off.

Every hardware access is bracketed by get and put:

```c
static int sensor_read(struct device *dev, u32 *val)
{
	struct sensor *s = dev_get_drvdata(dev);
	int ret;

	ret = pm_runtime_resume_and_get(dev);   /* powers up if needed; drops the count on error */
	if (ret)
		return ret;
	*val = readl(s->base + REG_DATA);
	pm_runtime_put_autosuspend(dev);        /* marks last busy, suspends after the delay */
	return 0;
}
```

Probe brings the device up by hand, then hands it to the PM core:

```c
static int sensor_probe(struct platform_device *pdev)
{
	struct device *dev = &pdev->dev;
	struct sensor *s;
	int ret;

	s = devm_kzalloc(dev, sizeof(*s), GFP_KERNEL);
	if (!s)
		return -ENOMEM;
	s->base = devm_platform_ioremap_resource(pdev, 0);
	if (IS_ERR(s->base))
		return PTR_ERR(s->base);
	s->clk = devm_clk_get(dev, NULL);
	if (IS_ERR(s->clk))
		return PTR_ERR(s->clk);
	platform_set_drvdata(pdev, s);

	ret = clk_prepare_enable(s->clk);        /* active during probe */
	if (ret)
		return ret;
	writel(CTRL_EN, s->base + REG_CTRL);

	pm_runtime_set_active(dev);              /* tell the PM core the device is already on */
	pm_runtime_set_autosuspend_delay(dev, 200);
	pm_runtime_use_autosuspend(dev);
	ret = devm_pm_runtime_enable(dev);       /* disabled again automatically on unbind */
	if (ret) {
		clk_disable_unprepare(s->clk);
		return ret;
	}
	pm_runtime_put_autosuspend(dev);         /* nothing else holds a reference yet: allow suspend */
	return 0;
}
```

The whole driver, with a sysfs attribute that calls `sensor_read()`, was compile-checked as an
out-of-tree module with `W=1` against the 6.17 headers. It was not loaded on hardware. A production
driver would also handle remove ordering for the clock, and might use `devm_clk_get_enabled()`.

## System suspend ordering

During suspend the PM core walks devices **children before parents**, in phases: `prepare` →
`suspend` → `suspend_late` → `suspend_noirq`. Interrupt handlers are disabled before the `noirq` phase.
Resume runs the phases in reverse. Rules:

- Do not start new I/O after `suspend`. Complete or cancel queued work, and stop timers and threads.
- A device that must wake the system calls `device_init_wakeup()` and arms its IRQ with
  `enable_irq_wake()`.
- Debug with `echo 1 > /sys/power/pm_debug_messages` and `pm_print_times` on the kernel command line,
  then look for the device that takes seconds or fails.

## CPU idle and frequency

- **cpuidle** picks an idle state per CPU, from WFI to cluster power-down, using each state's target
  residency and exit latency. Deep states save power but add microseconds to milliseconds of wake-up
  latency.
- **cpufreq** (governors such as `schedutil`, driven by the scheduler's utilisation) picks a frequency
  and voltage. Reaching a lower operating point takes milliseconds.
- **PM QoS** lets a latency-sensitive driver or application cap the allowed exit latency
  (`cpu_latency_qos_add_request()`, or `/dev/cpu_dma_latency` from user space). Real-time systems also pin
  frequency and disable deep idle states on isolated CPUs.

## Debug this

*After adding runtime PM to an SPI ADC driver, the board hangs hard about 1 second after boot. There is
no oops; the JTAG debugger shows the CPU stuck on a load from the ADC's register block. Disabling runtime
PM in sysfs (`power/control = on`) makes the hang disappear.*

Diagnosis: something reads the register block while the device is runtime-suspended (clock gated or
domain off). An unclocked access stalls the bus on many SoCs. The 1-second timing matches the
autosuspend delay expiring after probe. Look for an access path without `pm_runtime_resume_and_get()`:
an IRQ handler, a debugfs file, a sysfs attribute or a timer callback. In the IRQ handler,
`pm_runtime_get_if_active()` tells you whether the device is powered without resuming it (resuming can
sleep). Check that probe calls `pm_runtime_set_active()` before enabling runtime PM, or the PM core
thinks the device is off while it is on, and usage counts drift.

## Interview answer

> **"How do you add runtime PM to a driver?"**
> "Implement runtime suspend and resume that gate clocks and save and restore whatever register state the
> domain loses. In probe, after powering the block for initialisation, call `pm_runtime_set_active`, set
> an autosuspend delay so bursts don't power-cycle the block, enable runtime PM (`devm_pm_runtime_enable`)
> and drop probe's reference. Every hardware access path, including IRQ handlers, sysfs and debugfs, is
> bracketed with `pm_runtime_resume_and_get` and `pm_runtime_put_autosuspend`. I use
> `DEFINE_RUNTIME_DEV_PM_OPS` so system sleep forces the same callbacks. The two classic bugs are touching
> registers while suspended, which hangs the bus, and an unbalanced get, which keeps the domain on forever
> and only shows up as battery drain. The counts are visible in sysfs under `power/` to check."

## References

- Linux v6.17: `include/linux/pm_runtime.h`, `include/linux/pm.h`, `drivers/base/power/runtime.c`,
  `drivers/pmdomain/core.c`.
- Kernel docs: `Documentation/power/runtime_pm.rst`, `Documentation/driver-api/pm/devices.rst`.
- Arm, *System Control and Management Interface (SCMI)* specification (DEN 0056) for firmware-managed
  power domains and performance levels.
