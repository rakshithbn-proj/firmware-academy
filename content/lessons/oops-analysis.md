## When the kernel catches itself doing something wrong

An **oops** is the kernel's report of a fault it cannot handle in kernel code: a bad pointer
dereference, an undefined instruction, a failed `BUG_ON()`. The kernel prints the CPU state and a call
trace, kills the task that was running, and tries to carry on. Related reports look similar and are read
the same way:

| Report | What happened | Afterwards |
|---|---|---|
| `WARNING: ... at file.c:123` | A `WARN_ON()` condition was true | Execution continues; kernel tainted `W` |
| `kernel BUG at file.c:123` | A `BUG_ON()` condition was true | Treated as an oops |
| `Oops` / `BUG: kernel NULL pointer dereference` | Fault in kernel mode | Task killed; tainted `D`; system may be unstable |
| `Kernel panic - not syncing` | Unrecoverable, or an oops in interrupt context, or `panic_on_oops=1` | System halts, or reboots after `panic=<seconds>` |
| `watchdog: BUG: soft lockup`, `rcu: INFO: rcu_preempt detected stalls` | A CPU stuck in kernel code without scheduling | Stack traces of the stuck CPUs |

After an oops the kernel may hold locks the dead task never released, so products usually set
`panic_on_oops=1` (and a `panic=` timeout) to reboot cleanly instead of limping on.

## Anatomy of an oops

Here is a small module with a bug: it never allocates `stats`.

```c
struct buggy_stats {
	u64 reads;
	u64 bytes;
	u32 last_len;
};

struct buggy {
	struct miscdevice misc;
	struct buggy_stats *stats;	/* never allocated: the bug */
};

static struct buggy buggy_dev;

static ssize_t buggy_read(struct file *file, char __user *buf, size_t len, loff_t *ppos)
{
	struct buggy *b = &buggy_dev;

	b->stats->last_len = len;	/* line 24 */
	b->stats->reads++;
	return 0;
}
```

Running `cat /dev/buggy` on x86-64 produces an oops like the one below (reconstructed for this module:
the register dump is abbreviated, and the offsets inside core kernel functions vary from build to build).
The `buggy_read` offset and size are the real ones from building the module against 6.17 headers.

```text
BUG: kernel NULL pointer dereference, address: 0000000000000010
#PF: supervisor write access in kernel mode
#PF: error_code(0x0002) - not-present page
Oops: Oops: 0002 [#1] SMP NOPTI
CPU: 2 UID: 0 PID: 1873 Comm: cat Tainted: G           OE       6.17.0-42-generic
RIP: 0010:buggy_read+0xd/0x28 [buggy]
RSP: 0018:ffffb3a1c1d4fe00 EFLAGS: 00010246
RAX: 0000000000000000 RBX: ... RCX: ... RDX: 0000000000020000
...
Call Trace:
 <TASK>
 vfs_read+0xb9/0x370
 ksys_read+0x6f/0xf0
 __x64_sys_read+0x19/0x30
 do_syscall_64+0x7e/0x170
 entry_SYSCALL_64_after_hwframe+0x76/0x7e
 </TASK>
Modules linked in: buggy(OE) ...
CR2: 0000000000000010
---[ end trace 0000000000000000 ]---
```

Read it top to bottom:

- **The fault address** `0x10` is tiny, so a NULL pointer plus a member offset. `last_len` sits at
  offset 16 (0x10) in `struct buggy_stats`, after two `u64` fields: the code wrote through a NULL
  `stats` pointer. `pahole` or `offsetof()` confirms member offsets when the structure is less obvious.
- **`#PF` lines**: a write (`error_code` bit 1) to a page that is not present, in kernel mode.
- **`Oops: Oops: 0002 [#1] SMP NOPTI`**: the kind of failure (a page-fault oops), the error code again,
  and `#1`, meaning this is the first oops since boot; the flags after it describe the kernel build. Later
  oopses may be consequences of the first, so **always analyse the first one**.
- **`Tainted:`** flags explain the kernel's state: `O` an out-of-tree module, `E` an unsigned module,
  `P` a proprietary module, `W` an earlier warning, `D` an earlier oops. Upstream developers ask for an
  untainted reproduction for this reason.
- **`RIP: buggy_read+0xd/0x28 [buggy]`**: the faulting instruction is 0xd bytes into `buggy_read`,
  which is 0x28 bytes long, in module `buggy`. This is the line you need to decode.
- **Registers**: `RAX` is 0, the NULL base pointer; `RDX` holds `len` (0x20000, the 128 KiB buffer
  `cat` passed to `read()`).
- **Call trace**, innermost first: a `read()` system call reached the driver through `vfs_read()`.
  Entries prefixed with `?` are stale return addresses found on the stack that the unwinder could not
  confirm; treat them with suspicion.

On arm64 the same information appears with different names: `Unable to handle kernel NULL pointer
dereference at virtual address 0000000000000010`, an `ESR` value describing the abort, then `pc :` (the
faulting function and offset), `lr :` (the return address, usually the caller) and `Call trace:`.

## From offset to source line

The module must be built with debug information (`CONFIG_DEBUG_INFO`, which most distribution and
vendor configurations enable; out-of-tree modules inherit it). Keep the exact `.ko` and `vmlinux` files
that were deployed: decoding against a rebuilt binary gives wrong answers.

**faddr2line** in the kernel's `scripts/` directory takes the `function+offset/size` from the oops
directly. This output is from the module above:

```sh
$ ./scripts/faddr2line buggy.ko buggy_read+0xd/0x28
buggy_read+0xd/0x28:
buggy_read at .../oops/buggy.c:24
```

It checks that the function size matches (`0x28`), so a mismatched binary is reported instead of
silently decoded: given `/0x30` it answers `skipping buggy_read address at 0x1d due to size mismatch
(0x30 != 0x28)`. For inlined code it prints the whole inline chain.

Other ways to get the same answer:

- **`addr2line -e buggy.ko -f -i 0x1d`**: needs the section offset (the function's address plus 0xd)
  rather than `function+offset`. Here `buggy_read` starts at 0x10 in `.text` because of a 16-byte
  padding symbol before it, which is exactly the kind of detail faddr2line handles for you.
- **`objdump -dS buggy.ko`** shows the disassembly interleaved with source, useful to see *which*
  access on a line faulted. Here the instruction at offset 0xd is `mov %edx,0x10(%rax)`: store `len`
  at `stats + 0x10`.
- **gdb** with `list *(func+0xd)` works well on `vmlinux`. On a `.ko` file, every section of the
  unlinked module starts at address 0, and gdb can resolve the offset in the wrong section (tried on
  this module, it pointed into `buggy_exit`). Prefer faddr2line for modules.

**decode_stacktrace.sh** converts an entire oops in one pass, appending file and line to every frame:

```sh
./scripts/decode_stacktrace.sh vmlinux auto /path/to/modules < oops.txt
```

The arguments are the `vmlinux` with debug information, the source base path (`auto` to detect it)
and the directory containing the matching `.ko` files. `scripts/decodecode` disassembles the `Code:`
bytes that x86 and arm64 oopses print around the faulting instruction, useful when you do not have the
binary at all.

## Capturing crashes you were not watching

On a device in the field, nobody is watching the serial console when the oops happens, and a panic
often means a reboot that loses the log. Two mechanisms preserve it.

### pstore and ramoops

**pstore** writes the kernel log to persistent storage at oops or panic time. Its **ramoops** backend
uses a region of RAM that survives a warm reset (contents are retained when the SoC resets without
losing power), described in the device tree:

```dts
reserved-memory {
	#address-cells = <2>;
	#size-cells = <2>;
	ranges;

	ramoops@9ff00000 {
		compatible = "ramoops";
		reg = <0 0x9ff00000 0 0x100000>;	/* 1 MB kept across warm reset */
		record-size = <0x20000>;		/* each oops/panic log */
		console-size = <0x20000>;		/* kernel log up to the reset */
		pmsg-size = <0x20000>;			/* user-space messages via /dev/pmsg0 */
		ecc-size = <16>;			/* correct bit errors in the region */
	};
};
```

After the reboot, the records appear as files:

```sh
$ ls /sys/fs/pstore/
console-ramoops-0  dmesg-ramoops-0  pmsg-ramoops-0
```

An init script or service copies them to flash and deletes them to free the slots. pstore costs almost
nothing at run time, which makes it the standard crash recorder on embedded Linux. A watchdog reset
counts as a warm reset on most SoCs, so even a hard hang that the watchdog recovers leaves the last
console output behind. Other backends store records in EFI variables or a block device partition.

### kdump

**kdump** captures the whole memory image. A second kernel is loaded in advance into reserved memory
(`crashkernel=256M` on the command line, then `kexec -p` or the distribution's kdump service). On a
panic, the crashed kernel jumps straight into it; the capture kernel exposes the old memory as
`/proc/vmcore`, which `makedumpfile` saves in compressed form. The `crash` utility then opens the dump
with the matching `vmlinux` and lets you inspect it as if the system had stopped at the panic: `bt` for
backtraces of every task, `log` for the kernel log, `ps`, `struct` to print data structures, `dis -l`
to disassemble with line numbers.

kdump answers questions pstore cannot (what was in this structure, what were the other CPUs doing), but
it reserves memory permanently and needs space to store the dump. It is common on servers and larger
embedded systems; small devices use pstore.

## Live debugging with KGDB

**KGDB** lets gdb on a host debug the running kernel over a serial line: breakpoints, single-stepping,
inspecting variables. Enable `CONFIG_KGDB` and `CONFIG_KGDB_SERIAL_CONSOLE`, then:

```sh
# target kernel command line: share the console UART with the debugger and wait at boot
kgdboc=ttyS0,115200 kgdbwait

# or break in later on a running system
echo g > /proc/sysrq-trigger
```

```gdb
(gdb) file vmlinux
(gdb) target remote /dev/ttyUSB0
(gdb) lx-symbols                     # load symbols of loaded modules (CONFIG_GDB_SCRIPTS)
(gdb) break buggy_read
(gdb) continue
```

While stopped in KGDB, the whole system is frozen, including watchdogs on some configurations and any
hardware with timing requirements, so it suits logic bugs better than timing bugs. For hangs that block
even the serial console, a JTAG debugger with OpenOCD and gdb can stop the CPUs from outside.

## A routine for every oops

1. Save the **full** log, from the first line of the **first** oops, with the kernel version.
2. Note the fault address and access type: small address means NULL plus offset; a pattern such as
   `0x6b6b6b6b6b6b6b6b` means use-after-free (the slab allocator fills freed objects with `0x6b` when
   poisoning is on, for example with `slub_debug=P`); a non-canonical address means corrupted pointer.
3. Decode the faulting `function+offset/size` with faddr2line against the deployed binary, and the
   call trace with decode_stacktrace.sh.
4. Ask how the pointer could have that value at that line: never initialised, already freed, freed by a
   racing path, or not yet set up because the device was used before probe finished.
5. Reproduce with debugging options on: `CONFIG_KASAN` for out-of-bounds and use-after-free,
   `CONFIG_PROVE_LOCKING` (lockdep) for lock problems, `CONFIG_DEBUG_ATOMIC_SLEEP` for sleeping in
   atomic context.

## References

- Linux kernel `Documentation/admin-guide/bug-hunting.rst` (decoding oopses, `faddr2line`, `decode_stacktrace.sh`).
- Linux kernel `Documentation/admin-guide/kdump/kdump.rst` and `Documentation/admin-guide/ramoops.rst`.
- Linux kernel `Documentation/process/debugging/kgdb.rst`.
