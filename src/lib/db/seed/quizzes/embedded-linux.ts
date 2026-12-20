import type { QuizQuestion } from "../../schema";

export const embeddedLinuxQuizzes: Record<string, QuizQuestion[]> = {
  "device-tree-fundamentals": [
    {
      question: 'A node has `compatible = "acme,soc-uart", "ns16550a";`. No driver matches "acme,soc-uart". What happens?',
      choices: [
        "The device is never probed",
        "The kernel tries the next string and a driver matching \"ns16550a\" can bind",
        "The kernel panics during boot",
        "The node is automatically marked disabled",
      ],
      answerIndex: 1,
      explanation:
        "compatible is ordered from most specific to most generic. The driver core tries each string in turn, so a generic driver can take over when no specific driver exists.",
    },
    {
      question: "How many 32-bit cells does each address in a node's `reg` property use?",
      choices: [
        "Always one",
        "Whatever the node's own #address-cells says",
        "Whatever the parent node's #address-cells says",
        "Two on 64-bit kernels, one on 32-bit kernels",
      ],
      answerIndex: 2,
      explanation: "#address-cells and #size-cells on the parent define how children's reg values are encoded.",
    },
    {
      question: "In `clocks = <&rcc 12>;`, what is `&rcc`?",
      choices: [
        "A C pointer to the clock driver",
        "A phandle referencing the clock-controller node labelled rcc",
        "The physical address of the clock controller",
        "A macro expanded by the C preprocessor to 12",
      ],
      answerIndex: 1,
      explanation:
        "&label becomes a phandle: a reference to another node. The cells after it are arguments interpreted by that provider (count set by its #clock-cells).",
    },
    {
      question: "Your board uses a peripheral that the SoC .dtsi describes with status = \"disabled\". What is the usual way to enable it?",
      choices: [
        "Copy the whole node into the board .dts and edit it",
        "Reference it by label in the board .dts (&uart2 { status = \"okay\"; };) and add board-specific properties",
        "Delete the status property from the vendor .dtsi",
        "Pass status=okay on the kernel command line",
      ],
      answerIndex: 1,
      explanation:
        "Board files include the SoC .dtsi and override nodes by label. This keeps the SoC description shared and the board file small.",
    },
    {
      question: "Which tool shows the device tree the running kernel actually received?",
      choices: [
        "Reading /proc/device-tree (e.g. dtc -I fs -O dts /proc/device-tree)",
        "Opening the board .dts in the source tree",
        "Running lsusb",
        "Reading /etc/fstab",
      ],
      answerIndex: 0,
      explanation:
        "The live tree is exported under /proc/device-tree (/sys/firmware/devicetree/base). It reflects the DTB and any overlays the bootloader applied, which may differ from your source.",
    },
  ],
  "kernel-modules-basics": [
    {
      question: "Your module's init function allocates a buffer, then fails to register a device. What must it do?",
      choices: [
        "Return 0 so the module stays loaded and can be fixed later",
        "Free the buffer and return a negative error code",
        "Call module_exit() manually",
        "Nothing: the kernel frees everything a module allocated",
      ],
      answerIndex: 1,
      explanation:
        "A non-zero return from init aborts the load and the exit function is NOT called, so init must undo its own partial setup (typically with goto error labels).",
    },
    {
      question: "insmod fails with a 'version magic' error. What is the cause?",
      choices: [
        "The module has no MODULE_LICENSE",
        "The module was built against a different kernel version or configuration than the running kernel",
        "The module file is not executable",
        "A module parameter was missing",
      ],
      answerIndex: 1,
      explanation: "Modules must be built against the exact kernel they load into; KDIR must point at that kernel's build tree.",
    },
    {
      question: "Which statement about EXPORT_SYMBOL_GPL is correct?",
      choices: [
        "It makes a symbol available only to GPL-compatible modules",
        "It exports a symbol to user space",
        "It is required for every function in a module",
        "It disables the symbol when the kernel is tainted",
      ],
      answerIndex: 0,
      explanation:
        "GPL-only exports can be linked only by modules that declare a GPL-compatible MODULE_LICENSE; many core kernel APIs are exported this way.",
    },
    {
      question: "A module declares `module_param(count, int, 0644);`. Where can you read the value at runtime?",
      choices: ["/proc/modules", "/sys/module/<name>/parameters/count", "/dev/<name>", "Only in dmesg"],
      answerIndex: 1,
      explanation: "Non-zero permissions expose the parameter in sysfs under /sys/module/<module>/parameters/.",
    },
    {
      question: "What does modprobe do that insmod does not?",
      choices: [
        "Loads modules from /lib/modules and resolves their dependencies using modules.dep",
        "Builds the module from source",
        "Loads modules into user space",
        "Bypasses the module signature check",
      ],
      answerIndex: 0,
      explanation: "insmod loads exactly one file; modprobe looks modules up by name and loads their dependencies first.",
    },
  ],
  "character-device-drivers": [
    {
      question: "Why must a driver use copy_from_user() instead of dereferencing the user pointer directly?",
      choices: [
        "copy_from_user() is faster",
        "User pointers are untrusted and may be invalid or unmapped; the helper validates the range and handles faults safely",
        "Kernel code cannot read memory at all",
        "Direct dereferencing only works on 32-bit systems",
      ],
      answerIndex: 1,
      explanation:
        "A user pointer could point into kernel memory or at unmapped pages. The copy helpers check the range and recover from page faults, returning the number of bytes not copied.",
    },
    {
      question: "copy_to_user() returned 12. What should your read() return?",
      choices: ["12", "0", "-EFAULT", "The requested length"],
      answerIndex: 2,
      explanation: "A non-zero return is the number of bytes that could NOT be copied, which means a bad user buffer: return -EFAULT.",
    },
    {
      question: "Where is it NOT allowed to call copy_to_user()?",
      choices: ["In a read() file operation", "While holding a spinlock", "While holding a mutex", "In an ioctl handler"],
      answerIndex: 1,
      explanation: "The copy may fault in a page and sleep; sleeping while holding a spinlock (atomic context) is forbidden.",
    },
    {
      question: "What does returning 0 from a read() file operation tell user space?",
      choices: ["An error occurred", "End of file", "Try again later", "The buffer was too small"],
      answerIndex: 1,
      explanation: "By convention read() returning 0 means EOF; errors are negative errno values and partial reads return a positive count.",
    },
    {
      question: "You need a single simple /dev node. What is the simplest registration API?",
      choices: [
        "register_chrdev with a hard-coded major number",
        "misc_register() with a struct miscdevice",
        "Creating the node with mknod from the init function",
        "A platform driver with no file operations",
      ],
      answerIndex: 1,
      explanation: "The misc subsystem allocates a minor under a shared major and creates the device node for you.",
    },
  ],
  "platform-drivers": [
    {
      question: "devm_clk_get_enabled() returns -EPROBE_DEFER in probe(). What should the driver do?",
      choices: [
        "Retry in a loop until the clock appears",
        "Return the error (e.g. via dev_err_probe) so the driver core retries the probe later",
        "Continue without the clock",
        "Call panic() because the device tree is wrong",
      ],
      answerIndex: 1,
      explanation:
        "-EPROBE_DEFER means a provider hasn't probed yet. Returning it lets the driver core retry once other drivers bind; dev_err_probe records the reason without log spam.",
    },
    {
      question: "What does platform_get_irq(pdev, 0) return?",
      choices: [
        "The raw GIC interrupt ID from the device tree",
        "A Linux IRQ number (virtual) mapped from the node's first interrupts entry, or a negative error",
        "The address of the interrupt handler",
        "Always 0 on success",
      ],
      answerIndex: 1,
      explanation: "Linux maps hardware interrupt specifiers to virtual IRQ numbers; pass that number to request_irq.",
    },
    {
      question: "Why do drivers include MODULE_DEVICE_TABLE(of, my_of_match)?",
      choices: [
        "It is required for the driver to compile",
        "It generates module aliases so udev/modprobe can autoload the module when a matching device appears",
        "It registers the driver with the driver core",
        "It validates the device tree at build time",
      ],
      answerIndex: 1,
      explanation: "The of_match_table binds devices at runtime; MODULE_DEVICE_TABLE exports the same IDs as aliases for module autoloading.",
    },
    {
      question: "A driver allocates everything with devm_* functions. What happens when probe() fails halfway?",
      choices: [
        "The resources leak until reboot",
        "Resources acquired so far are released automatically, in reverse order",
        "The kernel retries probe() forever",
        "remove() is called to clean up",
      ],
      answerIndex: 1,
      explanation: "Managed resources are tied to the device and released on probe failure or unbind, removing most error-path code.",
    },
    {
      question: "How should a driver read an optional integer property like acme,period-us?",
      choices: [
        "Parse /proc/device-tree from the driver",
        "device_property_read_u32() (or of_property_read_u32()) and fall back to a default if it returns an error",
        "Hard-code it; device tree properties are only for the bootloader",
        "readl() at the node's address",
      ],
      answerIndex: 1,
      explanation: "The property APIs return an error when the property is absent, so optional properties get a default value.",
    },
  ],
  "linux-interrupt-handling": [
    {
      question: "Your sensor is on I²C and signals data-ready with an interrupt. Where should you read its registers?",
      choices: [
        "In the hard-IRQ handler",
        "In a threaded IRQ handler (request_threaded_irq with IRQF_ONESHOT)",
        "In a tasklet",
        "In a softirq",
      ],
      answerIndex: 1,
      explanation:
        "I²C transfers sleep, which is forbidden in hard-IRQ and softirq/tasklet context. The threaded handler runs in process context and IRQF_ONESHOT keeps the line masked until it finishes.",
    },
    {
      question: "When must a handler return IRQ_NONE?",
      choices: [
        "When it handled the interrupt quickly",
        "When its device did not raise the interrupt (e.g. on a shared line)",
        "When it wants the thread function to run",
        "Never; IRQ_NONE is deprecated",
      ],
      answerIndex: 1,
      explanation: "IRQ_NONE tells the core the interrupt wasn't yours; persistent unclaimed interrupts get the line disabled.",
    },
    {
      question: "Why is IRQF_ONESHOT required when the primary handler is NULL?",
      choices: [
        "To make the handler run only once ever",
        "So the line stays masked until the threaded handler completes, preventing a level-triggered interrupt storm",
        "To allow the line to be shared",
        "To run the handler on one CPU only",
      ],
      answerIndex: 1,
      explanation: "Without a primary handler nothing silences the device before the thread runs, so the line must stay masked until the thread is done.",
    },
    {
      question: "Which of these may sleep?",
      choices: ["A timer callback", "A tasklet", "A workqueue item", "Code holding a spinlock"],
      answerIndex: 2,
      explanation: "Workqueue items run in kernel worker threads (process context). Timers and tasklets run in softirq context; spinlock holders are atomic.",
    },
    {
      question: "/proc/interrupts shows your IRQ count stuck at 0. What is a sensible first check?",
      choices: [
        "Increase the kernel log level",
        "The device tree interrupts property, trigger type and pin multiplexing",
        "Recompile with -O0",
        "Switch the handler to a tasklet",
      ],
      answerIndex: 1,
      explanation: "A count that never moves means the interrupt isn't reaching the controller or is mapped wrong: check DT, trigger type and pinmux.",
    },
  ],
  "kernel-locking": [
    {
      question: "Data is shared between an ioctl handler and the device's hard-IRQ handler. Which locking is correct in the ioctl path?",
      choices: ["mutex_lock()", "spin_lock()", "spin_lock_irqsave()", "No lock is needed on a single core"],
      answerIndex: 2,
      explanation:
        "Plain spin_lock lets the interrupt fire on the same CPU and spin forever on the held lock. irqsave disables local interrupts while the lock is held.",
    },
    {
      question: "Why can't a hard-IRQ handler take a mutex?",
      choices: [
        "Mutexes are slower than spinlocks",
        "Taking a mutex may sleep, and interrupt context cannot sleep",
        "Mutexes only work in user space",
        "Interrupt handlers cannot access global data",
      ],
      answerIndex: 1,
      explanation: "A contended mutex puts the caller to sleep; there is no task to put to sleep in hard-IRQ context.",
    },
    {
      question: "What does synchronize_rcu() guarantee to an RCU writer?",
      choices: [
        "No new readers will ever start",
        "All readers that might still be using the old version have finished, so it can be freed",
        "The writer holds an exclusive lock",
        "All CPUs have flushed their caches",
      ],
      answerIndex: 1,
      explanation: "It waits for a grace period: every pre-existing RCU read-side critical section has completed.",
    },
    {
      question: "Path 1 takes lock A then lock B. Path 2 takes lock B then lock A. What is the risk, and what detects it?",
      choices: [
        "No risk if both paths are short",
        "An ABBA deadlock; lockdep reports the inverted order even if the deadlock never happened",
        "Priority inversion; detected by ftrace",
        "Memory corruption; detected by KASAN",
      ],
      answerIndex: 1,
      explanation: "Inconsistent lock ordering can deadlock; lockdep records observed orders and warns on the first inversion.",
    },
    {
      question: "Which is the best fit for a routing table read on every packet and updated a few times a day?",
      choices: ["A global mutex", "RCU", "A spinlock with interrupts disabled", "A semaphore"],
      answerIndex: 1,
      explanation: "RCU makes readers almost free and moves the cost to rare writers: ideal for read-mostly data.",
    },
  ],
};
