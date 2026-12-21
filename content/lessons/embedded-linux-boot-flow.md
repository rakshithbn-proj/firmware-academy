## From "Starting kernel" to a running system

The SoC boot flow lesson followed a board from the boot ROM to U-Boot. This lesson picks up at the
moment U-Boot hands over, and follows the system to the first user-space process and beyond. Each
step has typical failures, and knowing the sequence tells you where to look.

```text
U-Boot ─► kernel image + DTB (+ initramfs) + command line
        ─► kernel early setup ─► start_kernel() ─► initcalls: drivers probe
        ─► root filesystem mounted (or initramfs unpacked)
        ─► /init or /sbin/init runs as PID 1 ─► services ─► your application
```

## What U-Boot passes

Three things, plus one optional:

| Item | Typical form | Notes |
|---|---|---|
| Kernel image | `Image` (arm64), `zImage` (32-bit Arm), or inside a FIT | arm64's `Image` does not decompress itself; U-Boot can decompress `Image.gz` first |
| Device tree blob | `board.dtb` | Physical address in `x0` on arm64 |
| Command line | `bootargs`, written into the DTB's `/chosen` node | Visible later in `/proc/cmdline` |
| Initramfs (optional) | `rootfs.cpio.gz`, or built into the kernel | Unpacked into RAM as the first root filesystem |

Two common ways to drive this. A product usually has a fixed script or a signed **FIT image** that
bundles all of them. Development boards and distributions often use U-Boot's **standard boot**,
which reads a small `extlinux.conf` from the boot partition:

```text
# /boot/extlinux/extlinux.conf
default production
label production
    kernel /Image
    fdt /board.dtb
    append console=ttymxc1,115200 root=PARTUUID=8f3e1c2a-02 rootwait ro quiet
```

Using `PARTUUID` instead of `/dev/mmcblk1p2` avoids depending on the order in which storage devices
are numbered, which can change when a second SD or eMMC device is present.

## The command line

Parameters the kernel handles itself:

| Parameter | Meaning |
|---|---|
| `console=ttyS0,115200` | Where kernel messages and the login console go (may be given more than once) |
| `earlycon` | Print from very early boot, before the real console driver probes |
| `root=` | The root filesystem device: `/dev/mmcblk1p2`, `PARTUUID=…`, `/dev/nfs` |
| `rootwait` | Wait for the root device to appear instead of failing at once (needed for MMC and USB) |
| `rootfstype=ext4` | Skip probing every filesystem type |
| `ro` / `rw` | Mount root read-only (let init check it, or keep it read-only for robustness) |
| `init=` / `rdinit=` | Program to run as PID 1 from the root filesystem / from the initramfs |
| `quiet`, `loglevel=` | Fewer console messages (a slow serial console measurably slows boot) |
| `module.param=value` | Parameter for a built-in driver, e.g. `printk.time=1` |

Anything the kernel does not recognise is passed on to init as arguments or environment variables.

## What the kernel does before init

1. **Early assembly** (`head.S`): checks the boot environment, builds initial page tables, turns on the
   MMU and jumps to C.
2. **`start_kernel()`**: parses the device tree to learn the memory layout, sets up the memory
   allocators, the scheduler, interrupt controllers, timers and the console. Messages up to here appear
   only with `earlycon`.
3. **Initcalls**: built-in drivers and subsystems initialise in ordered levels (core, postcore, arch,
   subsys, fs, device, late). Device tree nodes become platform devices and drivers probe them. A
   driver whose clock or regulator provider is not ready yet returns `-EPROBE_DEFER` and is retried
   after others have probed.
4. **Root filesystem**: with an initramfs, the kernel unpacks it into a RAM filesystem and runs its
   `/init`. Without one, it mounts the device named by `root=`, then runs `init=` or the first of
   `/sbin/init`, `/etc/init`, `/bin/init`, `/bin/sh` that exists.

The classic failures here:

- **`VFS: Unable to mount root fs on unknown-block(0,0)`**: the root device does not exist. The storage
  driver or filesystem is a module that is not available yet (build it in, or use an initramfs), the
  device name is wrong, or `rootwait` is missing.
- **`Kernel panic - not syncing: No working init found`**: root mounted, but init is missing, not
  executable, built for the wrong architecture, or its dynamic loader or libraries are missing.
- **`Attempted to kill init!`**: PID 1 exited or crashed. The kernel cannot continue without it.

`initcall_debug` on the command line logs every initcall and how long it took: the starting point for
boot-time work.

## Do you need an initramfs?

An initramfs is a small root filesystem in RAM that runs before the real one. Use one when mounting the
real root needs logic: an encrypted partition, root on LVM, RAID or the network, choosing between A/B
partitions, or running a filesystem check first. If the root filesystem is a plain partition on eMMC
whose driver is built into the kernel, skipping the initramfs saves boot time and complexity.

## Choosing an init system

PID 1 is special. It is started by the kernel, it adopts every orphaned process and must reap them
(otherwise they stay as zombies), it handles shutdown, and if it ever exits, the kernel panics.

| | BusyBox init | systemd | Custom init |
|---|---|---|---|
| Size | Tiny (part of BusyBox) | Large: many binaries and libraries | As small as you make it |
| Configuration | `/etc/inittab` plus shell scripts (`rcS`) | Unit files with explicit dependencies | Your code |
| Startup | Sequential scripts | Parallel, dependency-driven, socket activation | Whatever you write |
| Supervision | `respawn` entries in inittab | `Restart=`, watchdog integration, cgroups, resource limits | Your code |
| Logging | syslogd if you add it | journald | Your code |
| Good fit | Small, simple devices with a fixed job | Devices with many services, networking, updates, complex dependencies | Single-purpose appliances with very fast boot needs |

A custom init must do PID 1's duties itself. A minimal but correct one:

```c
static pid_t start_app(void)
{
    pid_t pid = fork();
    if (pid == 0) {
        execl("/usr/bin/app", "app", (char *)NULL);
        _exit(127);                                /* exec failed */
    }
    return pid;
}

int main(void)
{
    mount("proc", "/proc", "proc", 0, NULL);
    mount("sysfs", "/sys", "sysfs", 0, NULL);
    mount("devtmpfs", "/dev", "devtmpfs", 0, NULL);  /* unless the kernel already mounted it */

    pid_t app = start_app();
    int restarts = 0;

    for (;;) {
        int status;
        pid_t pid = wait(&status);                 /* reaps every child, including orphans */
        if (pid < 0) {
            if (errno == ECHILD) pause();          /* no children left: wait for a signal */
            continue;
        }
        if (pid == app) {
            fprintf(stderr, "init: app exited (status 0x%x)\n", status);
            if (++restarts > 5) {                  /* crash loop: give up and reboot */
                sync();
                reboot(RB_AUTOBOOT);
            }
            sleep(1);
            app = start_app();
        }
    }
}
```

It never returns, it reaps every child, not only the application, and it has a policy for an
application that keeps crashing. A real one would also handle `SIGTERM` for orderly shutdown and kick a
hardware watchdog. Once you need networking, logging, time sync and an update agent, systemd's
features usually cost less than reinventing them.

## Measuring boot time

Measure before optimising:

- `systemd-analyze` and `systemd-analyze blame` (with systemd) show how long user space took and which
  units were slowest.
- `initcall_debug` and `printk.time=1` show where kernel time goes.
- A host-side serial logger with timestamps on every line (`grabserial` is a common tool) covers the
  whole sequence, bootloader included.

Common wins: drop the boot delay and unused probing in U-Boot; `quiet` on a slow serial console;
remove drivers the board does not have; build the storage and root filesystem drivers into the kernel;
defer non-essential services until after the application starts.

## References

- Linux kernel `Documentation/admin-guide/kernel-parameters.rst` and `Documentation/filesystems/ramfs-rootfs-initramfs.rst`.
- Linux kernel `Documentation/arch/arm64/booting.rst` (registers and the device tree pointer at kernel entry).
- U-Boot documentation (docs.u-boot.org), "Booting from a FIT image" and the `bootm`/`booti` commands.
