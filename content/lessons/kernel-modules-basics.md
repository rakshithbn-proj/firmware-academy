## What a module is

A **loadable kernel module** is an object file (`.ko`) linked into the running kernel on demand. It runs
in kernel space with full privileges. There is no memory protection between your module and the rest of
the kernel, so a bad pointer can oops or hang the whole system. Most drivers can be built either
into the kernel image (`=y`) or as modules (`=m`).

## The smallest useful module

```c
// hello.c
#include <linux/module.h>
#include <linux/init.h>

static int count = 1;
module_param(count, int, 0644);
MODULE_PARM_DESC(count, "How many times to greet");

static int __init hello_init(void)
{
    for (int i = 0; i < count; i++)
        pr_info("hello: greeting %d\n", i);
    return 0;            /* non-zero aborts the load */
}

static void __exit hello_exit(void)
{
    pr_info("hello: bye\n");
}

module_init(hello_init);
module_exit(hello_exit);
MODULE_LICENSE("GPL");
MODULE_DESCRIPTION("Minimal example module");
```

- `module_init` names the function run at load. If it returns an error, the module is unloaded at once,
  so **undo everything you set up before the failure** (the usual pattern is `goto` error labels).
- `__init`/`__exit` let the kernel discard that code when it can no longer be called.
- `pr_info` writes to the kernel log (`dmesg`). There is no `printf` in the kernel.

## Building with Kbuild

Out-of-tree modules use the kernel's own build system:

```make
# Makefile
obj-m := hello.o

KDIR ?= /lib/modules/$(shell uname -r)/build

all:
	$(MAKE) -C $(KDIR) M=$(PWD) modules
clean:
	$(MAKE) -C $(KDIR) M=$(PWD) clean
```

`KDIR` must point at a configured kernel tree (or headers package) for **the exact kernel you will
load into**. For an embedded target, point it at your board's kernel build directory and set
`ARCH=arm64 CROSS_COMPILE=aarch64-linux-gnu-`. The kernel refuses modules built for a different version
(*vermagic* mismatch).

A module made of several files: `obj-m := mydrv.o` plus `mydrv-y := core.o hw.o`.

## Loading, parameters and sysfs

```sh
sudo insmod hello.ko count=3      # load this file with a parameter
dmesg | tail
cat /sys/module/hello/parameters/count     # 0644 → readable (and writable by root)
sudo rmmod hello
```

`modprobe hello` loads installed modules from `/lib/modules/$(uname -r)/`, resolving dependencies
listed in `modules.dep` (built by `depmod`). Parameters can also come from the kernel command line
(`hello.count=3`) for built-in code, or from files in `/etc/modprobe.d/`.

## Symbols and licensing

Modules can only call kernel functions that are **exported**:

```c
EXPORT_SYMBOL(my_helper);        /* available to any module */
EXPORT_SYMBOL_GPL(my_helper);    /* only to GPL-compatible modules */
```

`MODULE_LICENSE` is not decoration. A non-GPL-compatible license **taints** the kernel and cannot link
against `EXPORT_SYMBOL_GPL` symbols, and many core APIs are GPL-only. Taint flags (see
`/proc/sys/kernel/tainted`) also show up in oops reports so maintainers know when proprietary code was
loaded.

## Habits that keep the kernel alive

- Check every return value. Allocation can fail (`kmalloc` returns `NULL`).
- Never block in atomic context; never touch user pointers directly (use `copy_from_user`).
- Free in exactly the reverse order of setup, in both the error path and the exit path.
- Prefer upstream APIs and the driver model over global state. A module that only works when loaded
  once, with no device, is a toy.

## References

- Linux kernel `Documentation/kbuild/modules.rst` (building external modules).
- Linux kernel `Documentation/process/license-rules.rst` (`MODULE_LICENSE` and symbol export rules).
- J. Corbet, A. Rubini and G. Kroah-Hartman, *Linux Device Drivers*, 3rd edition (O'Reilly, 2005; APIs have since changed, concepts still hold), chapter 2.
