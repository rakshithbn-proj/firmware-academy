## Three tools, three questions

| Question | Tool |
|---|---|
| What did my driver decide, and why? | `printk` and its wrappers, switched on at run time with **dynamic debug** |
| What ran, in what order, on which CPU, and when? | **ftrace** events and the function tracer |
| Where does the time go inside a slow call? | ftrace's **function_graph** tracer |

All three work on a production kernel without rebuilding it, provided the options are enabled
(`CONFIG_DYNAMIC_DEBUG`, `CONFIG_FTRACE` with `CONFIG_FUNCTION_TRACER`, `CONFIG_FUNCTION_GRAPH_TRACER`
and event tracing). Most distribution and vendor kernels enable them; check before you need them in the
field. The driver example compiles as a module against a 6.17 kernel.

## printk and log levels

Drivers log through wrappers that add the device name: `dev_err()`, `dev_warn()`, `dev_info()`,
`dev_dbg()`. Code without a device uses `pr_err()` … `pr_debug()`, usually with a `pr_fmt()` prefix
defined at the top of the file. Each message has a level from `KERN_EMERG` (0) to `KERN_DEBUG` (7).

```sh
dmesg -w                         # follow the kernel log
dmesg -l err,warn                # only errors and warnings
cat /proc/sys/kernel/printk      # console level, default level, minimum, boot default
dmesg -n 8                       # print everything on the console (slow on a serial port)
```

Guidelines that keep logs useful:

- **Errors say what failed and the error code**: `"read 0x%02x failed: %d\n"`. Log once where the error
  is handled, not at every level it passes through.
- **Probe failures use `dev_err_probe()`**, which stays quiet for `-EPROBE_DEFER` and records the reason
  in `/sys/kernel/debug/devices_deferred`.
- **Anything that can repeat quickly is rate-limited** (`dev_err_ratelimited()`), or a stuck sensor
  floods the log, fills the disk and slows the system: printing to a 115200 baud console costs about
  87 µs per character.
- **Successful probes are quiet.** One `dev_info()` line with a version number is the most a driver
  should print on a normal boot.

## Dynamic debug: debug messages switched on in the field

`pr_debug()` and `dev_dbg()` compile to nothing unless the file defines `DEBUG` or the kernel has
`CONFIG_DYNAMIC_DEBUG`. With dynamic debug, every such call site is registered and can be enabled
individually at run time:

```c
static int acme_read_block(struct i2c_client *client, u8 reg, u8 *buf, unsigned int len)
{
	int ret = i2c_smbus_read_i2c_block_data(client, reg, len, buf);

	trace_acme_xfer(reg, len, ret);			/* near-zero cost while disabled */
	dev_dbg(&client->dev, "read %u bytes from 0x%02x: %d\n", len, reg, ret);
	if (ret < 0)
		dev_err_ratelimited(&client->dev, "read 0x%02x failed: %d\n", reg, ret);
	return ret < 0 ? ret : 0;
}
```

The control file lives in debugfs (`/sys/kernel/debug/dynamic_debug/control`) and, on recent kernels,
also at `/proc/dynamic_debug/control`. Each line written is a query that selects call sites, followed by
flags:

```sh
cd /sys/kernel/debug/dynamic_debug
grep acme control                                  # list call sites; "=_" off, "=p" on
echo 'module acme +p' > control                    # every dev_dbg/pr_debug in the module
echo 'func acme_read_block +pfl' > control         # one function, prefix function name and line
echo 'file drivers/misc/acme.c line 40-80 +p' > control
echo 'module acme -p' > control                    # off again
```

Flags: `p` enables printing; `f`, `l`, `m`, `t` and `s` add the function name, line number, module
name, thread ID and source file to each message; `=_` clears everything. For messages during boot or
module load, pass the query on the command line (`dyndbg="module acme +p"`, or `acme.dyndbg=+p` for one
module) or to modprobe (`modprobe acme dyndbg=+p`).

Dynamic debug turns "rebuild the kernel with `#define DEBUG` and ship a test image" into one command on
the unit in front of you, which is why driver debug messages belong in `dev_dbg()` rather than behind
private `#ifdef`s.

## ftrace: the kernel's built-in tracer

ftrace is controlled through **tracefs**, normally mounted at `/sys/kernel/tracing`. It records into a
per-CPU ring buffer with timestamps, at a cost low enough to leave in production kernels.

### Events

Hundreds of **tracepoints** are compiled into the kernel: scheduler switches, interrupts, timers, block
I/O, and per subsystem (`i2c`, `spi`, `gpio`, `regmap`, `dma_fence` …). Enabling them requires no
rebuild:

```sh
cd /sys/kernel/tracing
ls events/                                   # subsystems with tracepoints
echo 1 > events/irq/irq_handler_entry/enable
echo 1 > events/irq/irq_handler_exit/enable
echo 1 > tracing_on; sleep 1; echo 0 > tracing_on
cat trace
```

Output captured on a virtual machine (header trimmed):

```text
#           TASK-PID     CPU#  |||||  TIMESTAMP  FUNCTION
#              | |         |   |||||     |         |
          <idle>-0       [002] d.h1.   859.502702: irq_handler_entry: irq=52 name=virtio9-input.0
          <idle>-0       [002] d.h1.   859.502709: irq_handler_exit: irq=52 ret=handled
          <idle>-0       [003] d.h1.   859.503024: irq_handler_entry: irq=53 name=virtio9-output.0
          <idle>-0       [003] d.h1.   859.503027: irq_handler_exit: irq=53 ret=handled
```

Each line gives the task that was running, the CPU, context flags (`d` interrupts off, `h` in a hard
IRQ), a timestamp in seconds and the event's fields. The handler for IRQ 52 ran for 7 µs. Useful habits:

- `cat trace_pipe` streams events and consumes them, for watching live; `trace` is a snapshot.
- **Filters** keep the buffer small: `echo 'irq == 52' > events/irq/irq_handler_entry/filter`.
- `events/<subsys>/<event>/format` lists the fields available for filters.
- `echo 4096 > buffer_size_kb` gives more history per CPU for rare problems.
- The `i2c`, `spi` and `regmap` events show every transfer and register access a driver makes, with
  no driver changes, which often answers "did the driver write that register, and when?".

### Your own tracepoints

A driver can define events for its own hot paths. The definition goes in a header:

```c
TRACE_EVENT(acme_xfer,
	TP_PROTO(unsigned int reg, unsigned int len, int ret),
	TP_ARGS(reg, len, ret),

	TP_STRUCT__entry(
		__field(unsigned int, reg)
		__field(unsigned int, len)
		__field(int, ret)
	),

	TP_fast_assign(
		__entry->reg = reg;
		__entry->len = len;
		__entry->ret = ret;
	),

	TP_printk("reg=0x%02x len=%u ret=%d", __entry->reg, __entry->len, __entry->ret)
);
```

The header also sets `TRACE_SYSTEM` (here `acme`, which becomes `events/acme/`), and one C file defines
`CREATE_TRACE_POINTS` before including it. A disabled tracepoint costs a patched-out branch, so unlike
`printk` it can stay in fast paths permanently. For a quick experiment, `trace_printk()` writes to the
ftrace buffer instead of the console; it prints a warning banner at boot and is not for committed code.

### The function tracer

The `function` tracer records every call to selected kernel functions. Always filter it, or it records
millions of calls per second:

```sh
cat available_tracers                         # e.g. function_graph function nop
echo 'acme_*' > set_ftrace_filter              # globs allowed; see available_filter_functions
echo function > current_tracer
echo 1 > options/func_stack_trace              # also record who called each function
cat trace
echo nop > current_tracer                      # stop and clear
```

Functions that are `static inline` or were inlined by the compiler do not appear. If a driver function
is missing from `available_filter_functions`, that is usually why.

## function_graph: finding the slow path

`function_graph` records entry and exit of every function below a chosen one, with the duration of each
call. Point it at the slow operation:

```sh
echo acme_read_block > set_graph_function
echo 4 > max_graph_depth                       # keep the output readable
echo function_graph > current_tracer
cat /sys/bus/i2c/devices/2-0048/some_attribute # trigger the operation
cat trace
```

Illustrative output, shortened:

```text
# CPU  DURATION                  FUNCTION CALLS
# |     |   |                     |   |   |   |
 1)               |  acme_read_block() {
 1)               |    i2c_smbus_read_i2c_block_data() {
 1)               |      i2c_smbus_xfer() {
 1)   0.412 us    |        i2c_adapter_lock_bus();
 1) ! 681.906 us  |        __i2c_smbus_xfer();
 1)   0.288 us    |        i2c_adapter_unlock_bus();
 1) ! 684.017 us  |      }
 1) ! 684.873 us  |    }
 1)   0.198 us    |    __dynamic_dev_dbg();
 1) ! 687.552 us  |  }
```

The markers flag long calls: `+` over 10 µs, `!` over 100 µs, `#` over 1 ms, `*` over 10 ms, `@` over
100 ms, `$` over 1 s. Here almost all of the 0.69 ms is the bus transfer itself. A 4-byte block read is
7 bytes on the wire (address, register, address again, 4 data bytes) of 9 bit times each, plus START,
repeated START and STOP: about 650 µs at 100 kHz. The fix is a faster bus clock or fewer reads, not
driver code. Follow the markers down until the time is in a function you can change. Setting `tracing_thresh` (in µs)
records only calls longer than the threshold, which finds rare slow calls during a long run.

## trace-cmd and KernelShark

Writing to tracefs by hand is fine for quick checks. **trace-cmd** does the same in one command and
saves a file you can analyse elsewhere, and **KernelShark** shows the file on a timeline per CPU:

```sh
trace-cmd record -p function_graph -g acme_read_block -F ./read-sensor   # graph one command's calls
trace-cmd record -e irq -e sched_switch -e i2c sleep 5                    # events for 5 seconds
trace-cmd report | less                                                   # text view of trace.dat
```

`-p` selects the tracer, `-g` the graph function, `-e` events, `-l` a function filter, and `-F` traces
only the given command. A timeline of `sched_switch` and IRQ events answers questions such as "why did
my thread start 3 ms late?": you can see which task or interrupt held the CPU.

## Choosing quickly

- A driver misbehaves at a customer site: enable its `dev_dbg()` messages with dynamic debug.
- "Did the driver touch the hardware, and when?": `i2c`, `spi`, `regmap` and `gpio` events.
- Latency or ordering between threads, interrupts and CPUs: events plus trace-cmd and KernelShark.
- One call is slow: `function_graph` with `set_graph_function`.
- Also worth knowing: **kprobe events** (`kprobe_events` in tracefs) add a probe on almost any kernel
  function without rebuilding, and `perf` and BPF tools such as `bpftrace` build on the same
  infrastructure for statistics and profiling.

## References

- Linux kernel `Documentation/trace/ftrace.rst`.
- Linux kernel `Documentation/admin-guide/dynamic-debug-howto.rst`.
- Linux kernel `Documentation/core-api/printk-basics.rst`.
