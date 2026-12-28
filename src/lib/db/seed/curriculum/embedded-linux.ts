import type { SeedTrack } from "./types";

export const embeddedLinux: SeedTrack = {
  slug: "embedded-linux",
  title: "Advanced Embedded Linux and Device Drivers",
  description: "Boot and board support, kernel drivers, concurrency, DMA, PCIe, debugging, real-time Linux and kernel core internals.",
  icon: "terminal",
  modules: [
    {
      slug: "linux-boot-and-bsp",
      title: "Boot, BSP and Build Systems",
      summary: "Getting Linux running on custom hardware.",
      lessons: [
        {
          slug: "embedded-linux-boot-flow",
          title: "Embedded Linux Boot: U-Boot, Kernel, Init",
          summary: "From the bootloader to user space: images, command lines and init systems.",
          objectives: [
            "Describe the U-Boot to kernel hand-off (image, DTB, bootargs)",
            "Explain what the kernel does before starting init",
            "Choose between BusyBox init, systemd and a custom init",
          ],
          estMinutes: 20,
        },
        {
          slug: "device-tree-fundamentals",
          title: "Device Tree Fundamentals",
          summary: "Nodes, compatible strings, reg, interrupts, phandles and overlays.",
          objectives: [
            "Read and write device tree nodes for SoC peripherals",
            "Explain how compatible strings bind drivers",
            "Use overlays to describe add-on boards",
          ],
          estMinutes: 20,
        },
        {
          slug: "yocto-and-buildroot",
          title: "Building Images with Yocto and Buildroot",
          summary: "Layers, recipes, configuration and reproducible images.",
          objectives: [
            "Compare Yocto and Buildroot for a product",
            "Write a simple recipe and add it to an image",
            "Manage BSP layers and kernel configuration fragments",
          ],
          estMinutes: 22,
        },
        {
          slug: "uefi-acpi-platform-firmware",
          title: "UEFI and ACPI: Platform Firmware for Servers and PCs",
          summary: "UEFI boot phases, EDK II, ACPI tables and AML, and how Linux discovers hardware without device tree.",
          objectives: [
            "Describe the UEFI boot phases (SEC, PEI, DXE, BDS) and runtime services",
            "Explain the main ACPI tables and how Linux binds drivers through ACPI",
            "Compare device tree and ACPI for Arm servers",
          ],
          estMinutes: 24,
        },
      ],
    },
    {
      slug: "kernel-modules",
      title: "Kernel Modules",
      summary: "Building, loading and writing kernel code safely.",
      lessons: [
        {
          slug: "kernel-modules-basics",
          title: "Kernel Modules and Kbuild",
          summary: "Module init/exit, parameters, Kbuild files and out-of-tree builds.",
          objectives: [
            "Write, build and load a minimal kernel module",
            "Pass module parameters and read them from sysfs",
            "Explain symbol exports and module licensing",
          ],
          estMinutes: 18,
        },
        {
          slug: "kernel-coding-rules",
          title: "Kernel Coding Rules: Memory, Errors and Logging",
          summary: "kmalloc flags, error pointers, goto-based cleanup and printk levels.",
          objectives: [
            "Choose GFP flags for the calling context",
            "Use ERR_PTR/IS_ERR and goto unwinding correctly",
            "Log with pr_* and dev_* at the right levels",
          ],
          estMinutes: 18,
        },
      ],
    },
    {
      slug: "char-drivers",
      title: "Character Drivers",
      summary: "The classic user-space interface to a device.",
      lessons: [
        {
          slug: "character-device-drivers",
          title: "Character Device Drivers",
          summary: "Device numbers, cdev, file_operations and copy_to_user.",
          objectives: [
            "Register a character device and create its node",
            "Implement open, read, write and release",
            "Move data safely between kernel and user space",
          ],
          estMinutes: 20,
        },
        {
          slug: "ioctl-mmap-poll",
          title: "ioctl, mmap and poll",
          summary: "Control commands, mapping device memory and event notification.",
          objectives: [
            "Define ioctl commands with _IOR/_IOW and validate arguments",
            "Map device or DMA memory into user space",
            "Implement poll/select with wait queues",
          ],
          estMinutes: 22,
        },
      ],
    },
    {
      slug: "linux-driver-model",
      title: "The Driver Model",
      summary: "Buses, devices, drivers and resource management.",
      lessons: [
        {
          slug: "linux-device-model",
          title: "The Linux Device Model: Bus, Device, Driver",
          summary: "kobjects, sysfs, probe/remove and deferred probing.",
          objectives: [
            "Explain how buses match devices to drivers",
            "Describe the probe/remove lifecycle and deferred probe",
            "Expose attributes through sysfs",
          ],
          estMinutes: 20,
        },
        {
          slug: "platform-drivers",
          title: "Platform Drivers and Device Tree Binding",
          summary: "of_match_table, resources, and reading DT properties.",
          objectives: [
            "Write a platform driver that binds from the device tree",
            "Get memory, IRQ and clock resources",
            "Read custom properties with the of_/device_property APIs",
          ],
          estMinutes: 20,
        },
        {
          slug: "devm-managed-resources",
          title: "Managed Resources with devm_",
          summary: "Automatic cleanup on probe failure and unbind.",
          objectives: [
            "Replace manual cleanup with devm_ helpers",
            "Explain resource ordering at unbind",
            "Recognise when devm_ is the wrong tool",
          ],
          estMinutes: 18,
        },
      ],
    },
    {
      slug: "kernel-concurrency",
      title: "Interrupts and Concurrency in the Kernel",
      summary: "Deferring work and locking correctly.",
      lessons: [
        {
          slug: "linux-interrupt-handling",
          title: "Interrupts, Threaded IRQs and Bottom Halves",
          summary: "Top halves, threaded handlers, softirqs, tasklets and workqueues.",
          objectives: [
            "Request an IRQ and write a minimal top half",
            "Choose between threaded IRQs, workqueues and tasklets",
            "Explain which contexts may sleep",
          ],
          estMinutes: 20,
        },
        {
          slug: "kernel-locking",
          title: "Spinlocks, Mutexes and RCU",
          summary: "Choosing a locking primitive for each context.",
          objectives: [
            "Pick spinlock, mutex or RCU based on context and access pattern",
            "Use spin_lock_irqsave correctly with interrupt handlers",
            "Avoid deadlocks with lockdep's help",
          ],
          estMinutes: 20,
        },
        {
          slug: "rcu-in-depth",
          title: "RCU in Depth: Grace Periods, Lists and Pitfalls",
          summary: "How RCU guarantees safety, grace periods and callbacks, RCU-protected lists, SRCU and common misuse.",
          objectives: [
            "Explain grace periods and quiescent states",
            "Use RCU-protected lists and call_rcu correctly",
            "Recognise the common RCU bugs and how lockdep-RCU reports them",
          ],
          estMinutes: 24,
        },
        {
          slug: "kernel-timers-and-workqueues",
          title: "Timers, Workqueues and Kernel Threads",
          summary: "Deferring and scheduling work in the kernel.",
          objectives: [
            "Use timer_list and hrtimers",
            "Queue delayed work on the right workqueue",
            "Start and stop a kernel thread cleanly",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "bus-subsystems",
      title: "Bus and Device Subsystems",
      summary: "Writing drivers on top of standard kernel frameworks.",
      lessons: [
        {
          slug: "i2c-spi-client-drivers",
          title: "I²C and SPI Client Drivers",
          summary: "i2c_driver, spi_driver and the transfer APIs.",
          objectives: [
            "Write an I²C client driver bound from the device tree",
            "Perform SPI transfers with spi_sync and messages",
            "Handle bus errors and retries",
          ],
          estMinutes: 22,
        },
        {
          slug: "gpio-pinctrl-regmap",
          title: "GPIO, Pinctrl and Regmap",
          summary: "Consumer GPIO APIs, pin multiplexing and register maps.",
          objectives: [
            "Use gpiod descriptors from a driver",
            "Describe pinctrl states in the device tree",
            "Use regmap for cached, bus-independent register access",
          ],
          estMinutes: 20,
        },
        {
          slug: "iio-and-input",
          title: "Industrial I/O and Input Subsystems",
          summary: "Exposing sensors and buttons through standard interfaces.",
          objectives: [
            "Expose an ADC or sensor through IIO channels",
            "Report key events with the input subsystem",
            "Choose the right subsystem instead of a custom char device",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "dma-and-memory",
      title: "DMA, Memory and PCIe",
      summary: "Moving data efficiently and safely.",
      lessons: [
        {
          slug: "linux-dma-api",
          title: "The DMA API and Coherent Memory",
          summary: "dma_alloc_coherent, streaming mappings, IOMMUs and dmaengine.",
          objectives: [
            "Choose coherent vs streaming DMA mappings",
            "Sync buffers for device and CPU correctly",
            "Use dmaengine for slave DMA transfers",
          ],
          estMinutes: 20,
        },
        {
          slug: "memory-for-drivers",
          title: "Memory Management for Driver Writers",
          summary: "kmalloc, vmalloc, page allocation, CMA and ioremap.",
          objectives: [
            "Pick the right allocator for size and contiguity needs",
            "Map device registers with ioremap and access them with readl/writel",
            "Explain CMA and when large contiguous buffers need it",
          ],
          estMinutes: 20,
        },
        {
          slug: "pcie-driver-basics",
          title: "PCIe Driver Basics",
          summary: "Enumeration, BARs, MSI/MSI-X and the pci_driver model.",
          objectives: [
            "Describe PCIe enumeration and configuration space",
            "Map BARs and enable MSI-X interrupts",
            "Write the skeleton of a pci_driver",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "linux-debug-and-rt",
      title: "Debugging, Tracing and Real-Time",
      summary: "Finding problems in the kernel and meeting deadlines.",
      lessons: [
        {
          slug: "kernel-debugging-tracing",
          title: "Kernel Debugging: printk, ftrace and Dynamic Debug",
          summary: "Logging, tracing function calls and events, and measuring latency.",
          objectives: [
            "Use dynamic debug to enable driver messages at run time",
            "Trace functions and events with ftrace and trace-cmd",
            "Find a slow path with function_graph",
          ],
          estMinutes: 20,
        },
        {
          slug: "oops-analysis",
          title: "Oops and Panic Analysis",
          summary: "Reading an oops, decoding addresses and using KGDB and kdump.",
          objectives: [
            "Decode an oops call trace to a source line",
            "Use addr2line, faddr2line and decode_stacktrace.sh",
            "Capture crashes with kdump or pstore/ramoops",
          ],
          estMinutes: 20,
        },
        {
          slug: "preempt-rt-latency",
          title: "Real-Time Linux: PREEMPT_RT and Latency",
          summary: "Sources of latency, PREEMPT_RT, CPU isolation and measuring with cyclictest.",
          objectives: [
            "Explain what PREEMPT_RT changes in the kernel",
            "Measure worst-case latency with cyclictest",
            "Isolate CPUs and prioritise threaded IRQs for a real-time task",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "kernel-core-internals",
      title: "Kernel Core Internals",
      summary: "Processes, scheduling, virtual memory, IOMMUs and power management: the machinery under every driver.",
      lessons: [
        {
          slug: "linux-processes-and-scheduler",
          title: "Processes, System Calls and the Scheduler",
          summary: "task_struct, the system call path on arm64, context switches, EEVDF and real-time classes.",
          objectives: [
            "Explain processes vs threads in terms of task_struct and shared mm",
            "Trace a system call from user space into the kernel and back on arm64",
            "Describe what a context switch saves and what it costs",
            "Explain EEVDF, SCHED_FIFO/RR and SCHED_DEADLINE and when each is used",
          ],
          estMinutes: 26,
        },
        {
          slug: "linux-virtual-memory",
          title: "Linux Virtual Memory: Page Faults, Allocators and Reclaim",
          summary: "VMAs, the page-fault path, the page cache, buddy and slab allocators, reclaim and the OOM killer.",
          objectives: [
            "Explain mm_struct, VMAs and demand paging",
            "Trace a page fault: minor, major and invalid",
            "Describe the buddy allocator, slab caches and when each is used",
            "Explain reclaim, the page cache, OOM and what they mean for embedded systems",
          ],
          estMinutes: 26,
        },
        {
          slug: "iommu-and-dma-remapping",
          title: "IOMMUs, SMMUs and DMA Remapping",
          summary: "Why devices need their own page tables: isolation, IOVA, SMMUv3, ATS, PASID and SVA.",
          objectives: [
            "Explain what an IOMMU translates and why (isolation, scatter-gather, 32-bit devices)",
            "Describe how the DMA API uses IOMMU domains and IOVAs",
            "Explain ATS, PRI, PASID and shared virtual addressing",
            "Debug an IOMMU fault and explain VFIO's role in device assignment",
          ],
          estMinutes: 24,
        },
        {
          slug: "linux-power-management",
          title: "Linux Power Management for Driver Writers",
          summary: "System suspend, runtime PM, autosuspend, power domains and the idle and frequency frameworks.",
          objectives: [
            "Implement dev_pm_ops for system sleep and runtime PM",
            "Use pm_runtime_get/put and autosuspend correctly",
            "Explain generic power domains and device links",
            "Describe cpuidle and cpufreq and what they mean for latency",
          ],
          estMinutes: 24,
        },
      ],
    },
  ],
};
