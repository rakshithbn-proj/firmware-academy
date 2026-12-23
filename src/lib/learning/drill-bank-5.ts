// Drill bank, part 5: Linux drivers and GPU (PW-32).
// Every factual claim here is taught (with sources or verified code) in the lessons each drill links.
import type { Drill } from "./drills";

export const drillsPart5: Drill[] = [
  // ─── Linux drivers ─────────────────────────────────────────────────────────
  {
    slug: "blocking-read-walkthrough",
    title: "What happens in a blocking read()?",
    category: "linux-drivers",
    level: "foundation",
    minutes: 10,
    prompt: `A process on an arm64 board calls \`read(fd, buf, 64)\` on your character device. No data is available yet; it arrives 5 ms later with an interrupt.

1. Walk through everything that happens, from the instruction in user space until \`read()\` returns.
2. An application reads the device **one byte at a time**, 1,000,000 times a second. A bare system call costs about 70 ns on this machine. How much CPU time goes into entering and leaving the kernel, and what do you suggest?`,
    rubric: [
      { id: "entry", label: "svc traps from EL0 to EL1; registers saved in pt_regs; syscall table lookup; the driver's read function", critical: true },
      { id: "sleep", label: "The task sleeps on a wait queue and the scheduler runs something else; no busy waiting", critical: true },
      { id: "wake", label: "The interrupt handler stores the data and calls wake_up(); the task becomes runnable, not running at once" },
      { id: "recheck", label: "The woken task checks the condition again before it uses the data" },
      { id: "copy", label: "copy_to_user() instead of a plain pointer, with its return value checked" },
      { id: "cost", label: "1,000,000 × 70 ns = 70 ms per second, 7 % of a core; read larger blocks" },
    ],
    modelAnswer: `**1. The path**

1. User space puts the system call number in \`x8\`, the arguments in \`x0\` to \`x2\`, and executes \`svc #0\`.
2. The CPU takes an exception from **EL0 to EL1**. The vector code saves the user registers as \`struct pt_regs\` on the task's kernel stack.
3. The kernel looks up the number in \`sys_call_table\` and calls the handler, which ends in the driver's \`.read\` function.
4. No data: the driver calls \`wait_event_interruptible()\`. The task goes to sleep on a wait queue, and \`__schedule()\` picks another task. The **context switch** loads the other process's page tables (with an ASID, so without a full TLB flush) and swaps the callee-saved registers and the stack pointer.
5. 5 ms later the interrupt arrives, in the context of whatever is running. The handler takes the data from the device, stores it and calls \`wake_up_interruptible()\`.
6. Our task is now *runnable*. The switch happens at the next preemption point, for example on return from the interrupt.
7. The task wakes inside \`wait_event\`, which **checks the condition again**: another reader may have taken the data.
8. \`copy_to_user()\` copies it. It can fault and fail if the buffer is bad, and then the driver returns \`-EFAULT\`.
9. The return value goes into \`x0\`. On the way out the kernel checks for signals and a pending reschedule, restores the registers and executes \`eret\`.

If a signal arrives during the sleep, \`wait_event_interruptible()\` returns \`-ERESTARTSYS\`, and the driver passes that on.

**2. The cost.** 1,000,000 × 70 ns = 70 ms of every second: **7 % of a core** before the driver does any work. Security mitigations can multiply that on some cores. Read in blocks: with 64 bytes per call it is 15,625 calls, about 0.1 %. Buffering in the C library (\`fread\`) does the same without a change to the driver.`,
    pitfalls: [
      "Saying that the process 'waits in a loop' for the data",
      "Treating a system call as a context switch: the bare call stays in the same task",
      "Dereferencing the user pointer in the driver",
    ],
    followUps: [
      {
        id: "nonblock",
        question: "The application opened the device with O_NONBLOCK. What changes?",
        keyPoints: [
          "Return -EAGAIN instead of sleeping",
          "Implement .poll, so the application can wait for several file descriptors",
        ],
      },
      {
        id: "handler",
        question: "Why can't the interrupt handler copy the data to the user's buffer directly?",
        keyPoints: [
          "It runs in the context of an arbitrary task, so the current address space may be another process's",
          "copy_to_user() can fault and sleep, which isn't allowed in interrupt context",
        ],
      },
      {
        id: "switch",
        question: "What makes a context switch expensive beyond saving registers?",
        keyPoints: [
          "Cold caches, TLB entries and branch predictors for the new task",
          "Switching between threads of one process keeps the address space",
        ],
      },
    ],
    lessons: ["linux-processes-and-scheduler", "character-device-drivers", "linux-interrupt-handling"],
  },
  {
    slug: "first-touch-latency",
    title: "The first second of every recording drops frames",
    category: "linux-drivers",
    level: "intermediate",
    minutes: 12,
    prompt: `A recorder allocates a 256 MiB ring buffer with \`malloc()\` when a recording starts. A camera delivers a 2 MiB frame every 8 ms, and a thread copies each frame into the ring. The copy takes 1.0 ms. For the first second, copies take **1.7 ms** and other real-time work on that core misses its deadlines. After that, every copy takes 1.0 ms.

\`perf stat\` shows about 65,500 page faults, all in the first second. A minor fault costs about 1.4 µs on this machine.

Explain the numbers, describe what the kernel does on such a fault, and give at least two ways to fix it. What would you change if the buffer were **mmap'ed from your driver** instead?`,
    rubric: [
      { id: "lazy", label: "malloc() of a large block only creates a VMA; pages are allocated on the first write", critical: true },
      { id: "math", label: "2 MiB / 4 KiB = 512 faults × 1.4 µs ≈ 0.7 ms per frame; 256 MiB = 65,536 pages, reached after 128 frames, about 1 s" },
      { id: "path", label: "The fault path: find the VMA, allocate and zero a page, install the PTE, restart the instruction" },
      { id: "fix", label: "Pre-fault before the time-critical phase: MAP_POPULATE, mlockall() or touching every page", critical: true },
      { id: "huge", label: "Huge pages: 128 faults instead of 65,536" },
      { id: "driver", label: "A driver mapping made complete in .mmap (remap_pfn_range or dma_mmap_coherent) has no faults later" },
    ],
    modelAnswer: `**The numbers fit first-touch faults.** \`malloc()\` of a large block calls \`mmap()\`, which only creates a VMA. No memory exists yet. Each 4 KiB page is allocated at its first write:

- per frame: 2 MiB / 4 KiB = 512 faults × 1.4 µs ≈ **0.7 ms**, which is the 1.0 → 1.7 ms;
- in total: 256 MiB / 4 KiB = **65,536** faults;
- the ring is touched once after 256 / 2 = 128 frames × 8 ms ≈ **1 s**. Then every page is mapped and the problem is gone, until the next recording allocates a new ring.

**One fault on arm64.** The MMU finds no valid entry and raises a data abort. \`do_page_fault()\` finds the VMA for the address, now usually under a per-VMA lock. No VMA, or the wrong permission, means \`SIGSEGV\`. Otherwise \`handle_mm_fault()\` reaches \`do_anonymous_page()\`, which takes a page from the buddy allocator, **zeroes** it and installs the PTE. The instruction is restarted. This is a *minor* fault: no storage access.

**Fixes**

1. **Pay before it matters.** Allocate the ring once at start-up with \`mmap(... MAP_POPULATE ...)\`, or write to every page once, and keep it for all recordings.
2. \`mlockall(MCL_CURRENT | MCL_FUTURE)\` for the whole process. It also covers stacks and libraries, and keeps pages from being reclaimed.
3. **Huge pages** (\`madvise(MADV_HUGEPAGE)\`): one fault per 2 MiB, 128 in total, and fewer TLB misses later. Each fault then zeroes 2 MiB, so combine this with pre-faulting.

**With a buffer from the driver.** The driver allocates it at probe with \`dma_alloc_coherent()\` and maps the whole range in its \`.mmap\` handler (\`dma_mmap_coherent()\`, or \`remap_pfn_range()\` for device memory). All entries exist when \`mmap()\` returns, so there are no faults later, and the camera's DMA can write into it directly: the 1.0 ms copy disappears too.`,
    pitfalls: [
      "Blaming a cold cache: it wouldn't show up as 65,500 page faults",
      "Using calloc() and assuming that it touches the memory: large blocks are still mapped lazily",
      "Pre-faulting in the real-time thread itself",
    ],
    followUps: [
      {
        id: "major",
        question: "The same trace shows ten faults that took 5 ms each. What are they?",
        keyPoints: [
          "Major faults: the page had to be read from storage, such as code or a mapped file",
          "mlockall() or reading the file in advance avoids them",
        ],
      },
      {
        id: "fork",
        question: "The process calls fork() while recording, and the copies get slow again. Why?",
        keyPoints: [
          "After fork() pages are shared copy-on-write, so the next write to each page faults and copies it",
          "Start helper processes before the recording, not during it",
        ],
      },
      {
        id: "oom",
        question: "The board has no swap. What happens when the ring no longer fits?",
        keyPoints: [
          "Overcommit lets mmap() succeed; the failure comes later, at a page fault",
          "Anonymous memory can't be reclaimed without swap, so the OOM killer picks a victim",
          "Protect critical daemons with oom_score_adj, and pre-fault to fail early",
        ],
      },
    ],
    lessons: ["linux-virtual-memory", "ioctl-mmap-poll", "preempt-rt-latency"],
  },
  {
    slug: "no-rootfs-after-update",
    title: "The new image panics: unable to mount root",
    category: "linux-drivers",
    level: "intermediate",
    minutes: 12,
    prompt: `A product image is built with Yocto. After the vendor BSP layer was updated, the board no longer boots:

\`\`\`text
[    0.000000] Kernel command line: console=ttymxc1,115200 root=/dev/mmcblk1p2 ro quiet
[    1.870000] VFS: Cannot open root device "mmcblk1p2" or unknown-block(0,0): error -6
[    1.880000] Please append a correct "root=" boot option; here are the available partitions:
[    1.890000] Kernel panic - not syncing: VFS: Unable to mount root fs on unknown-block(0,0)
\`\`\`

There is no initramfs. From the kernel configuration of the two builds:

\`\`\`text
previous image:  CONFIG_MMC_SDHCI_ESDHC_IMX=y
new image:       CONFIG_MMC_SDHCI_ESDHC_IMX=m
\`\`\`

The previous setting came from an edit that somebody had made directly in the vendor's layer. Explain the panic, fix the image, and make sure that this can't happen again.`,
    rubric: [
      { id: "cause", label: "The storage driver is a module, and modules live on the root filesystem that needs the driver", critical: true },
      { id: "evidence", label: "Uses the evidence: the list of available partitions is empty, so no block device exists" },
      { id: "fix", label: "Builds the driver in (=y), or adds an initramfs that contains the module", critical: true },
      { id: "layer", label: "Puts the setting in a config fragment and .bbappend in the product's own layer, never in the vendor's" },
      { id: "robust", label: "Hardens the command line: rootwait and PARTUUID instead of a device number" },
      { id: "ci", label: "Prevents a repeat: pinned layers, a check of the final .config, and a boot test before release" },
    ],
    modelAnswer: `**Why it panics.** The kernel has finished its built-in initcalls and wants to mount \`/dev/mmcblk1p2\`. The list of available partitions is **empty**: no block device exists at all. The eMMC controller driver has become a module, and the module file is on the root filesystem, which can't be read without the driver. The same goes for a filesystem built as a module.

It has nothing to do with the partition or its content. A wrong partition number would still list the others.

**Fix the image.** For a plain partition on eMMC, build the driver in. An initramfs with the module would work as well, but it adds boot time and complexity that this product doesn't need.

**Put the change where it survives.** The edit in the vendor's layer was overwritten by the update. Use an append and a fragment in your own layer:

\`\`\`text
# meta-acme/recipes-kernel/linux/linux-imx_%.bbappend
FILESEXTRAPATHS:prepend := "\${THISDIR}/files:"
SRC_URI:append = " file://storage.cfg"

# meta-acme/recipes-kernel/linux/files/storage.cfg
CONFIG_MMC_SDHCI_ESDHC_IMX=y
\`\`\`

The leading space after \`:append\` matters, because the strings are joined exactly as written.

**Harden the command line.** \`root=PARTUUID=... rootwait\`: \`rootwait\` waits for a slow MMC device instead of failing at once, and \`PARTUUID\` doesn't depend on the order in which SD and eMMC are numbered. While debugging, remove \`quiet\` and add \`earlycon\`.

**Prevent it**

- Pin every layer to a commit, and review BSP updates as changes, including a diff of the final \`.config\`.
- Fail the build if a required option isn't \`=y\` in the final configuration. A fragment can be dropped silently if a dependency is missing.
- Boot every candidate image on real hardware in CI, and keep the A/B fallback so a bad image in the field returns to the old one.`,
    pitfalls: [
      "Trying other partition numbers, although the kernel lists no partition at all",
      "Adding only rootwait: without the driver it waits forever",
      "Repeating the edit in the vendor's layer",
    ],
    followUps: [
      {
        id: "noinit",
        question: "It now mounts the root filesystem and panics with 'No working init found'. What do you check?",
        keyPoints: [
          "Whether /sbin/init exists and is executable",
          "Built for the wrong architecture, or its dynamic loader or libraries are missing",
        ],
      },
      {
        id: "killinit",
        question: "And 'Attempted to kill init!'?",
        keyPoints: [
          "PID 1 exited or crashed, and the kernel can't continue without it",
          "Look at the exit code and at what init did last; PID 1 must never return",
        ],
      },
      {
        id: "boottime",
        question: "Boot takes 9 seconds and must take 4. Where do you start?",
        keyPoints: [
          "Measure first: serial timestamps for the whole chain, initcall_debug, systemd-analyze",
          "Common wins: boot-loader delay, quiet on a slow console, unused drivers, services that can start later",
        ],
      },
    ],
    lessons: ["embedded-linux-boot-flow", "yocto-and-buildroot"],
  },
  {
    slug: "acpi-sensor-missing",
    title: "An ACPI device that Linux doesn't see",
    category: "linux-drivers",
    level: "advanced",
    minutes: 15,
    prompt: `A temperature sensor works on your device-tree board. On an Arm server with UEFI and ACPI, its driver never probes. The hardware manual says: registers at \`0x2A400000\`, interrupt **INTID 120**, level, active high. You extract and disassemble the SSDT:

\`\`\`text
Name (SENP, 0)
Device (TMP0)
{
    Name (_HID, "FACM0001")
    Name (_UID, 0)
    Name (_CRS, ResourceTemplate ()
    {
        Memory32Fixed (ReadWrite, 0x2A400000, 0x00000100)
        Interrupt (ResourceConsumer, Level, ActiveHigh, Exclusive) { 88 }
    })
    Name (_DSD, Package ()
    {
        ToUUID ("daffd814-6eba-4d8c-8a91-bc9bbf4aa301"),
        Package () { Package () { "sample_rate_hz", 100 } }
    })
    Method (_STA, 0)
    {
        If (SENP == 1) { Return (0x0F) }
        Return (Zero)
    }
}
\`\`\`

The driver:

\`\`\`c
u32 rate = 10;
irq = platform_get_irq(pdev, 0);
device_property_read_u32(dev, "sample-rate-hz", &rate);

static const struct acpi_device_id tmpsens_acpi_match[] = { { "FACM0001", 0 }, { } };
\`\`\`

Find every fault, in the order in which each would show itself. How do you test a fix without reflashing the firmware?`,
    rubric: [
      { id: "sta", label: "_STA returns 0 because SENP is 0: the device is reported as absent, so nothing probes", critical: true },
      { id: "irq", label: "Interrupt() takes the INTID directly: it must be 120; 88 is the device tree's SPI number", critical: true },
      { id: "dsd", label: "The property name differs (underscore or hyphen), so the driver silently keeps 10 Hz" },
      { id: "order", label: "Gives the order: not present, then no interrupts, then a wrong rate without any error" },
      { id: "tools", label: "Uses the right tools: acpidump and iasl -d, /sys/bus/acpi/devices, dmesg" },
      { id: "override", label: "Tests with an SSDT from the initramfs or an EFI variable, then gets the firmware fixed" },
    ],
    modelAnswer: `**1. Not present: \`_STA\`.** Linux evaluates \`_STA\` before it creates a device. \`SENP\` is 0, so the method returns 0: not present. No platform device is created and no driver probes. Either the firmware forgot to set \`SENP\` when it detected the sensor, or the variable shouldn't be there. For a soldered sensor, \`_STA\` can simply return \`0x0F\`. The \`_HID\` matches the driver's table, so matching isn't the problem.

**2. Then no interrupts: \`_CRS\`.** ACPI's \`Interrupt()\` on Arm takes the **GIC INTID** directly. INTID 120 is SPI 88, and somebody copied the number from the device tree, where the \`GIC_SPI\` cell is offset by 32. The driver would probe and wait forever on INTID 88.

**3. Then a quiet error: \`_DSD\`.** The table says \`sample_rate_hz\` and the driver reads \`sample-rate-hz\`. The driver ignores the return value, so it runs at its default of 10 Hz instead of 100. Nothing is logged. Property names must be identical in both descriptions; the driver should report a property that is missing.

**Corrected lines**

\`\`\`text
Interrupt (ResourceConsumer, Level, ActiveHigh, Exclusive) { 120 }
Package () { "sample-rate-hz", 100 }
Method (_STA, 0) { Return (0x0F) }
\`\`\`

**How I'd work through it**

\`\`\`sh
acpidump > acpi.dat && acpixtract -a acpi.dat && iasl -d ssdt*.dat
cat /sys/bus/acpi/devices/*/hid         # which IDs did the kernel find?
cat /sys/bus/acpi/devices/FACM0001*/status
dmesg | grep -i acpi                    # AML errors
\`\`\`

**Test without flashing.** Linux can take tables from the initramfs (\`CONFIG_ACPI_TABLE_UPGRADE\`) or load an SSDT from an EFI variable. Compile the corrected table with \`iasl\` and boot with it. That proves the diagnosis; the real fix belongs in the firmware, since other operating systems read the same tables.`,
    pitfalls: [
      "Stopping at the first fault: the device would probe and still not work",
      "Changing the driver to accept the firmware's typing error, for a table you can still fix",
      "Adding of_* calls to a driver that has to work with ACPI too",
    ],
    followUps: [
      {
        id: "iort",
        question: "On the same server, an NVMe drive in one slot is listed by lspci but gets no MSI-X interrupts. In another slot it works. Which table do you read?",
        keyPoints: [
          "IORT: it maps the Requester ID to the SMMU StreamID and the ITS DeviceID",
          "Compare the ID mapping ranges of that root complex with the slot's bus number",
          "A wrong or missing range means that the ITS drops the MSI or maps it wrongly",
        ],
      },
      {
        id: "prp",
        question: "You have a device tree binding, but no ACPI ID for your device. What can you do?",
        keyPoints: [
          "Use _HID PRP0001 with a compatible property in _DSD",
          "The driver matches through its device tree table",
        ],
      },
      {
        id: "phases",
        question: "Where in the UEFI boot are these tables built, and what is left of UEFI once Linux runs?",
        keyPoints: [
          "In the DXE phase; the kernel finds them through the configuration table and the RSDP",
          "After ExitBootServices() only runtime services remain: variables, time, reset, capsule update",
        ],
      },
    ],
    lessons: ["uefi-acpi-platform-firmware", "gic-interrupt-controller"],
  },
  {
    slug: "rcu-lookup-review",
    title: "Review an RCU lookup",
    category: "linux-drivers",
    level: "senior",
    minutes: 15,
    prompt: `A driver looks up channels on its hot path. A colleague replaced a spinlock with RCU "to make it scale". Under a stress test that opens and closes channels, KASAN reports a use-after-free every few hours. Review the code:

\`\`\`c
struct chan {
    int id;
    void __iomem *regs;
    struct list_head node;
};
static LIST_HEAD(chans);
static DEFINE_SPINLOCK(chans_lock);          /* taken in chan_open() */

static struct chan *chan_find(int id)
{
    struct chan *c;

    rcu_read_lock();
    list_for_each_entry_rcu(c, &chans, node)
        if (c->id == id) {
            rcu_read_unlock();
            return c;
        }
    rcu_read_unlock();
    return NULL;
}

int chan_send(int id, const void *buf, size_t len)
{
    struct chan *c = chan_find(id);

    if (!c)
        return -ENOENT;
    return chan_dma_and_wait(c, buf, len);   /* sleeps until the DMA is done */
}

void chan_close(struct chan *c)
{
    list_del(&c->node);
    kfree(c);
}
\`\`\``,
    rubric: [
      { id: "escape", label: "The pointer is used after rcu_read_unlock(), so nothing keeps the object alive", critical: true },
      { id: "grace", label: "chan_close() frees at once: it needs a grace period, with kfree_rcu() or synchronize_rcu()", critical: true },
      { id: "listdel", label: "list_del() poisons the entry's pointers; readers need list_del_rcu()" },
      { id: "writer", label: "chan_close() doesn't take the writer lock, so it can corrupt the list together with chan_open()" },
      { id: "sleep", label: "Sees that sleeping rules out simply extending the read-side section" },
      { id: "ref", label: "Takes a reference with refcount_inc_not_zero() inside the section, and drops it after use" },
      { id: "confirm", label: "Confirms with PROVE_RCU and KASAN, and widens the window with a delay" },
    ],
    modelAnswer: `**Four faults**

1. **The pointer escapes.** After \`rcu_read_unlock()\` nothing holds the grace period back. \`chan_send()\` then uses \`c\` for as long as the DMA takes.
2. **No grace period.** \`chan_close()\` frees immediately, so even a reader *inside* the section can have the object freed under it.
3. **\`list_del()\`** overwrites the entry's \`next\` with a poison value. A reader standing on that entry walks off into nowhere. \`list_del_rcu()\` leaves \`next\` intact.
4. **No writer lock in \`chan_close()\`.** RCU protects readers from writers, not writers from each other.

Adding only \`kfree_rcu()\` fixes 2, not 1: a DMA wait can last longer than a grace period. Moving the send *into* the read-side section isn't allowed, because it sleeps. The object needs a **reference count**.

\`\`\`c
struct chan {
    int id;
    void __iomem *regs;
    refcount_t ref;                          /* 1 for the list */
    struct list_head node;
    struct rcu_head rcu;
};

static struct chan *chan_get(int id)
{
    struct chan *c, *found = NULL;

    rcu_read_lock();
    list_for_each_entry_rcu(c, &chans, node)
        if (c->id == id && refcount_inc_not_zero(&c->ref)) {
            found = c;
            break;
        }
    rcu_read_unlock();
    return found;
}

static void chan_put(struct chan *c)
{
    if (refcount_dec_and_test(&c->ref))
        kfree_rcu(c, rcu);
}

void chan_close(struct chan *c)
{
    spin_lock(&chans_lock);
    list_del_rcu(&c->node);
    spin_unlock(&chans_lock);
    chan_put(c);                             /* the list's reference */
}
\`\`\`

\`chan_send()\` calls \`chan_get()\` and, after the DMA, \`chan_put()\`. \`refcount_inc_not_zero()\` refuses an object whose last reference is gone. Looking at it inside the section is still safe, because its memory is freed only after a grace period.

One thing the count doesn't solve: a sender may still be using the *hardware* after \`chan_close()\` returns. If the caller switches the channel off next, close must also stop new work and wait for the senders.

**Confirm:** build with \`CONFIG_PROVE_RCU\` and KASAN, put an \`mdelay()\` after \`rcu_read_unlock()\` to make the old code fail in seconds, then run the fix against the same test.

**And ask whether RCU was needed.** If the lookup isn't measurably hot, the spinlock with a reference count is simpler and correct.`,
    pitfalls: [
      "Replacing kfree() with kfree_rcu() and stopping there",
      "Holding rcu_read_lock() across the DMA wait",
      "Using plain refcount_inc(), which can revive an object that is about to be freed",
    ],
    followUps: [
      {
        id: "gp",
        question: "What exactly is a grace period, and who does it wait for?",
        keyPoints: [
          "Every CPU passes a quiescent state: context switch, user mode or idle",
          "With preemptible RCU also every reader that was preempted inside its section",
          "Only readers that started before it; later ones can't see the old object",
        ],
      },
      {
        id: "srcu",
        question: "When would you use SRCU here instead?",
        keyPoints: [
          "When the reader must sleep inside the section and a reference count doesn't fit",
          "Its own domain, so slow readers delay only its updates; readers cost a bit more",
        ],
      },
      {
        id: "rmmod",
        question: "If the driver used call_rcu() with its own callback, what must its exit function do?",
        keyPoints: [
          "Call rcu_barrier() to wait for all queued callbacks, or the callback's code may be gone when it runs",
          "synchronize_rcu() isn't enough: it waits for readers, not for callbacks",
        ],
      },
    ],
    lessons: ["rcu-in-depth", "kernel-locking"],
  },
  // ─── GPU ───────────────────────────────────────────────────────────────────
  {
    slug: "gpu-roofline-two-kernels",
    title: "What limits these two kernels? (roofline)",
    category: "gpu",
    level: "foundation",
    minutes: 10,
    prompt: `An embedded GPU has a peak of **1.0 TFLOP/s** (FP32) and **50 GB/s** of memory bandwidth. A 4K image has 3840 × 2160 = 8,294,400 pixels. Two kernels run on every frame:

| Kernel | Work per pixel | Memory traffic per pixel | Measured time |
|---|---|---|---|
| Tone map | 30 FLOP | reads 8 bytes, writes 4 bytes | 2.3 ms |
| Denoise | 400 FLOP | 16 bytes in total | 9.0 ms |

For each: what is its arithmetic intensity, what is the lowest possible time, and what limits it now? Which one do you optimise first, and how?`,
    rubric: [
      { id: "ridge", label: "Ridge point: 1000 / 50 = 20 FLOP per byte" },
      { id: "tone", label: "Tone map: 2.5 FLOP/byte, memory-bound, at best about 2.0 ms, so already near its limit", critical: true },
      { id: "denoise", label: "Denoise: 25 FLOP/byte, compute-bound on paper, at best about 3.3 ms, but takes 9.0 ms", critical: true },
      { id: "latency", label: "Denoise reaches 37 % of its bound: neither roof limits it, so look at latency, occupancy or access pattern" },
      { id: "first", label: "Optimises denoise first: up to 5.7 ms to gain against 0.3 ms" },
      { id: "fuse", label: "For the tone map, only less traffic helps: fuse it with a neighbouring stage or use smaller formats" },
    ],
    modelAnswer: `**Ridge point:** 1000 GFLOP/s ÷ 50 GB/s = **20 FLOP per byte**. Below that memory is the limit, above it compute.

| | Tone map | Denoise |
|---|---|---|
| Intensity | 30 / 12 = **2.5** | 400 / 16 = **25** |
| Compute time at peak | 0.25 ms | **3.3 ms** |
| Memory time at peak | **2.0 ms** | 2.7 ms |
| Lower bound (the larger one) | 2.0 ms | 3.3 ms |
| Measured | 2.3 ms | 9.0 ms |
| Share of the bound | 87 % | 37 % |

**Tone map** is memory-bound and close to its limit. Faster arithmetic does nothing: the compute units would be busy for 0.25 ms. Only less traffic helps, for example fusing it with the stage before or after, so the image isn't written and read again, or a smaller pixel format.

**Denoise** is slightly compute-bound on paper, but reaches neither roof. So the GPU is *waiting*. Typical reasons: too few warps in flight to hide memory latency, accesses that don't coalesce (which also means the real traffic is above 16 bytes per pixel), or too many synchronisations. A profiler tells them apart: memory throughput, compute utilisation and stall reasons.

**First: denoise.** It can gain up to 5.7 ms; the tone map at most 0.3 ms. Before either, look at a timeline to check that the GPU is busy at all between the kernels.

I'd also treat the bounds as optimistic. Peak bandwidth is never reached fully, and on an embedded GPU the CPU and the display use the same memory.`,
    pitfalls: [
      "Optimising the arithmetic of a memory-bound kernel",
      "Judging a kernel by its share of peak FLOP/s: the tone map can never use more than 12.5 %",
      "Listing optimisations before calculating the bound",
    ],
    followUps: [
      {
        id: "fp16",
        question: "You switch both kernels to FP16. What changes for each?",
        keyPoints: [
          "Smaller data cuts the traffic, which helps the memory-bound kernel if its buffers shrink too",
          "More FP16 operations per second raises the compute roof, but only helps if compute is the limit",
        ],
      },
      {
        id: "copy",
        question: "On a discrete GPU, the image must first cross PCIe 4.0 x16 at about 25 GB/s. Is the tone map worth offloading alone?",
        keyPoints: [
          "8 bytes × 8.29 million pixels = 66 MB, about 2.7 ms for the upload alone",
          "A cheap, memory-bound kernel isn't worth the trip; keep the data on the GPU and chain kernels",
        ],
      },
      {
        id: "util",
        question: "nvidia-smi shows 95 % GPU utilisation. Does that mean the kernels are efficient?",
        keyPoints: [
          "No: it only says that some kernel was running during the sample period",
          "Compare measured time with the roofline bound instead",
        ],
      },
    ],
    lessons: ["gpu-performance-analysis", "gpu-memory-hierarchy", "gpu-simt-and-occupancy"],
  },
  {
    slug: "gpu-ring-review",
    title: "Review a GPU command submission path",
    category: "gpu",
    level: "intermediate",
    minutes: 12,
    prompt: `Review this submission code for a GPU's ring buffer. The ring has 1024 dwords. The GPU writes its read pointer and the sequence number of each finished job to system memory. Symptoms: rare hangs right after submission, one hang when the ring was very busy, and on a test machine that ran for weeks, \`job_done()\` stopped working.

\`\`\`c
#define RING_DWORDS 1024u

static uint32_t ring_space(struct ring *r)
{
    return (*r->rptr - r->wptr) % RING_DWORDS ?: RING_DWORDS;
}

int ring_submit(struct ring *r, const uint32_t *pkt, uint32_t n)
{
    if (ring_space(r) < n)
        return -EBUSY;
    memcpy(&r->buf[r->wptr], pkt, n * 4);
    r->wptr = (r->wptr + n) % RING_DWORDS;
    *r->doorbell = r->wptr;
    return 0;
}

bool job_done(struct ring *r, uint32_t seq)
{
    return *r->fence >= seq;
}
\`\`\``,
    rubric: [
      { id: "barrier", label: "No barrier before the doorbell: the GPU can fetch stale commands", critical: true },
      { id: "full", label: "A completely full ring has wptr == rptr and looks empty: keep one slot free", critical: true },
      { id: "wrap", label: "memcpy runs past the end of the buffer when a packet wraps" },
      { id: "seq", label: "The sequence comparison breaks at the 32-bit wrap: use a signed difference" },
      { id: "symptoms", label: "Matches each symptom to its bug" },
      { id: "locking", label: "Notes that concurrent submitters need a lock around the space check, copy and doorbell" },
    ],
    modelAnswer: `**1. No barrier before the doorbell** (rare hangs right after submission). The commands go to normal or write-combining memory, the doorbell to a device register. Without a barrier the doorbell can arrive first, and the GPU fetches old dwords. In Linux: \`mb()\` or \`wmb()\` before the write, or \`writel()\`, which contains the barrier for normal memory. A plain pointer write is also wrong for MMIO.

**2. Full looks empty** (the hang when busy). \`ring_space()\` returns 1024 when the pointers are equal, so a submission can fill the ring completely. Then \`wptr == rptr\`, which the GPU reads as *empty*: it stops, and those jobs never run. One slot must stay free.

**3. Wrap-around.** With \`wptr\` = 1020 and 10 dwords, \`memcpy\` writes 6 dwords past the end of the buffer and corrupts whatever is there, while the GPU reads old data from the start of the ring.

**4. Sequence wrap** (after weeks). When the counter passes 2³², the GPU writes small numbers again, and \`fence >= seq\` gives wrong answers for jobs around the wrap.

\`\`\`c
#define RING_MASK (RING_DWORDS - 1)

static uint32_t ring_space(struct ring *r)
{
    return (READ_ONCE(*r->rptr) - r->wptr - 1) & RING_MASK;
}

int ring_submit(struct ring *r, const uint32_t *pkt, uint32_t n)
{
    uint32_t i;

    lockdep_assert_held(&r->lock);
    if (ring_space(r) < n)
        return -EBUSY;
    for (i = 0; i < n; i++)
        r->buf[(r->wptr + i) & RING_MASK] = pkt[i];
    r->wptr = (r->wptr + n) & RING_MASK;
    mb();                                   /* commands before the doorbell */
    writel(r->wptr, r->doorbell);
    return 0;
}

bool job_done(struct ring *r, uint32_t seq)
{
    return (int32_t)(READ_ONCE(*r->fence) - seq) >= 0;
}
\`\`\`

If the hardware doesn't allow packets to straddle the end, fill up with no-op packets and start again at 0. The read pointer in memory is always a little old. That is safe: it makes the free space look smaller, never larger.`,
    pitfalls: [
      "Blaming the GPU's firmware for hangs that a missing barrier explains",
      "Making the pointers volatile and expecting that to order memory against MMIO",
      "Fixing the wrap by making the ring larger",
    ],
    followUps: [
      {
        id: "x86",
        question: "It never failed on the x86 machine with the ring in normal memory. Why is it still a bug?",
        keyPoints: [
          "x86 keeps normal stores in order, but write-combining memory is weakly ordered, and so is Arm",
          "The driver has to be right for every platform it supports",
        ],
      },
      {
        id: "irq",
        question: "The completion interrupt arrives once although three jobs have finished. Is one lost?",
        keyPoints: [
          "No: interrupts can coalesce. Signal every job up to the sequence number in memory",
          "A repeated interrupt with the same number must do nothing",
        ],
      },
      {
        id: "usermode",
        question: "Newer GPUs let a process ring the doorbell itself. What do you gain, and what moves elsewhere?",
        keyPoints: [
          "No system call per submission, which helps many small jobs",
          "Scheduling and isolation move into the firmware scheduler; the kernel handles memory, faults and queue creation",
        ],
      },
    ],
    lessons: ["gpu-command-submission", "gpu-sync-and-recovery", "coherence-and-barriers"],
  },
  {
    slug: "gpu-power-clock-dive",
    title: "Hangs after a clock change, and an overshoot",
    category: "gpu",
    level: "advanced",
    minutes: 15,
    prompt: `You own the power firmware of a GPU with these operating points:

| Clock | Voltage |
|---|---|
| 500 MHz | 700 mV |
| 900 MHz | 760 mV |
| 1300 MHz | 850 mV |
| 1700 MHz | 980 mV |

**Problem 1.** Rare hangs and corrupted results, always within a millisecond of a transition from 900 to 1700 MHz. The firmware log of one of them:

\`\`\`text
t=0 us    opp: 900 MHz -> 1700 MHz
t=2 us    pll: 1700 MHz locked
t=3 us    vreg: request 980 mV
t=180 us  vreg: 980 mV settled
\`\`\`

**Problem 2.** A PI loop limits power to keep the chip at 90 °C. After an idle phase of a few seconds, the next heavy load overshoots to 110 °C. Without the idle phase it stays below 94 °C.

Explain both and fix them. Then: a customer asks whether running at 1300 MHz instead of 1700 MHz would "save about a quarter of the power". Answer with numbers.`,
    rubric: [
      { id: "order", label: "The clock was raised before the voltage: about 180 µs at 1700 MHz without enough voltage", critical: true },
      { id: "rule", label: "Up: voltage, wait until settled, then clock. Down: clock first, then voltage" },
      { id: "windup", label: "Integrator wind-up: during idle the error is positive and the cap isn't limiting anything", critical: true },
      { id: "anti", label: "Integrates only while the cap is in force and the output isn't saturated" },
      { id: "math", label: "Uses V²·f: 1300 MHz needs about 57 % of the dynamic power of 1700 MHz, so it saves about 43 %" },
      { id: "layers", label: "Keeps an independent hardware thermal trip, and treats a failed sensor as hot" },
    ],
    modelAnswer: `**Problem 1: wrong order.** The PLL reached 1700 MHz at 2 µs, but the 980 mV that this clock needs were stable only at 180 µs. For almost 180 µs the logic ran too fast for its voltage: timing violations, wrong results, hangs. It is rare because the weakest paths fail only on some chips, at some temperatures and with some workloads.

- **Up:** request the voltage, *wait until the regulator reports settled*, then change the clock.
- **Down:** lower the clock first, then the voltage.

I'd enforce the order in one function that owns both, refuse a clock whose voltage isn't confirmed, and give the wait a timeout that leaves the old clock in place.

**Problem 2: integrator wind-up.** During idle the chip is far below 90 °C, so the error is large and positive, and the integrator grows for seconds. The cap isn't limiting anything at that time. When the load returns, the stored integral grants a power budget far above what the cooling can take, and the temperature overshoots until the integral has drained.

Fix: **conditional integration**. Integrate only while the cap actually limits the load and the output isn't saturated:

\`\`\`c
bool limiting  = demand_w >= budget_w;
bool saturated = budget_w <= P_MIN || budget_w >= P_MAX;

if (limiting && !saturated)
    integ += KI * err;
\`\`\`

Clamping the integrator alone helps less, because here the output isn't saturated during idle, only irrelevant. Test it with an idle phase followed by a load step.

Behind the loop there must be a **hardware trip** that doesn't depend on this firmware. If a sensor fails or gives an implausible value, assume hot and go to a low operating point.

**The customer.** Dynamic power goes with V² · f. Relative to 1700 MHz:

(850 / 980)² × (1300 / 1700) = 0.752 × 0.765 ≈ **0.575**

So 1300 MHz saves about **43 %** of the dynamic power, not a quarter, for 24 % less clock. Energy per operation falls by 25 % (V² alone). Leakage comes on top and doesn't follow this formula; it also falls with voltage and temperature. A memory-bound workload may hardly get slower at all.`,
    pitfalls: [
      "Adding a fixed delay after the voltage request instead of checking that it has settled",
      "Lowering the PI gains until the overshoot is hidden and the loop is too slow",
      "Assuming that power scales with the clock only",
    ],
    followUps: [
      {
        id: "flicker",
        question: "Under a steady load the clock now jumps between 1300 and 1700 MHz five times a second. What do you check?",
        keyPoints: [
          "The delay around the loop, such as a long temperature filter, combined with a high gain",
          "Add hysteresis and limit the rate of changes; shorten the filter or lower the gain",
        ],
      },
      {
        id: "gating",
        question: "When is it worth switching an idle GPU engine off completely?",
        keyPoints: [
          "Power gating removes leakage as well, but costs energy and time to save and restore state",
          "Only if the idle time is longer than the break-even time; use prediction and hysteresis",
        ],
      },
      {
        id: "why",
        question: "Users ask why their clock drops. What does the firmware need to provide?",
        keyPoints: [
          "Telemetry with the active limiter: temperature, power, current or voltage",
          "A log of limit events with time stamps, readable by the driver and tools",
        ],
      },
    ],
    lessons: ["power-thermal-management", "soc-power-clocks-resets"],
  },
  {
    slug: "gpu-scheduler-firmware",
    title: "Stop compute jobs from freezing the screen",
    category: "gpu",
    level: "staff",
    minutes: 25,
    prompt: `You design the scheduling firmware of a GPU in a car's infotainment and driver-assistance computer. One graphics and compute engine is shared by:

- the **compositor** for the instrument display: 60 Hz, 3 ms of GPU time per frame, must never miss a frame;
- a **perception network**: 30 Hz, 9 ms per run, deadline one period;
- **passenger apps**, untrusted: any length. Today a single 40 ms dispatch from an app makes the instrument display stutter.

The engine can be preempted at a dispatch boundary, or at any instruction by saving the state: up to 24 MB per context, over 60 GB/s of memory bandwidth.

Design the scheduler: queues, priorities, preemption, budgets, misbehaving contexts, the interface to the driver, and how you would prove that the display is safe.`,
    rubric: [
      { id: "boundary", label: "Shows that dispatch-boundary preemption can't work: 40 ms is more than two display periods", critical: true },
      { id: "cost", label: "Calculates the save: 24 MB / 60 GB/s = 0.4 ms, and as much to restore, and checks it against the frame's slack" },
      { id: "bands", label: "Priority bands with the compositor on top, perception below it, apps last, round-robin within a band" },
      { id: "budget", label: "Load check: 18 % + 27 % for the critical work, budgets so that neither can starve the rest", critical: true },
      { id: "guilty", label: "Preemption timeout, then kill or reset the smallest unit, and penalise only the guilty context" },
      { id: "interface", label: "A narrow, versioned and validated interface to the driver; the app can't choose its own priority" },
      { id: "evidence", label: "Evidence: worst-case analysis plus fault injection and measured preemption latency; states what isn't proven" },
      { id: "fallback", label: "Says what the display does if the GPU itself is reset, such as a path that doesn't need the GPU" },
    ],
    modelAnswer: `**Why it stutters.** If the engine stops only between dispatches, the compositor waits for the 40 ms dispatch to end. A frame period is 16.7 ms, so two frames are lost, whatever its priority. Priorities without preemption don't help.

**Preemption budget.** Saving 24 MB at 60 GB/s takes 0.4 ms, and restoring as much. The compositor needs 3 ms of 16.7 ms, so a worst-case start delay of about 0.5 ms (stop, save, switch) is easily absorbed. The price: up to 0.8 ms per frame, about 5 % of the engine. Reduce it by trying a dispatch boundary first, if one comes within, say, 0.3 ms, and by saving only what is in use.

**Load.** Compositor 3 / 16.7 = 18 %, perception 9 / 33.3 = 27 %, preemption about 5 %. Around half remains for apps.

**Structure**

| Band | Client | Rule |
|---|---|---|
| 0 | Compositor | Preempts everything; budget 4 ms per 16.7 ms |
| 1 | Perception | Preempts apps; budget 11 ms per 33.3 ms |
| 2 | Apps | Round-robin, 2 ms slices, whatever is left |

Worst case for perception in one 33.3 ms period: 9 ms of its own work, two or three compositor frames (at most 9 ms, or 12 ms at full budget), plus preemption costs of about 0.8 ms each time. That stays below 25 ms, so the deadline holds. Budgets matter: a faulty compositor must not take the engine from perception.

**Misbehaving contexts.** Preemption has its own timeout, for example 1 ms. If a context doesn't stop, the firmware escalates: kill its waves, then reset that queue, then the engine. Before that it saves the evidence. The guilty context gets an error on its fence, and a repeat offender is banned. Innocent work is submitted again.

**The interface.** The kernel driver creates queues and assigns the band; a passenger app can never choose it. Apps may ring a doorbell, but their page tables limit what they can reach. Messages between driver and firmware have a version, a size and a sequence number, and the firmware checks a private copy. The firmware's scheduling memory isn't mapped for anyone else. TLB entries are separated by VMID and flushed before a VMID is reused.

**An honest limit.** Shared memory bandwidth isn't scheduled by this firmware. An app that saturates memory slows the compositor's 3 ms down. Measure that worst case, and use the interconnect's QoS.

**Proof.** The analysis above with measured worst cases. Fault injection: an endless shader, a context that ignores preemption, a page fault in the middle of a save, a full doorbell page, all while a camera or counter checks every displayed frame. Record the preemption latency as a histogram in the field.

**And if the GPU is reset anyway?** An engine reset takes longer than a frame. Safety-relevant warnings must not depend on it: a hardware overlay or a small safety core draws the warning symbols. I'd separate that function from this GPU before trying to certify the scheduler for it.`,
    pitfalls: [
      "Assigning priorities without calculating the time to preempt",
      "Trusting the application to split its long dispatches",
      "Resetting the whole GPU for one bad shader, which blanks the instrument display",
      "Claiming that the scheduler makes the display safe, although memory bandwidth is shared",
    ],
    followUps: [
      {
        id: "slots",
        question: "There are 8 hardware queue slots and 60 app queues. What does the firmware do?",
        keyPoints: [
          "Keeps slots reserved for the compositor and perception",
          "Rotates the app queues through the remaining slots, only those with pending work",
        ],
      },
      {
        id: "wherefw",
        question: "Why do this in firmware rather than in the kernel driver?",
        keyPoints: [
          "Decisions within microseconds, independent of the host's load and interrupt latency",
          "It works with user-mode submission, where the kernel doesn't see each job",
          "Price: harder to debug and to update; needs logs, crash records and version checks",
        ],
      },
      {
        id: "politics",
        question: "The apps team says that 2 ms slices cost them 10 % throughput and wants 10 ms. How do you decide?",
        keyPoints: [
          "Slices only matter between apps; the compositor preempts anyway, so the display isn't at risk",
          "Measure the save cost against fairness between apps, and agree on a number with data",
          "Keep the guarantees of bands 0 and 1 out of the negotiation",
        ],
      },
      {
        id: "seqwrap",
        question: "How does the driver learn that a job has finished, and what has to hold even when a context is killed?",
        keyPoints: [
          "A sequence number written to memory and an interrupt; wrap-safe comparison",
          "Every fence must signal in bounded time, with an error if the job was killed",
        ],
      },
    ],
    lessons: ["gpu-command-submission", "gpu-microcontrollers", "gpu-sync-and-recovery", "gpu-memory-management"],
  },
  {
    slug: "gpu-unmap-race",
    title: "A shader reads another process's memory",
    category: "gpu",
    level: "senior",
    minutes: 15,
    prompt: `A security test finds that, once in a few million attempts, a compute shader can read data that belongs to **another process**. The pages had been freed by the shader's own process shortly before. The unmap path of the kernel driver:

\`\`\`c
void vm_unmap(struct gpu_vm *vm, u64 va, u64 size)
{
    struct page_list *pages = pte_clear_range(vm, va, size);

    free_pages_list(pages);
    gpu_tlb_invalidate(vm->vmid, va, size);     /* writes a register, returns at once */
}
\`\`\`

1. Explain the leak step by step.
2. Write the correct sequence, and say what each step guarantees.
3. The fix makes unmapping of many small buffers four times slower. How do you get the time back without reopening the hole?`,
    rubric: [
      { id: "stale", label: "The GPU's TLB still holds the old translation after the PTE is cleared", critical: true },
      { id: "reuse", label: "The pages are freed first, given to another process, and read through the stale entry" },
      { id: "sequence", label: "Clear PTEs, make them visible, invalidate, wait for the acknowledgement, then free", critical: true },
      { id: "wait", label: "Sees that reordering alone isn't enough: the invalidation must be complete, not only requested" },
      { id: "batch", label: "Speeds it up by batching: collect ranges, one invalidation, one wait" },
      { id: "defer", label: "Or defers the free until a fence shows that the context has stopped using the range" },
    ],
    modelAnswer: `**1. The leak**

1. \`pte_clear_range()\` clears the entries in memory. The GPU's TLBs still hold the old translations, and nothing tells them.
2. \`free_pages_list()\` gives the pages back. The kernel hands one to another process, which writes its data into it.
3. The shader is still running and reads the old address. The **TLB hit** needs no page-table walk, so the access goes to the physical page, which now belongs to somebody else.
4. The invalidation arrives too late. And since the call only *requests* it, even moving it before the free would leave a smaller window.

It is rare because the page has to be reused within that window.

**2. The correct sequence**

\`\`\`c
void vm_unmap(struct gpu_vm *vm, u64 va, u64 size)
{
    struct page_list *pages = pte_clear_range(vm, va, size);

    wmb();                                          /* PTE writes visible first */
    gpu_flush_pte_cache(vm);                        /* if the GPU caches page tables */
    gpu_tlb_invalidate(vm->vmid, va, size);
    if (gpu_tlb_wait_ack(vm->vmid, TLB_TIMEOUT_US)) {
        gpu_schedule_reset(vm->gpu, pages);         /* keep the pages until after the reset */
        return;
    }
    free_pages_list(pages);
}
\`\`\`

- **Clear, then barrier:** a walk that starts now finds no mapping. Without it, the TLB could be refilled from the old entry *after* the invalidation.
- **Invalidate and wait:** no TLB holds the translation any more, and accesses that used it have finished.
- **Free last.** On a timeout, the pages must *not* be freed: leaking them until the reset is safe, reusing them isn't.

A shader that still uses the address gets a GPU page fault. That is its own error, reported and contained in its context.

**3. Getting the time back**

- **Batch:** collect the cleared ranges of many buffers, send one invalidation for the range or the whole VMID, wait once, and free everything.
- **Defer:** put the pages on a list and return. Free them when the acknowledgement or a fence arrives. The caller doesn't wait, and the rule "no free before the acknowledgement" still holds.
- **Skip what isn't needed:** if a fence proves that the context has no work left, and its VMID is flushed before it is reused, individual invalidations can wait for that flush.
- **Larger pages** mean fewer entries to clear and invalidate.

What I wouldn't accept is a shorter timeout, or a "probably long enough" delay instead of the acknowledgement.

**Prove it:** a test with a shader reading in a loop while another process reuses the pages and fills them with a pattern, and with an artificial delay between free and invalidation. The old code must fail within seconds; the new one must fault and never see the pattern.`,
    pitfalls: [
      "Swapping the two lines without waiting for the acknowledgement",
      "Zeroing the pages on free: the other process writes its data after that",
      "Freeing the pages when the invalidation times out",
    ],
    followUps: [
      {
        id: "eviction",
        question: "Does eviction from VRAM to system memory need the same care?",
        keyPoints: [
          "Yes: wait for the buffer's fences, copy, rewrite the entries, invalidate and wait before VRAM is reused",
          "The GPU address stays the same, so command buffers remain valid",
        ],
      },
      {
        id: "vmid",
        question: "A new context gets a VMID that another process used a moment ago. What must happen first?",
        keyPoints: [
          "Flush all TLB entries of that VMID and wait for it",
          "Otherwise the new context can hit the old one's translations",
        ],
      },
      {
        id: "cpu",
        question: "How does the kernel solve the same problem for the CPU's own TLBs?",
        keyPoints: [
          "Clear the entry, invalidate on every CPU that may hold it, wait, then free the page",
          "arm64 broadcasts TLBI and waits with DSB; x86 sends inter-processor interrupts",
          "It batches too, for the same reason",
        ],
      },
    ],
    lessons: ["gpu-memory-management", "gpu-sync-and-recovery", "mmu-and-virtual-memory"],
  },
];
