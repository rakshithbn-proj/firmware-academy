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
};
