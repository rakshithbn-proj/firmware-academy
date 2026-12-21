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
      question: "Why does the kernel create platform devices for SoC peripherals from the device tree, instead of finding them the way it finds PCI or USB devices?",
      choices: [
        "Device tree is faster to parse than PCI configuration space",
        "On-SoC peripherals on internal buses cannot be discovered or enumerated, so their existence, registers and interrupts must be described",
        "Platform devices do not need drivers",
        "PCI and USB devices are also created from the device tree",
      ],
      answerIndex: 1,
      explanation: "PCI and USB devices identify themselves during enumeration. A memory-mapped SoC block does not, so the device tree (or ACPI) describes it and the driver core matches it by compatible string.",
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
  "embedded-linux-boot-flow": [
    {
      question: "On arm64, how does the kernel learn its command line from U-Boot?",
      choices: [
        "From a fixed address in RAM",
        "From the bootargs property U-Boot writes into the device tree's /chosen node",
        "From an environment variable in flash",
        "It is always compiled into the kernel",
      ],
      answerIndex: 1,
      explanation: "U-Boot copies bootargs into /chosen in the DTB it passes in x0. The result is visible later in /proc/cmdline.",
    },
    {
      question: "Boot stops with `VFS: Unable to mount root fs on unknown-block(0,0)`. What is a likely cause?",
      choices: [
        "The init program is missing",
        "The root device does not exist yet: its driver is a module that is not loaded, the name is wrong, or rootwait is missing",
        "The device tree is too large",
        "The console is misconfigured",
      ],
      answerIndex: 1,
      explanation: "unknown-block(0,0) means no such block device. Build the storage driver in, use an initramfs, fix root=, or add rootwait for slow devices.",
    },
    {
      question: "What happens if PID 1 exits?",
      choices: [
        "The kernel starts a shell",
        "The kernel panics (\"Attempted to kill init!\")",
        "systemd restarts it",
        "Nothing; another process becomes PID 1",
      ],
      answerIndex: 1,
      explanation: "The kernel cannot run without init. A custom init must never return, and must reap all children, including orphans it adopts.",
    },
    {
      question: "When is an initramfs genuinely needed?",
      choices: [
        "Always, on every embedded system",
        "When mounting the real root needs logic first: encryption, LVM or network root, A/B selection or a filesystem check",
        "Only for systemd",
        "Only on x86",
      ],
      answerIndex: 1,
      explanation: "If the root is a plain partition whose driver is built in, the kernel can mount it directly, which saves boot time.",
    },
    {
      question: "Why use root=PARTUUID=... instead of root=/dev/mmcblk1p2?",
      choices: [
        "PARTUUID is faster to read",
        "Device numbering can change (for example when an SD card is present), while a partition UUID identifies the right partition regardless",
        "The kernel cannot parse /dev names",
        "It enables encryption",
      ],
      answerIndex: 1,
      explanation: "mmcblk numbering depends on probe order. PARTUUID refers to the partition itself.",
    },
  ],
  "yocto-and-buildroot": [
    {
      question: "Your SoC vendor ships its supported BSP, GPU drivers and security updates as a Yocto layer. What does that suggest?",
      choices: [
        "Buildroot is always better for vendor parts",
        "Yocto is likely the better fit, because using the vendor layer avoids porting all of that support yourself",
        "Use neither and build by hand",
        "It makes no difference",
      ],
      answerIndex: 1,
      explanation: "Vendor support often decides the choice. Buildroot is simpler, but porting a vendor BSP to it is real work.",
    },
    {
      question: "In Yocto, how should you change a recipe that lives in a vendor's BSP layer?",
      choices: [
        "Edit the vendor's recipe directly",
        "Add a .bbappend in your own layer",
        "Copy the layer into your repository and edit it",
        "Use local.conf for all changes",
      ],
      answerIndex: 1,
      explanation: "Appends keep your changes separate, so the vendor layer can be updated without merge conflicts.",
    },
    {
      question: "Why is `IMAGE_INSTALL:append = \" sensord\"` written with a leading space?",
      choices: [
        "It is a BitBake comment marker",
        ":append concatenates exactly what is written, so without the space the name would merge with the previous package name",
        "Spaces mark packages as optional",
        "It is only style",
      ],
      answerIndex: 1,
      explanation: "IMAGE_INSTALL is a space-separated list; :append does plain string concatenation.",
    },
    {
      question: "What is a kernel configuration fragment's advantage over a full defconfig?",
      choices: [
        "It builds faster",
        "It lists only your changes, so it keeps applying when the BSP's base configuration moves to a new kernel",
        "It disables all other options",
        "It is required by Buildroot only",
      ],
      answerIndex: 1,
      explanation: "A full defconfig copy freezes every option; a fragment says only what you need on top of the vendor's configuration.",
    },
    {
      question: "Which practice makes a build reproducible years later?",
      choices: [
        "Always fetching the latest layer commits",
        "Pinning every layer and source revision and keeping a mirror of downloaded sources",
        "Building only on developer laptops",
        "Deleting the sstate cache regularly",
      ],
      answerIndex: 1,
      explanation: "Upstream sites disappear and branches move. Pinned revisions plus a download mirror (proven with BB_NO_NETWORK) keep builds repeatable.",
    },
  ],
  "kernel-coding-rules": [
    {
      question: "Code holding a spinlock needs to allocate memory. Which GFP flag is correct?",
      choices: ["GFP_KERNEL", "GFP_ATOMIC", "GFP_NOFS", "GFP_DMA"],
      answerIndex: 1,
      explanation: "GFP_KERNEL may sleep, which is forbidden with a spinlock held or in interrupt context. GFP_ATOMIC never sleeps but fails more often; preallocating is better still.",
    },
    {
      question: "A driver checks `if (!clk)` after `clk = devm_clk_get(dev, NULL);`. What is wrong?",
      choices: [
        "Nothing",
        "devm_clk_get() returns an ERR_PTR on failure, never NULL, so the check misses every error; use IS_ERR()",
        "It should check clk == 0",
        "devm_clk_get() cannot fail",
      ],
      answerIndex: 1,
      explanation: "Most get functions encode errors with ERR_PTR. kmalloc returns NULL. Mixing the conventions hides failures.",
    },
    {
      question: "Which return value should an unknown or invalid kernel operation use?",
      choices: [
        "A positive error code such as 22",
        "A negative errno such as -EINVAL, with 0 for success",
        "-1 for every error",
        "NULL",
      ],
      answerIndex: 1,
      explanation: "Kernel functions return 0 or a negative errno; user space sees it as errno. Choose the code that describes the failure.",
    },
    {
      question: "What is the purpose of `#define pr_fmt(fmt) KBUILD_MODNAME \": \" fmt` at the top of a file?",
      choices: [
        "It enables debug messages",
        "It prefixes every pr_* message from the file with the module name",
        "It rate-limits messages",
        "It sends messages to user space",
      ],
      answerIndex: 1,
      explanation: "pr_fmt is applied by the pr_* macros. It must be defined before the includes. dev_* messages already carry the device name.",
    },
    {
      question: "Why should a driver avoid a 4 KB array as a local variable?",
      choices: [
        "Local arrays are slower",
        "Kernel stacks are small and fixed (typically 16 KB on 64-bit), and overflowing one corrupts memory",
        "Arrays are not allowed in kernel C",
        "It would be placed in user space",
      ],
      answerIndex: 1,
      explanation: "Large buffers belong in allocated memory or the driver's private structure.",
    },
  ],
  "ioctl-mmap-poll": [
    {
      question: "An application calls an ioctl command the driver does not support. What should the driver return?",
      choices: ["-EINVAL", "-ENOTTY", "0", "-EFAULT"],
      answerIndex: 1,
      explanation: "-ENOTTY ('inappropriate ioctl for device') is the convention for unknown commands. -EFAULT is for bad user pointers.",
    },
    {
      question: "Why should ioctl argument structures use __u32 and __u64 rather than long or pointers?",
      choices: [
        "They are faster",
        "long and pointers change size between 32-bit and 64-bit processes, breaking the ABI and compat_ioctl",
        "The kernel cannot use long",
        "They are required by _IOR",
      ],
      answerIndex: 1,
      explanation: "Fixed-size types keep the layout identical for every process, so one definition works for 32-bit programs on 64-bit kernels.",
    },
    {
      question: "In a poll callback, what does poll_wait() do?",
      choices: [
        "Sleeps until data arrives",
        "Registers the driver's wait queue with the poll machinery without sleeping; the core sleeps and calls poll again after a wake-up",
        "Wakes all readers",
        "Copies data to user space",
      ],
      answerIndex: 1,
      explanation: "The driver's poll() must not block. It registers the queue and reports what is possible right now.",
    },
    {
      question: "poll() reports a device as readable, but the following read() blocks. What is the bug?",
      choices: [
        "The application should use select() instead",
        "The condition poll() reports differs from the condition read() waits for; both must use the same check",
        "The wait queue was not initialised",
        "read() should always block",
      ],
      answerIndex: 1,
      explanation: "Event loops rely on poll() and read() agreeing. Sharing one helper for the condition prevents the mismatch.",
    },
    {
      question: "Which helper maps a coherent DMA buffer into user space with correct cache attributes?",
      choices: ["remap_vmalloc_range()", "dma_mmap_coherent()", "copy_to_user()", "ioremap()"],
      answerIndex: 1,
      explanation: "dma_mmap_coherent() pairs with dma_alloc_coherent(). remap_vmalloc_range() is for vmalloc_user() buffers, vm_iomap_memory() for device memory.",
    },
  ],
  "linux-device-model": [
    {
      question: "A platform driver and a device-tree node exist. What makes the driver core call the driver's probe()?",
      choices: [
        "The driver's name matching the node name",
        "A compatible string in the node matching one in the driver's of_match_table",
        "The order in which modules are loaded",
        "An entry in /etc/modules",
      ],
      answerIndex: 1,
      explanation: "The platform bus's match function compares compatible strings. Devices and drivers can register in either order.",
    },
    {
      question: "probe() requests a clock whose provider has not bound yet. What should it do?",
      choices: [
        "Retry in a loop with msleep()",
        "Return the -EPROBE_DEFER it received, ideally through dev_err_probe(), so the core retries later",
        "Continue without the clock",
        "Return -ENODEV",
      ],
      answerIndex: 1,
      explanation: "Deferred probe retries the device after other drivers bind. dev_err_probe() stays quiet for deferral and records the reason.",
    },
    {
      question: "Why register sysfs attributes through the driver's .dev_groups rather than device_create_file() in probe()?",
      choices: [
        "dev_groups files are faster",
        "dev_groups creates them together with the device, before user space is notified; files added later race with udev",
        "device_create_file() no longer exists",
        "It allows binary data",
      ],
      answerIndex: 1,
      explanation: "udev may look for attributes as soon as it receives the add event. Groups registered with the device avoid that race.",
    },
    {
      question: "A driver works when loaded by hand with insmod but never loads automatically at boot. What is commonly missing?",
      choices: [
        "module_init()",
        "MODULE_DEVICE_TABLE(of, ...) for its match table, which provides the modalias udev uses to load it",
        "A Kconfig entry",
        "MODULE_AUTHOR()",
      ],
      answerIndex: 1,
      explanation: "MODULE_DEVICE_TABLE records aliases such as of:N*T*Cacme,adc. The device's uevent carries a matching modalias, and udev runs modprobe.",
    },
    {
      question: "What is the convention for a sysfs attribute file's content?",
      choices: [
        "A binary struct",
        "One value per file, as text, with a trailing newline",
        "JSON with all of the device's settings",
        "Whatever the driver prefers",
      ],
      answerIndex: 1,
      explanation: "sysfs is ABI. One text value per file keeps it scriptable; sysfs_emit() formats it safely.",
    },
  ],
  "devm-managed-resources": [
    {
      question: "In what order are devm_ resources released when a device is unbound?",
      choices: [
        "In the order they were acquired",
        "In reverse order of acquisition, after the driver's remove() has run",
        "In random order",
        "Only when the module is unloaded",
      ],
      answerIndex: 1,
      explanation: "Last acquired, first released. remove() runs first, then the managed resources unwind.",
    },
    {
      question: "Why should probe() request its interrupt after enabling the clock and the hardware it uses?",
      choices: [
        "Interrupts must be requested last by rule",
        "With devm_, acquisition order is reversed at teardown: requesting the IRQ last means it is freed first, before anything its handler uses disappears",
        "It speeds up probe",
        "The clock framework requires it",
      ],
      answerIndex: 1,
      explanation: "If the IRQ were requested first, it would be freed last, and the handler could run against an unclocked or unmapped device during teardown.",
    },
    {
      question: "What does devm_add_action_or_reset() do if registering the action fails?",
      choices: [
        "Nothing",
        "Calls the action immediately, so the resource it was protecting is released",
        "Panics",
        "Retries later",
      ],
      answerIndex: 1,
      explanation: "The 'or reset' part keeps error paths balanced: the caller just returns the error.",
    },
    {
      question: "A character driver allocates per-device state with devm_kzalloc(). A file stays open while the device is unbound, then read() is called. What happens?",
      choices: [
        "read() returns 0",
        "A use-after-free: devm freed the state at unbind, but the open file still uses it",
        "The unbind waits for the file to close",
        "devm keeps the memory until close()",
      ],
      answerIndex: 1,
      explanation: "devm lifetime is the binding, not the users. Objects user space can hold need their own reference counting.",
    },
    {
      question: "When is devm_ the wrong choice?",
      choices: [
        "For register mappings in probe()",
        "For allocations made in open() or ioctl(), which would leak until the device is unbound",
        "For clocks in probe()",
        "For interrupts in probe()",
      ],
      answerIndex: 1,
      explanation: "devm_ resources are released only at unbind. Allocations outside probe need ordinary allocation and explicit freeing.",
    },
  ],
  "kernel-timers-and-workqueues": [
    {
      question: "A timer callback needs to reset a device over I²C. Why can't it do that directly?",
      choices: [
        "Timers cannot access hardware",
        "timer_list callbacks run in softirq context, where sleeping (which I²C transfers do) is forbidden; queue a work item instead",
        "I²C is too slow for timers",
        "Timers run in user space",
      ],
      answerIndex: 1,
      explanation: "Work items run in process context and may sleep, take mutexes and perform bus transfers.",
    },
    {
      question: "Why does a periodic hrtimer callback use hrtimer_forward_now() before returning HRTIMER_RESTART?",
      choices: [
        "To stop the timer",
        "To advance the expiry by whole periods from the previous expiry, so callback delays never accumulate into drift",
        "To change the clock source",
        "To make it run in process context",
      ],
      answerIndex: 1,
      explanation: "Scheduling 'now + period' would drift by however late each callback ran. Forwarding keeps the period exact.",
    },
    {
      question: "A work item is queued again while it is still pending. What happens?",
      choices: [
        "It runs twice",
        "Nothing: queuing a pending item is a no-op, so the work function should process everything waiting",
        "The kernel warns and drops it",
        "The second request replaces the first",
      ],
      answerIndex: 1,
      explanation: "Bursts of events collapse into one run. Design the function to drain all pending work.",
    },
    {
      question: "At module unload, why use cancel_delayed_work_sync() rather than cancel_delayed_work()?",
      choices: [
        "It is faster",
        "The _sync version waits for a callback already running on another CPU (and handles self-requeueing work); the plain version may return while it still runs",
        "The plain version does not exist",
        "It frees the workqueue",
      ],
      answerIndex: 1,
      explanation: "Returning while the callback runs leads to use-after-free once the module's memory is gone.",
    },
    {
      question: "Which call wakes a kernel thread and waits for it to return?",
      choices: ["kthread_run()", "kthread_stop()", "wake_up_process()", "schedule()"],
      answerIndex: 1,
      explanation: "kthread_stop() sets the stop flag, wakes the thread and waits. The thread must check kthread_should_stop(), including in its wait condition.",
    },
  ],
  "i2c-spi-client-drivers": [
    {
      question: "Which I²C API sends 'write register number, repeated START, read two bytes' as one bus transaction?",
      choices: [
        "Two separate i2c_master_send() calls",
        "i2c_transfer() with two i2c_msg entries (a write, then a read with I2C_M_RD)",
        "spi_sync()",
        "i2c_smbus_write_byte()",
      ],
      answerIndex: 1,
      explanation: "i2c_transfer() issues all messages with repeated STARTs and a single STOP. SMBus helpers wrap the same pattern.",
    },
    {
      question: "Why do SPI transfer buffers live in the allocated driver structure rather than on the stack?",
      choices: [
        "The stack is read-only",
        "The controller may use DMA, which needs DMA-safe, cache-aligned memory; stack memory is not",
        "SPI cannot read stack addresses",
        "It is faster to allocate",
      ],
      answerIndex: 1,
      explanation: "spi_sync() buffers must be DMA-safe. spi_write_then_read() copies through its own buffer, so it accepts stack variables for small exchanges.",
    },
    {
      question: "In which context may a driver call spi_sync()?",
      choices: [
        "A hard IRQ handler",
        "Process context only (probe, sysfs, threaded IRQs, work items), because it sleeps until the message completes",
        "Any context",
        "Only from user space",
      ],
      answerIndex: 1,
      explanation: "spi_async() exists for the rare cases that cannot sleep; it calls a completion callback instead.",
    },
    {
      question: "Why does an I²C probe() typically read a chip-ID register before registering anything?",
      choices: [
        "To wake the chip",
        "To confirm the right device is at that address and fail early with a clear error if not",
        "The bus core requires it",
        "To set the clock speed",
      ],
      answerIndex: 1,
      explanation: "A wrong address or part fails probe with -ENODEV and a message, instead of producing nonsense readings later.",
    },
    {
      question: "A temperature sensor read fails. What should the driver report to user space?",
      choices: [
        "The last good value",
        "The error, so callers know the reading failed",
        "Zero degrees",
        "Nothing; retry forever",
      ],
      answerIndex: 1,
      explanation: "A stale or zero value looks like a real measurement. Propagating the error lets applications react.",
    },
  ],
  "gpio-pinctrl-regmap": [
    {
      question: "A reset line is described as <&gpio3 5 GPIO_ACTIVE_LOW>. What does gpiod_set_value_cansleep(reset, 1) do?",
      choices: [
        "Drives the pin high",
        "Asserts reset, which drives the pin low, because gpiod values are logical and the active-low flag inverts them",
        "Nothing until the direction is set",
        "Returns an error because the line is active-low",
      ],
      answerIndex: 1,
      explanation: "Drivers work in asserted/deasserted terms; the device tree flag decides the electrical level. The same driver code then works on boards that wire the line either way.",
    },
    {
      question: "Why should a driver use gpiod_set_value_cansleep() rather than gpiod_set_value() in probe()?",
      choices: [
        "It is faster",
        "The line may sit on a controller that needs a bus transfer to change it (for example an I²C expander), which sleeps; probe runs in process context, so sleeping is allowed",
        "gpiod_set_value() is deprecated",
        "Only the _cansleep version handles active-low lines",
      ],
      answerIndex: 1,
      explanation: "The plain accessor is for atomic context and warns if the controller can sleep. In process context the _cansleep variant works with every kind of controller.",
    },
    {
      question: "A UART driver contains no pinctrl calls, yet its pins are muxed correctly. Why?",
      choices: [
        "The bootloader muxed them and Linux never changes them",
        "The driver core applies the device's \"default\" pinctrl state before calling probe()",
        "The UART hardware muxes its own pins",
        "pinctrl only applies to GPIOs",
      ],
      answerIndex: 1,
      explanation: "Listing pinctrl-names = \"default\" and pinctrl-0 is enough. Drivers only call pinctrl themselves for extra states, such as \"sleep\" in suspend or a GPIO state for bus recovery.",
    },
    {
      question: "A driver reads a chip's status register through regmap, but the value never changes even though the chip's state does. What is the most likely cause?",
      choices: [
        "The I²C bus is too slow",
        "The register is not marked volatile, so regmap serves it from its cache after the first read",
        "regmap only supports writes",
        "max_register is too large",
      ],
      answerIndex: 1,
      explanation: "Registers the hardware changes on its own (status, data, interrupt flags) must return true from volatile_reg so every read goes to the chip.",
    },
    {
      question: "After a suspend in which the chip lost power, which regmap calls restore its configuration?",
      choices: [
        "regmap_exit() then devm_regmap_init_i2c() again",
        "regcache_cache_only(map, true) and regcache_mark_dirty() in suspend, then regcache_cache_only(map, false) and regcache_sync() in resume",
        "regmap_bulk_read() of every register",
        "Nothing: regmap restores registers automatically",
      ],
      answerIndex: 1,
      explanation: "The cache holds what the registers should contain. Marking it dirty and syncing writes the non-default values back once the chip is powered again.",
    },
  ],
  "iio-and-input": [
    {
      question: "A 12-bit ADC driver returns raw = 1024 and a scale of 0.805664062 for a voltage channel. What does user space compute?",
      choices: [
        "1024 volts",
        "About 825 mV: IIO voltages are (raw + offset) × scale in millivolts",
        "0.8 V regardless of the raw value",
        "Nothing: the raw value is already in millivolts",
      ],
      answerIndex: 1,
      explanation: "IIO reports raw values plus a scale (and optional offset) in the channel type's standard unit, so the kernel needs no floating point. 1024 × 0.805664 ≈ 825 mV, a quarter of a 3.3 V reference.",
    },
    {
      question: "Which iio_chan_spec field makes the core create a single in_voltage_scale attribute shared by all voltage channels?",
      choices: [
        "info_mask_separate",
        "info_mask_shared_by_type",
        "scan_type",
        "indexed",
      ],
      answerIndex: 1,
      explanation: "info_mask_separate creates one attribute per channel (in_voltage0_raw, in_voltage1_raw, …); info_mask_shared_by_type creates one per channel type.",
    },
    {
      question: "Why does read_raw() call iio_device_claim_direct() before reading a sample?",
      choices: [
        "To enable the ADC clock",
        "To refuse single sysfs reads (-EBUSY) while buffered capture is running, so the two paths never use the ADC at once",
        "To allocate the scan buffer",
        "It is required for every IIO callback",
      ],
      answerIndex: 1,
      explanation: "Direct mode and buffered mode are exclusive. Claiming direct mode fails while a buffer is enabled and keeps the buffer from starting during a direct read.",
    },
    {
      question: "An input driver reports a key press with input_report_key() but applications see it only after the next press. What is missing?",
      choices: [
        "input_register_device()",
        "input_sync(), which sends SYN_REPORT to close the event packet",
        "A second input_report_key() call",
        "EV_REP",
      ],
      answerIndex: 1,
      explanation: "Events are delivered in packets terminated by SYN_REPORT. Without it the event waits in the packet until a later sync.",
    },
    {
      question: "A board has three push buttons on GPIO lines. What is the best way to support them?",
      choices: [
        "A custom character device that returns button states",
        "A gpio-keys node in the device tree; the in-tree driver handles debounce, wakeup and input events",
        "Polling the GPIOs from user space through sysfs",
        "An IIO driver with one channel per button",
      ],
      answerIndex: 1,
      explanation: "Generic drivers (gpio-keys, rotary-encoder, adc-keys, gpio-matrix-keypad) cover common hardware with only a device tree description, and every UI toolkit already understands the input events they produce.",
    },
  ],
  "linux-dma-api": [
    {
      question: "Which kind of DMA memory suits a descriptor ring that the CPU and the device both read and write continually?",
      choices: [
        "A streaming mapping from dma_map_single()",
        "Coherent memory from dma_alloc_coherent(), visible to both sides without sync calls",
        "vmalloc() memory",
        "A stack buffer",
      ],
      answerIndex: 1,
      explanation: "Coherent memory needs no ownership hand-over. On non-coherent SoCs it is mapped uncached for the CPU, which is fine for small rings but slow for large payloads.",
    },
    {
      question: "A driver maps a receive buffer with DMA_FROM_DEVICE and keeps it mapped. Before the CPU parses new data, what must it call?",
      choices: [
        "dma_sync_single_for_device()",
        "dma_sync_single_for_cpu(), which (on non-coherent systems) invalidates the cache so the CPU reads what the device wrote",
        "dma_wmb()",
        "Nothing: the mapping keeps it coherent",
      ],
      answerIndex: 1,
      explanation: "Ownership moves with sync calls: sync_for_cpu before the CPU reads, sync_for_device before giving the buffer back.",
    },
    {
      question: "Why does a driver call dma_set_mask_and_coherent(dev, DMA_BIT_MASK(32))?",
      choices: [
        "To enable the IOMMU",
        "To tell the kernel the device can only generate 32-bit DMA addresses, so buffers it cannot reach are bounced or remapped",
        "To allocate 32 bytes of DMA memory",
        "To make the device little-endian",
      ],
      answerIndex: 1,
      explanation: "The mask describes the device's address reach. Too wide and the device DMAs to the wrong place; too narrow and the kernel bounces buffers needlessly.",
    },
    {
      question: "A dmaengine client prepares and submits a descriptor, but the transfer never starts. What is the most likely omission?",
      choices: [
        "dmaengine_terminate_sync()",
        "dma_async_issue_pending(), which actually starts queued descriptors",
        "dma_set_mask()",
        "A second dmaengine_submit()",
      ],
      answerIndex: 1,
      explanation: "The sequence is prep → submit (queue) → issue_pending (start). Submitting alone only queues the descriptor.",
    },
    {
      question: "With an IOMMU, dma_map_sgtable() maps a 16-entry scatterlist. How should the driver program the device?",
      choices: [
        "Loop over all 16 original entries using sg_phys()",
        "Loop with for_each_sgtable_dma_sg() using sg_dma_address() and sg_dma_len(), because the mapped list may have fewer segments",
        "Use virt_to_phys() on the first page",
        "Program only the first entry",
      ],
      answerIndex: 1,
      explanation: "The IOMMU can merge scattered pages into one contiguous bus range. The device must see the mapped segments and their bus addresses, not physical ones.",
    },
  ],
  "memory-for-drivers": [
    {
      question: "A driver needs a 2 MB table that only the CPU reads, and its size depends on a module parameter. Which allocator fits best?",
      choices: [
        "kmalloc(), because it is fastest",
        "kvmalloc(), which tries kmalloc() and falls back to vmalloc() when contiguous memory is scarce",
        "dma_alloc_coherent()",
        "alloc_pages() with order 9",
      ],
      answerIndex: 1,
      explanation: "Physical contiguity is the expensive property. A CPU-only buffer does not need it, so kvmalloc() (freed with kvfree()) avoids failures on a fragmented system.",
    },
    {
      question: "Which allocation is correct inside a hard interrupt handler?",
      choices: [
        "kmalloc(size, GFP_KERNEL)",
        "kmalloc(size, GFP_ATOMIC), with the failure case handled",
        "vmalloc(size)",
        "dma_alloc_coherent(dev, size, &dma, GFP_KERNEL)",
      ],
      answerIndex: 1,
      explanation: "GFP_KERNEL may sleep, which is forbidden in atomic context. GFP_ATOMIC never sleeps but fails more often, so preallocating in probe is better still.",
    },
    {
      question: "Why do drivers access registers with readl()/writel() instead of dereferencing the ioremap() pointer?",
      choices: [
        "Dereferencing is slower",
        "The accessors handle byte order and include the barriers that order register accesses against DMA memory; __iomem pointers must not be dereferenced",
        "ioremap() returns a physical address",
        "readl() caches the value",
      ],
      answerIndex: 1,
      explanation: "writel() makes earlier memory writes (such as descriptors) visible before the register write. sparse flags direct dereferences of __iomem pointers.",
    },
    {
      question: "A driver writes a reset bit, then calls udelay(10) before clearing it. Why might it read a register back first?",
      choices: [
        "To check that the bit was set",
        "Writes can be posted (buffered on the interconnect); a read from the same device makes sure the write has arrived before the delay starts",
        "readl() clears the reset",
        "The delay does not work without a read",
      ],
      answerIndex: 1,
      explanation: "Without the read-back, part of the 10 µs can elapse while the write is still in flight, so the device sees a shorter pulse.",
    },
    {
      question: "What makes CMA better than a fixed boot-time reservation for a video codec's buffers?",
      choices: [
        "CMA memory is faster",
        "While the codec does not need it, the CMA region is lent to movable pages such as the page cache; pages are migrated out when a contiguous buffer is requested",
        "CMA works without the DMA API",
        "CMA buffers do not need to be physically contiguous",
      ],
      answerIndex: 1,
      explanation: "A plain reservation is wasted whenever the device is idle. CMA gives the same guarantee of contiguous memory while letting the system use the region in the meantime, at the cost of slower allocation.",
    },
  ],
  "pcie-driver-basics": [
    {
      question: "During enumeration, software writes all ones to a 32-bit memory BAR and reads back 0xFFF00000. How large is the region?",
      choices: [
        "64 KB",
        "1 MB: ~0xFFF00000 + 1 = 0x100000",
        "4 GB",
        "16 bytes",
      ],
      answerIndex: 1,
      explanation: "Address bits the device does not decode read back as zero. After masking the low flag bits, inverting and adding one gives the size.",
    },
    {
      question: "A PCIe driver maps its BAR and programs DMA descriptors correctly, but the device's DMA never completes. Which call is most likely missing?",
      choices: [
        "pci_alloc_irq_vectors()",
        "pci_set_master(), which sets the bus master bit so the device may issue memory requests",
        "pcim_iomap_region()",
        "MODULE_DEVICE_TABLE()",
      ],
      answerIndex: 1,
      explanation: "Without the bus master enable bit in the Command register, the device's DMA reads and writes are blocked.",
    },
    {
      question: "What does MSI-X offer over MSI for a multi-queue device?",
      choices: [
        "It works without a BAR",
        "Up to 2048 independently addressed and maskable vectors, so each queue gets its own vector that can target a different CPU",
        "It is level-triggered",
        "It needs no driver code",
      ],
      answerIndex: 1,
      explanation: "MSI allows up to 32 vectors sharing one address; the MSI-X table holds an address, data and mask bit per vector, which is what per-queue interrupts and CPU affinity need.",
    },
    {
      question: "pci_alloc_irq_vectors(pdev, 1, 8, PCI_IRQ_MSIX | PCI_IRQ_MSI | PCI_IRQ_INTX) returns 2. What should the driver do?",
      choices: [
        "Fail probe: it asked for 8",
        "Work with 2 vectors (for example by sharing them between queues), getting each Linux IRQ number from pci_irq_vector()",
        "Call it again until it returns 8",
        "Use INTx instead",
      ],
      answerIndex: 1,
      explanation: "The return value is the number actually allocated, anywhere between the minimum and maximum. Drivers must adapt to what the platform can give.",
    },
    {
      question: "A PCIe driver reads 0xFFFFFFFF from a status register that never has all bits set. What does that usually mean?",
      choices: [
        "Every interrupt is pending",
        "The device is no longer responding (link down, reset or removed), because reads to a missing device complete with all ones",
        "The BAR is mapped write-only",
        "The value is cached",
      ],
      answerIndex: 1,
      explanation: "Robust drivers treat an all-ones read as a sign the device has gone and avoid acting on it; AER error handlers can then attempt recovery.",
    },
  ],
  "kernel-debugging-tracing": [
    {
      question: "A driver's dev_dbg() messages are needed on a unit in the field running a kernel with CONFIG_DYNAMIC_DEBUG. What is the quickest way to see them?",
      choices: [
        "Rebuild the module with #define DEBUG",
        "echo 'module acme +p' > /sys/kernel/debug/dynamic_debug/control",
        "Raise the console log level with dmesg -n 8 only",
        "Load the module with debug=1",
      ],
      answerIndex: 1,
      explanation: "Dynamic debug registers every pr_debug/dev_dbg call site and enables them by module, file, function or line at run time. dmesg -n alone does not enable messages that are switched off.",
    },
    {
      question: "Why should a driver use dev_err_ratelimited() for an error that can occur on every sensor read?",
      choices: [
        "It prints in colour",
        "A failing device would otherwise flood the log; console output is slow (about 87 µs per character at 115200 baud) and fills storage",
        "dev_err() cannot be used in drivers",
        "It makes the error recoverable",
      ],
      answerIndex: 1,
      explanation: "Errors that can repeat quickly must be rate-limited so a single broken part does not degrade the whole system.",
    },
    {
      question: "Which ftrace feature shows every register write a regmap-based driver makes, without changing the driver?",
      choices: [
        "The function tracer on regmap_write",
        "The regmap tracepoints in events/regmap/ (for example regmap_reg_write)",
        "trace_printk()",
        "Dynamic debug",
      ],
      answerIndex: 1,
      explanation: "Subsystems such as regmap, i2c, spi and gpio have tracepoints that record each access with its value and timestamp. Enabling them needs no rebuild.",
    },
    {
      question: "In function_graph output, a call shows '# 2310.4 us'. What does the '#' mean?",
      choices: [
        "The function failed",
        "The call took longer than 1 ms",
        "The function was inlined",
        "It ran in interrupt context",
      ],
      answerIndex: 1,
      explanation: "Markers flag long calls: + over 10 µs, ! over 100 µs, # over 1 ms, * over 10 ms, @ over 100 ms, $ over 1 s. Follow them down to find where the time goes.",
    },
    {
      question: "A driver function never appears in the function tracer's output even though it runs. What is the most likely reason?",
      choices: [
        "The tracer only traces user space",
        "The compiler inlined it (or it is static inline), so there is no call to trace; it is missing from available_filter_functions",
        "The function is too fast",
        "Tracing is limited to one CPU",
      ],
      answerIndex: 1,
      explanation: "The function tracer hooks real function entries. Inlined functions have none; trace their caller, or add a tracepoint.",
    },
  ],
  "oops-analysis": [
    {
      question: "An oops reports 'BUG: kernel NULL pointer dereference, address: 0000000000000018'. What does the small address suggest?",
      choices: [
        "The kernel ran out of memory",
        "Code accessed a structure member at offset 0x18 through a NULL pointer",
        "A use-after-free with slab poisoning",
        "A stack overflow",
      ],
      answerIndex: 1,
      explanation: "A NULL base plus a member offset gives a small fault address. offsetof() or pahole tells you which member lives at that offset.",
    },
    {
      question: "The oops shows 'RIP: 0010:acme_read+0x4c/0x120 [acme]'. Which command maps it to a source line?",
      choices: [
        "dmesg -n 8",
        "./scripts/faddr2line acme.ko acme_read+0x4c/0x120, run against the exact .ko that was deployed",
        "addr2line -e vmlinux 0x4c",
        "objdump -h acme.ko",
      ],
      answerIndex: 1,
      explanation: "faddr2line takes function+offset/size directly, checks the size against the binary to catch mismatched builds, and prints inline chains.",
    },
    {
      question: "A log contains three oopses, [#1], [#2] and [#3]. Which should you analyse first?",
      choices: [
        "The last one, because it is the most recent",
        "The first one: later oopses are often consequences of the state the first one left behind",
        "The one with the longest call trace",
        "All at once",
      ],
      answerIndex: 1,
      explanation: "After an oops the kernel may hold locks or corrupted data from the killed task, so later reports are often side effects.",
    },
    {
      question: "Which mechanism is the usual choice for keeping the kernel log of a panic on a small embedded device that reboots afterwards?",
      choices: [
        "kdump with a 256 MB crash kernel reservation",
        "pstore with the ramoops backend, which writes the log to RAM that survives a warm reset; it appears in /sys/fs/pstore after reboot",
        "A larger printk buffer",
        "KGDB",
      ],
      answerIndex: 1,
      explanation: "ramoops costs a small reserved region and almost no run time. kdump captures full memory but needs permanent reserved memory and storage for the dump.",
    },
    {
      question: "Why do many products boot with panic_on_oops=1 and a panic= timeout?",
      choices: [
        "To make oopses less likely",
        "After an oops the kernel may hold locks or corrupted state from the killed task; a clean reboot is safer than running on, and it triggers kdump or pstore capture",
        "It is required for KGDB",
        "It disables the watchdog",
      ],
      answerIndex: 1,
      explanation: "An oops only kills the current task. A product is usually better served by recording the crash and restarting in a known state.",
    },
  ],
  "preempt-rt-latency": [
    {
      question: "Under PREEMPT_RT, what happens to a task that cannot immediately take a spinlock_t?",
      choices: [
        "It spins with preemption disabled, as on a standard kernel",
        "It sleeps on an rt_mutex-based lock with priority inheritance; only raw_spinlock_t still spins",
        "The kernel panics",
        "Interrupts are disabled until the lock is free",
      ],
      answerIndex: 1,
      explanation: "Turning spinlock_t into sleeping locks keeps code that holds them preemptible, which removes most long non-preemptible regions. raw_spinlock_t is reserved for the few places that truly cannot sleep.",
    },
    {
      question: "cyclictest reports Avg: 18 and Max: 940 (µs) after a 10-minute idle run. What do you conclude?",
      choices: [
        "The system is fine because the average is low",
        "The worst case, not the average, decides whether deadlines are met; and the test must also run for hours under realistic load before trusting any number",
        "cyclictest is inaccurate",
        "The maximum is a measurement error and can be ignored",
      ],
      answerIndex: 1,
      explanation: "Real-time means bounded latency. Rare long paths appear only over long runs under load, so judge by the maximum and the histogram tail.",
    },
    {
      question: "A 1 kHz control loop at SCHED_FIFO 80 waits for data from an SPI interrupt. How should the interrupt thread's priority be set?",
      choices: [
        "Leave it at the default 50",
        "Above the loop (for example 85), while unrelated interrupt threads such as networking stay below 80",
        "At 99",
        "Below 50",
      ],
      answerIndex: 1,
      explanation: "The interrupt the task depends on must run before it; other interrupt threads should wait so traffic bursts cannot delay the loop. Priority 99 is best left to the kernel's per-CPU threads.",
    },
    {
      question: "Why does a real-time loop sleep with clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &next, NULL) rather than a relative 1 ms sleep?",
      choices: [
        "Relative sleeps are not allowed for SCHED_FIFO",
        "An absolute deadline keeps the period exact; a relative sleep adds each cycle's processing time and lateness, so the loop drifts",
        "It uses less CPU",
        "It disables interrupts while sleeping",
      ],
      answerIndex: 1,
      explanation: "Advancing an absolute time by exactly one period each cycle means late wake-ups do not accumulate.",
    },
    {
      question: "Which kernel command-line parameters dedicate CPU 3 of a 4-core SoC to a real-time task?",
      choices: [
        "maxcpus=3",
        "isolcpus=nohz,domain,managed_irq,3 nohz_full=3 rcu_nocbs=3 irqaffinity=0-2",
        "nosmp",
        "preempt=full",
      ],
      answerIndex: 1,
      explanation: "isolcpus keeps ordinary tasks off the CPU, nohz_full stops the tick, rcu_nocbs moves RCU callbacks away, and irqaffinity steers interrupts to the other CPUs. The task is then pinned there explicitly.",
    },
  ],

  "linux-processes-and-scheduler": [
    {
      question: "To the Linux kernel, what distinguishes a thread created by `pthread_create()` from a process created by `fork()`?",
      choices: [
        "Threads use a different kernel structure than processes",
        "Both are tasks (`task_struct`); threads are created with clone flags such as CLONE_VM, so they share the parent's `mm_struct`, files and signal handlers",
        "Threads are scheduled by the C library, not the kernel",
        "Processes cannot run on more than one CPU",
      ],
      answerIndex: 1,
      explanation:
        "Linux has one schedulable entity, the task. What a new task shares is chosen by `clone()` flags. `fork()` shares nothing and copies memory lazily with copy-on-write.",
    },
    {
      question: "On arm64, which register carries the system call number, and what instruction enters the kernel?",
      choices: [
        "x0, `bl`",
        "x8, `svc #0`, which raises a synchronous exception from EL0 to EL1",
        "x16, `hvc`",
        "sp, `eret`",
      ],
      answerIndex: 1,
      explanation:
        "`do_el0_svc()` passes `regs->regs[8]` to `el0_svc_common()`, which indexes `sys_call_table` (with `array_index_nospec()`). Arguments are in x0–x5 and the return value goes back in x0.",
    },
    {
      question: "Why can `clock_gettime(CLOCK_MONOTONIC)` be much cheaper than an ordinary system call?",
      choices: [
        "It is cached by the C library for one second",
        "It runs in the vDSO: kernel-provided code mapped into user space that reads the clock without trapping into the kernel",
        "It uses a hardware instruction that returns wall-clock time",
        "It is not actually monotonic",
      ],
      answerIndex: 1,
      explanation:
        "A trap costs tens of nanoseconds or more with mitigations. The vDSO reads the timekeeping data page and the architected counter directly.",
    },
    {
      question: "In `cpu_switch_to()` on arm64, which registers are saved and restored?",
      choices: [
        "All 31 general-purpose registers and the FP/SIMD state",
        "Only the callee-saved registers x19–x29, the stack pointer and the link register; the rest are saved at exception entry or by the calling convention",
        "Only the program counter",
        "None: arm64 has banked registers per task",
      ],
      answerIndex: 1,
      explanation:
        "The switch happens inside a C function call, so caller-saved registers are already dead or saved. FP/SIMD and TLS registers are handled in `__switch_to()`.",
    },
    {
      question: "Under EEVDF (Linux 6.6+), which runnable fair task is picked next?",
      choices: [
        "The one with the smallest vruntime, regardless of anything else",
        "Among eligible tasks (lag ≥ 0, having received no more than their share), the one with the earliest virtual deadline",
        "The one with the highest nice value",
        "The one that has waited longest in wall-clock time",
      ],
      answerIndex: 1,
      explanation:
        "`vruntime_eligible()` checks lag and `pick_eevdf()` chooses the earliest virtual deadline. A short requested slice gives earlier deadlines (lower latency) without more total CPU.",
    },
    {
      question: "A SCHED_FIFO 80 control thread overruns by milliseconds when log rotation runs, though cyclictest shows 60 µs maximum latency. Which cause is most likely?",
      choices: [
        "SCHED_FIFO is not real-time",
        "The thread blocks: page faults on untouched memory, file I/O, or a mutex shared with a lower-priority logger",
        "The scheduler's tick is too slow",
        "cyclictest is inaccurate",
      ],
      answerIndex: 1,
      explanation:
        "Scheduling latency is fine. The thread is giving up the CPU itself. Use `mlockall`, pre-fault buffers, a lock-free hand-off to a logger, and PI mutexes, then confirm with sched_switch tracing.",
    },
  ],

  "linux-virtual-memory": [
    {
      question: "A process mmaps 256 MiB of anonymous memory. How much physical memory is allocated by the `mmap()` call itself?",
      choices: [
        "256 MiB, zeroed",
        "Essentially none: a VMA is created and pages are allocated on first access by page faults",
        "One huge page",
        "It depends on the stack size",
      ],
      answerIndex: 1,
      explanation:
        "Demand paging. Touching the region page by page caused 65,536 minor faults in the measurement. `MAP_POPULATE` or `mlock` moves that cost to setup time.",
    },
    {
      question: "Which handler services the first write to a never-touched anonymous page?",
      choices: [
        "`do_wp_page()`",
        "`do_anonymous_page()`, which allocates a zeroed page and installs the PTE",
        "`do_fault()`, which reads from the page cache",
        "`oom_kill_process()`",
      ],
      answerIndex: 1,
      explanation:
        "`handle_pte_fault()` dispatches to `do_anonymous_page()` for anonymous first touch, `do_fault()` for file-backed pages, and `do_wp_page()` for copy-on-write after fork.",
    },
    {
      question: "With `MADV_HUGEPAGE`, touching 256 MiB took 128 faults instead of 65,536. What else improves after the faults?",
      choices: [
        "Nothing else",
        "TLB reach: each entry maps 2 MiB, so fewer TLB misses during later accesses",
        "The memory becomes non-swappable",
        "DMA to the region needs no IOMMU",
      ],
      answerIndex: 1,
      explanation:
        "Transparent huge pages reduce both the fault count and TLB pressure. The trade-offs are zeroing 2 MiB at a time and possible memory bloat.",
    },
    {
      question: "After 10 days, a 4 MiB `dma_alloc_coherent()` fails although `free` shows 180 MiB available. What does `/proc/buddyinfo` most likely show, and what is the robust fix?",
      choices: [
        "No free pages at all; add swap",
        "Few or no free high-order blocks (fragmentation); reserve a CMA region or allocate the buffers once at probe",
        "Plenty of high-order blocks; the driver has a bug in its DMA mask",
        "Only zone DMA32 is full; reboot",
      ],
      answerIndex: 1,
      explanation:
        "Available memory is mostly scattered page cache. Contiguous allocation needs free high-order blocks. CMA guarantees a contiguous pool lent to movable pages until needed.",
    },
    {
      question: "On an embedded system with no swap, which memory can reclaim actually free?",
      choices: [
        "Anonymous heap pages of any process",
        "Clean page-cache pages (dropped), dirty page cache after writeback, and shrinkable slab caches — but not anonymous memory",
        "Kernel stacks",
        "Pages pinned with `pin_user_pages()`",
      ],
      answerIndex: 1,
      explanation:
        "Without swap or zram, anonymous memory has nowhere to go, so leaks end in the OOM killer. Protect critical daemons with `oom_score_adj` and cgroup limits, and monitor PSI.",
    },
    {
      question: "Why is direct reclaim a latency problem?",
      choices: [
        "It runs only at boot",
        "When free memory falls below the min watermark, the allocating task itself performs reclaim, so an unrelated allocation can stall for a long time",
        "It disables interrupts system-wide",
        "It always triggers the OOM killer",
      ],
      answerIndex: 1,
      explanation:
        "kswapd reclaims in the background between the low and high watermarks. Below min, allocators do the work synchronously. Real-time paths should not allocate at all.",
    },
  ],

  "iommu-and-dma-remapping": [
    {
      question: "Which is NOT a benefit an IOMMU provides?",
      choices: [
        "Restricting a device to memory mapped in its domain",
        "Presenting scattered physical pages as one contiguous IOVA range",
        "Letting a 32-bit device reach memory above 4 GiB without bounce buffers",
        "Making DMA faster than with no translation at all",
      ],
      answerIndex: 3,
      explanation:
        "Translation adds IOTLB lookups and invalidation overhead. The benefits are isolation, address remapping and safe device assignment, at a performance cost that drivers manage with long-lived mappings and large pages.",
    },
    {
      question: "How should a driver for a device behind an SMMU set up DMA?",
      choices: [
        "Program the SMMU page tables directly from the driver",
        "Use the normal DMA API (`dma_map_sg`, `dma_alloc_coherent`); the IOMMU layer allocates IOVAs and maps them",
        "Pass physical addresses from `virt_to_phys()` to the device",
        "Disable the SMMU for that device",
      ],
      answerIndex: 1,
      explanation:
        "With a DMA domain, `dma_map_sg()` reaches `iommu_dma_map_sg()`. Drivers stay portable between IOMMU and non-IOMMU systems. Programming physical addresses causes translation faults.",
    },
    {
      question: "The log shows `event: F_TRANSLATION client: 50000000.dma sid: 0x100 ... iova: 0xfff00000`. What does it mean?",
      choices: [
        "The device's StreamID is unknown to the SMMU",
        "The device accessed an IOVA with no valid mapping in its domain — typically an unmapped, already-unmapped or physical address",
        "A permission fault on a read-only page",
        "The SMMU's command queue overflowed",
      ],
      answerIndex: 1,
      explanation:
        "Translation faults mean no PTE exists. Permission faults are reported as F_PERMISSION. Check every address the driver gives the device came from the DMA API, and that buffers aren't used after unmap.",
    },
    {
      question: "What does `iommu.strict=1` trade off?",
      choices: [
        "It enables passthrough for speed",
        "Unmaps invalidate the IOTLB synchronously instead of in batched flush queues: stronger protection against stale device access, lower throughput",
        "It forces 4 KiB IOVA pages only",
        "It disables ATS",
      ],
      answerIndex: 1,
      explanation:
        "The default lazy mode (`IOMMU_DOMAIN_DMA_FQ`) batches invalidations. Strict mode is useful to catch use-after-unmap during debugging and for high-assurance systems.",
    },
    {
      question: "What does PASID enable, combined with PRI or pinning?",
      choices: [
        "Faster PCIe link training",
        "Shared virtual addressing: the device's transactions are tagged with a process address space, so it can use the same virtual pointers as the CPU process",
        "Encryption of DMA traffic",
        "MSI-X interrupt remapping",
      ],
      answerIndex: 1,
      explanation:
        "PASID selects a context descriptor (and page tables) per process. PRI lets the device request page faults. Together they underpin SVA for accelerators and unified memory models.",
    },
    {
      question: "Why can VFIO refuse to assign one device of a PCIe multi-function card to a VM?",
      choices: [
        "VFIO only supports single-function devices",
        "The functions share an IOMMU group: without ACS they could DMA to each other bypassing translation, so the group must be assigned together",
        "The VM has too little memory",
        "The device lacks MSI-X",
      ],
      answerIndex: 1,
      explanation:
        "An IOMMU group is the smallest set of devices the IOMMU can isolate. Splitting a group would break the isolation guarantee.",
    },
  ],

  "linux-power-management": [
    {
      question: "Why is `pm_runtime_resume_and_get()` preferred to `pm_runtime_get_sync()`?",
      choices: [
        "It is asynchronous",
        "On failure it drops the usage count it took, whereas `get_sync` leaves it incremented and leaks a reference unless the caller remembers to put",
        "It does not resume the device",
        "It works in interrupt context",
      ],
      answerIndex: 1,
      explanation:
        "Unbalanced counts keep a device, and maybe a power domain, on forever. `resume_and_get` returns an error with the count unchanged.",
    },
    {
      question: "What does the autosuspend delay prevent?",
      choices: [
        "System suspend while a device is busy",
        "Power-cycling the device between closely spaced accesses; it suspends only after it has been idle for the delay",
        "Interrupts from waking the device",
        "Clock rate changes",
      ],
      answerIndex: 1,
      explanation:
        "Powering a block up and down costs energy and latency. In Linux 6.17, `pm_runtime_put_autosuspend()` marks last-busy itself; older kernels need `pm_runtime_mark_last_busy()` first.",
    },
    {
      question: "In probe, the driver enables the clock and initialises the block. What must it call before enabling runtime PM, and why?",
      choices: [
        "`pm_runtime_forbid()`, to stop suspend",
        "`pm_runtime_set_active()`, so the PM core knows the device is already powered; otherwise its state and the hardware disagree",
        "`pm_runtime_disable()`, to reset the counters",
        "Nothing: the PM core probes the hardware state",
      ],
      answerIndex: 1,
      explanation:
        "The PM core assumes a device starts suspended. Without `set_active`, the first get calls resume on an already-running device, and parents and domains may be accounted wrongly.",
    },
    {
      question: "What does `DEFINE_RUNTIME_DEV_PM_OPS(ops, sus, res, NULL)` do for system sleep?",
      choices: [
        "Nothing; system sleep needs separate callbacks",
        "Uses `pm_runtime_force_suspend()` and `pm_runtime_force_resume()`, so the runtime callbacks also serve system suspend and resume",
        "Disables system sleep for the device",
        "Calls the callbacks twice",
      ],
      answerIndex: 1,
      explanation:
        "The header documents it: the runtime callbacks are reused through the force helpers. That avoids duplicated save/restore code.",
    },
    {
      question: "A driver hangs the bus about 1 s after boot, reading its registers; with `power/control = on` it works. What is the likely bug?",
      choices: [
        "The clock rate is too high",
        "Some access path (IRQ handler, sysfs, debugfs, timer) touches registers without resuming the device, after autosuspend has gated its clock",
        "The device tree is missing a compatible string",
        "System suspend runs at boot",
      ],
      answerIndex: 1,
      explanation:
        "The timing matches the autosuspend delay. Bracket every access with get and put. In IRQ handlers, use `pm_runtime_get_if_active()` to check without sleeping.",
    },
    {
      question: "A latency-sensitive audio driver suffers glitches when CPUs enter deep idle states. Which mechanism lets it constrain idle-state exit latency?",
      choices: [
        "Raising the cpufreq governor's frequency",
        "PM QoS, for example `cpu_latency_qos_add_request()`, which stops cpuidle choosing states whose exit latency exceeds the request",
        "Disabling runtime PM for the audio device",
        "Using a threaded IRQ",
      ],
      answerIndex: 1,
      explanation:
        "cpuidle selects states by residency and exit latency. PM QoS supplies the latency bound, and user space can do the same through `/dev/cpu_dma_latency`.",
    },
  ],
  "rcu-in-depth": [
    {
      question: "A lookup does `rcu_read_lock(); c = find(id); rcu_read_unlock(); return c;` and the caller then uses `c`. Removal uses list_del_rcu() followed by kfree_rcu(). What is wrong, and what is the usual fix?",
      choices: [
        "Nothing: kfree_rcu() waits for all users of the object",
        "The pointer escapes the read-side section; take a reference with refcount_inc_not_zero() inside it and free on the last put",
        "kfree_rcu() must be replaced with kfree()",
        "rcu_read_unlock() must be moved before find()",
      ],
      answerIndex: 1,
      explanation:
        "A grace period only waits for readers inside rcu_read_lock() sections. Once the caller has unlocked, the object can be freed while still in use. A reference count taken inside the section keeps it alive beyond it.",
    },
    {
      question: "A writer publishes a new version and calls synchronize_rcu(). A reader starts on another CPU while that grace period is in progress. Does the grace period have to wait for this reader?",
      choices: [
        "Yes: a grace period waits for every reader that is running at any point during it",
        "No: the reader started after publication, so it can only find the new version, which is not being freed",
        "Only if the reader runs on the same CPU as the writer",
        "Only on non-preemptible kernels",
      ],
      answerIndex: 1,
      explanation:
        "A grace period must outlast only the readers that began before it, because only they could hold the old pointer. Later readers see the new version, so they do not extend the wait.",
    },
    {
      question: "A module frees list entries with kfree_rcu() and call_rcu(). Shortly after rmmod, the kernel oopses at an address with no symbol. What should the exit function have called?",
      choices: [
        "synchronize_rcu()",
        "rcu_barrier(), which waits for already-queued RCU callbacks to finish",
        "rcu_read_unlock()",
        "synchronize_rcu_expedited()",
      ],
      answerIndex: 1,
      explanation:
        "synchronize_rcu() waits for readers, not for callbacks. Callbacks queued before unload may still run afterwards and jump into freed module text. rcu_barrier() waits for them.",
    },
    {
      question: "A reader must wait for a firmware response (it sleeps) while holding a pointer to shared configuration. Which mechanism fits?",
      choices: [
        "Plain RCU with rcu_read_lock(), since readers are cheap",
        "SRCU: srcu_read_lock() on a dedicated srcu_struct, so sleeping readers only delay that domain's updates",
        "rcu_read_lock_bh()",
        "call_rcu() from the reader",
      ],
      answerIndex: 1,
      explanation:
        "Normal RCU readers must not block: preemptible RCU warns about a voluntary context switch and non-preemptible kernels report sleeping in atomic context. SRCU allows sleeping readers in a separate domain.",
    },
    {
      question: "A reader calls rcu_dereference(dev->cfg) to read cfg->rate and, a few lines later, calls rcu_dereference(dev->cfg) again to read cfg->mode. Why is this a bug?",
      choices: [
        "rcu_dereference() may only be called once per kernel",
        "The two loads can return different versions, so rate and mode may come from different configurations",
        "The second call frees the first version",
        "It is not a bug as long as both calls are inside rcu_read_lock()",
      ],
      answerIndex: 1,
      explanation:
        "Each rcu_dereference() is a separate load, and a writer may publish between them. Load the pointer once into a local and read every field through it for a consistent snapshot.",
    },
    {
      question: "A writer holding the update mutex reads the RCU pointer with rcu_dereference() and lockdep prints `WARNING: suspicious RCU usage`. What is the right accessor?",
      choices: [
        "A plain dereference, since the mutex is held",
        "rcu_dereference_protected(p, lockdep_is_held(&update_mutex))",
        "rcu_assign_pointer()",
        "READ_ONCE() wrapped in rcu_read_lock()",
      ],
      answerIndex: 1,
      explanation:
        "On the update side, the lock rather than an RCU reader section is what makes the access safe. rcu_dereference_protected() states that condition, lockdep checks it, and it keeps sparse's __rcu checking happy.",
    },
  ],
  "uefi-acpi-platform-firmware": [
    {
      question: "In which UEFI/PI phase is DRAM normally initialised on an x86 platform?",
      choices: ["SEC", "PEI", "DXE", "BDS"],
      answerIndex: 1,
      explanation:
        "SEC runs with cache as RAM and hands over quickly. PEI modules initialise the CPU, chipset and memory and pass the results to DXE as hand-off blocks (HOBs). DXE already runs from DRAM. On Arm, TF-A's BL2 usually does this job instead.",
    },
    {
      question: "After the OS loader calls ExitBootServices(), which firmware services can Linux still call?",
      choices: [
        "All boot and runtime services",
        "Only runtime services such as GetVariable/SetVariable, GetTime, ResetSystem and UpdateCapsule",
        "Only the protocols installed by DXE drivers",
        "None: firmware is gone completely",
      ],
      answerIndex: 1,
      explanation:
        "ExitBootServices() hands the hardware to the OS and tears down boot services (memory allocation, protocols, image loading). Runtime services stay mapped. Linux uses them through efivarfs, efibootmgr, rtc-efi and capsule updates.",
    },
    {
      question: "An ACPI device has the correct _HID and a driver with a matching acpi_match_table, but no platform device is ever created for it. Which object should you check first in the disassembled DSDT?",
      choices: ["_UID", "_STA, which may report the device as not present", "_PS3", "_OSC"],
      answerIndex: 1,
      explanation:
        "The kernel enumerates only devices whose _STA reports them present (and enabled). Firmware often hides a device through _STA, depending on a setup option or a board strap. A missing _STA means present.",
    },
    {
      question: "On an Arm ACPI system, a driver's interrupt is described as `Interrupt (ResourceConsumer, Level, ActiveHigh, Exclusive) { 37 }`. What does 37 mean?",
      choices: [
        "SPI number 37, so GIC INTID 69",
        "The GIC INTID itself (SPI 5)",
        "A Linux virtual IRQ number",
        "An index into the MADT",
      ],
      answerIndex: 1,
      explanation:
        "ACPI interrupt resources carry the GIC INTID (global system interrupt) directly. The device tree GIC_SPI cell, by contrast, is offset by 32. Mixing the two conventions is a common porting bug.",
    },
    {
      question: "A PCIe device on an Arm ACPI server enumerates, but its MSI-X interrupts never arrive and there are no SMMU faults. Another slot on a different root port works. Which table is the prime suspect?",
      choices: ["MCFG", "IORT", "FADT", "SPCR"],
      answerIndex: 1,
      explanation:
        "The IORT maps PCIe Requester IDs to SMMU StreamIDs and ITS DeviceIDs. A wrong range for one root complex sends that device's MSI writes to the ITS with an unmapped DeviceID, so they are dropped. MCFG only gives ECAM windows, and those clearly work.",
    },
    {
      question: "You want one Linux driver that works on both device tree boards and ACPI platforms. Which approach does that?",
      choices: [
        "Use of_property_read_u32() and of_irq_get() everywhere",
        "Provide both of_match_table and acpi_match_table, and read resources and properties with platform_get_irq() and device_property_*()",
        "Write two separate drivers",
        "Convert the ACPI tables to a device tree at boot",
      ],
      answerIndex: 1,
      explanation:
        "The fwnode/device property API reads DT properties and ACPI _DSD properties with the same call, and the platform core translates both reg/interrupts and _CRS into resources. of_* calls only work with device tree.",
    },
  ],
};
