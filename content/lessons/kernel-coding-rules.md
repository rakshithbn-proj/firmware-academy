## Kernel code plays by different rules

Kernel code runs with full privilege, on a small fixed-size stack, often in contexts where it must
not sleep, and with no one to clean up after it if it leaks. A handful of conventions keep drivers
correct under those conditions. Reviewers check every one of them, so learning them early saves many
review rounds.

## Allocating memory: the GFP flags

Every kernel allocation says, through its **GFP flags** ("get free pages"), what the allocator may do
to satisfy it. The most important question is: **may this caller sleep?**

| Flag | May sleep? | Use from |
|---|---|---|
| `GFP_KERNEL` | Yes: may wait for memory to be reclaimed | Process context with no spinlock held: probe, `open`, `ioctl`, workqueues, threaded IRQs |
| `GFP_ATOMIC` | No: fails instead, may dip into emergency reserves | Hard IRQ handlers, softirqs, tasklets, code holding a spinlock |
| `GFP_NOWAIT` | No, and without the emergency reserves | Opportunistic allocations that have a fallback |
| `GFP_NOIO` / `GFP_NOFS` | Yes, but will not start I/O or filesystem work | Block and filesystem paths, to avoid recursing into themselves |

Using `GFP_KERNEL` in atomic context produces `BUG: sleeping function called from invalid context`
(with `CONFIG_DEBUG_ATOMIC_SLEEP`, which belongs in every development kernel). Using `GFP_ATOMIC`
everywhere "to be safe" is wrong in the other direction: such allocations fail far more often under
memory pressure, and they drain reserves that the network stack and others depend on. The best fix
for allocations in interrupt context is usually to **preallocate** in probe.

Helpers that prevent classic bugs:

- `kzalloc()` returns zeroed memory. Uninitialised fields in a struct are a common source of
  information leaks to user space.
- `kcalloc(n, size, flags)` and `kmalloc_array()` check `n × size` for overflow.
- `struct_size(ptr, member, n)` computes the size of a struct with a flexible array member, with
  overflow checking.

## Errors: negative errno values and error pointers

Kernel functions return **0 for success and a negative errno for failure**, such as `-ENOMEM`,
`-EINVAL`, `-EBUSY`, `-ETIMEDOUT` or `-EIO`. Pick the code that describes the failure: user space
sees it as `errno`, and it is often the only clue a user gets.

Functions that return a pointer encode errors inside the pointer, using addresses that are never
valid:

```c
return ERR_PTR(-EINVAL);        /* function returning a pointer reports an error */

ctx = acme_ctx_create(n);
if (IS_ERR(ctx))                /* was it an error? */
        return PTR_ERR(ctx);    /* recover the errno */
```

Know which convention each API uses, because mixing them up is a real bug:

- `kmalloc()` and friends return **NULL** on failure.
- `clk_get()`, `devm_ioremap_resource()`, `devm_platform_ioremap_resource()` and most "get" functions
  return an **ERR_PTR**, never NULL.
- The `_optional` getters (`devm_clk_get_optional()`, `devm_gpiod_get_optional()`) return **NULL when
  the resource simply is not described**, and ERR_PTR for real errors.

Checking `if (!ptr)` on an ERR_PTR function misses every error; checking `IS_ERR(ptr)` on a NULL-returning
function misses every allocation failure.

## Cleanup with goto

A function that acquires several resources must release exactly those it got when a later step fails,
in reverse order. The kernel idiom is a ladder of labels at the end of the function:

```c
static struct acme_ctx *acme_ctx_create(size_t nsamples)
{
	struct acme_ctx *ctx;
	int ret;

	if (nsamples == 0 || nsamples > 4096)
		return ERR_PTR(-EINVAL);

	ctx = kzalloc(sizeof(*ctx), GFP_KERNEL);
	if (!ctx)
		return ERR_PTR(-ENOMEM);

	/* struct_size() computes the size with overflow checking */
	ctx->buf = kzalloc(struct_size(ctx->buf, samples, nsamples), GFP_KERNEL);
	if (!ctx->buf) {
		ret = -ENOMEM;
		goto err_free_ctx;
	}
	ctx->buf->count = nsamples;

	ctx->scratch = kmalloc(PAGE_SIZE, GFP_KERNEL);
	if (!ctx->scratch) {
		ret = -ENOMEM;
		goto err_free_buf;
	}
	return ctx;

err_free_buf:
	kfree(ctx->buf);
err_free_ctx:
	kfree(ctx);
	return ERR_PTR(ret);
}
```

Name labels after what they undo (`err_free_buf`), not after where they came from (`out2`), so each
jump can be checked at a glance. In drivers, the `devm_` managed resources covered in their own lesson
remove most of these ladders from `probe()`.

## Scope-based cleanup

Recent kernels (from 6.5 onwards) add `<linux/cleanup.h>`, which releases resources automatically when a
variable goes out of scope, much like C++ destructors:

```c
static int acme_update(struct acme_dev *dev, const u8 *src, size_t len)
{
	u8 *copy __free(kfree) = kmemdup(src, len, GFP_KERNEL);

	if (!copy)
		return -ENOMEM;

	guard(mutex)(&dev->lock);            /* released automatically on every return */
	if (dev->busy)
		return -EBUSY;                   /* copy freed and lock released here too */
	return acme_write(dev, copy, len);
}
```

It removes whole classes of "forgot to unlock on the error path" bugs. Use it where the subsystem
already does, and never mix `guard()` with `goto` jumps across it in the same function: the compiler's
cleanup and a manual label ladder do not combine safely.

## Logging at the right level

```c
#define pr_fmt(fmt) KBUILD_MODNAME ": " fmt   /* before any #include: prefixes every pr_* message */

pr_err("context creation failed: %pe\n", ctx);    /* %pe prints an ERR_PTR as "-ENOMEM" */
dev_warn(dev, "FIFO overrun, %u samples lost\n", lost);
dev_dbg(dev, "irq status 0x%08x\n", status);
```

- Prefer **`dev_*()`** whenever a `struct device` is available: messages then name the device
  (`acme-adc 30a00000.adc: ...`), which matters on a board with several instances.
- **Levels**: `err` when something failed and the user should know; `warn` for something suspicious that
  was handled; `info` sparingly (a successful probe usually deserves no message at all); `dbg` for
  developer detail.
- `pr_debug()` and `dev_dbg()` compile to nothing unless `DEBUG` is defined, or are switched on at run
  time through **dynamic debug**, so they cost nothing in production.
- Never log at error level in a path user space can trigger repeatedly, or from a hot interrupt
  handler. Use `dev_err_ratelimited()` or `dev_warn_once()`. A flood of messages on a slow serial
  console can stall the system.
- In probe, `return dev_err_probe(dev, ret, "...")` logs real errors and stays quiet for
  `-EPROBE_DEFER`.

## Other rules reviewers will check

- **The stack is small**: typically 16 KB on 64-bit Arm and x86, less on some 32-bit builds. Large arrays
  and structs belong in allocated memory, not local variables.
- **No floating point** in ordinary kernel code: the FPU state belongs to user space. Use fixed-point
  arithmetic.
- **Never trust user space.** Every pointer from user space goes through `copy_from_user()` or
  `copy_to_user()`, and every size and index is checked before use.
- **Run the tools.** `scripts/checkpatch.pl --strict` for style, `make C=1` (sparse) for `__iomem` and
  `__user` misuse, and a debug kernel with lockdep, KASAN and `DEBUG_ATOMIC_SLEEP` for runtime bugs.
- **Follow the coding style**: tabs of eight columns, braces as in `Documentation/process/coding-style.rst`.
  It looks arbitrary until you review other people's code all day.

## References

- Linux kernel `Documentation/process/coding-style.rst` and `Documentation/core-api/memory-allocation.rst` (GFP flags).
- Linux kernel `include/linux/cleanup.h` (scope-based cleanup: `guard()`, `__free()`).
- Linux kernel `Documentation/core-api/printk-basics.rst`.
