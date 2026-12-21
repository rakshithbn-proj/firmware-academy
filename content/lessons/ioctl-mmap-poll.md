## Beyond read and write

`read()` and `write()` move a stream of bytes. Real devices need more:

- **Control operations** that are not data: set a sample rate, reset the device, query capabilities.
  That is `ioctl()`.
- **Zero-copy access** to large buffers, such as video frames, DMA rings or a block of device memory.
  That is `mmap()`.
- **Waiting for events** without burning CPU, often on many file descriptors at once. That is
  `poll()`, `select()` and `epoll`.

This lesson builds one small driver, `/dev/acme`, with all three. It is a misc device that counts
events and shares a 64 KB buffer with user space. The examples compile as an out-of-tree module
against a 6.17 kernel.

## Defining ioctl commands

An ioctl command number is not an arbitrary integer. The `_IO`, `_IOR`, `_IOW` and `_IOWR` macros
encode four fields: a **magic** number identifying the driver, a command **number**, the **direction**
of data transfer, and the **size** of the argument. The kernel and tools such as `strace` can then
decode them, and a mismatch between the size user space was compiled with and the size the driver
expects produces a different command number instead of silent corruption.

The definitions go in a **UAPI header** shared by the driver and applications:

```c
/* include/uapi/linux/acme.h: shared by the driver and user space */
#ifndef _UAPI_LINUX_ACME_H
#define _UAPI_LINUX_ACME_H

#include <linux/ioctl.h>
#include <linux/types.h>

struct acme_info {
	__u32 version;
	__u32 buf_size;         /* bytes that mmap() can map */
	__u64 events;           /* events produced since the driver loaded */
};

/* Magic number: pick one listed as free in Documentation/userspace-api/ioctl/ioctl-number.rst */
#define ACME_IOC_MAGIC		0xF5
#define ACME_IOC_GET_INFO	_IOR(ACME_IOC_MAGIC, 1, struct acme_info)
#define ACME_IOC_SET_RATE	_IOW(ACME_IOC_MAGIC, 2, __u32)
#define ACME_IOC_RESET		_IO(ACME_IOC_MAGIC, 3)

#endif
```

Rules for the argument structures, because they are now a permanent ABI:

- Use the fixed-size `__u32` / `__u64` types, never `int`, `long` or pointers, whose sizes differ between
  32-bit and 64-bit processes.
- Order fields so there is no implicit padding (or make padding explicit), and zero the whole struct
  before copying it to user space, so no kernel stack bytes leak through the gaps.
- Never change an existing command's structure. Add a new command, or design in a `size` or `flags`
  field from the start.

`_IOR` means the *user* reads: data flows from the kernel to user space. The direction is named from
the application's point of view.

## Implementing ioctl

```c
static long acme_ioctl(struct file *f, unsigned int cmd, unsigned long arg)
{
	void __user *uarg = (void __user *)arg;

	switch (cmd) {
	case ACME_IOC_GET_INFO: {
		struct acme_info info = {
			.version  = 1,
			.buf_size = ACME_BUF_SIZE,
			.events   = acme_events(),
		};
		return copy_to_user(uarg, &info, sizeof(info)) ? -EFAULT : 0;
	}
	case ACME_IOC_SET_RATE: {
		u32 rate;

		if (copy_from_user(&rate, uarg, sizeof(rate)))
			return -EFAULT;
		if (rate < 1 || rate > 10000)
			return -EINVAL;                 /* validate before touching hardware */
		WRITE_ONCE(acme_dev.rate_hz, rate);     /* a real driver programs the device here */
		return 0;
	}
	case ACME_IOC_RESET:
		if (!capable(CAP_SYS_ADMIN))
			return -EPERM;
		/* reset the hardware ... */
		return 0;
	default:
		return -ENOTTY;                         /* "not a valid ioctl for this device" */
	}
}
```

- Every argument passes through `copy_from_user()` / `copy_to_user()`. They check that the address
  really belongs to user space and handle page faults; dereferencing `arg` directly is both a security
  hole and a crash.
- Validate every value before it reaches hardware.
- Unknown commands return **`-ENOTTY`**, the traditional "inappropriate ioctl for device", not
  `-EINVAL`.
- Privileged operations check capabilities explicitly. File permissions on `/dev/acme` only decide who
  may open it.
- `.compat_ioctl = compat_ptr_ioctl` in the `file_operations` lets 32-bit programs use the same
  commands on a 64-bit kernel, which works because the structures contain no pointers or `long`s.

Before adding ioctls, check whether a standard interface already fits: sysfs attributes for simple
settings, or a subsystem (IIO, input, V4L2, hwmon) that existing tools already understand.

## Implementing mmap

`mmap()` maps memory directly into the process's address space, so the application reads data with no
system call and no copy. The driver's job is to check the request and set up the page tables for the
right memory:

```c
static int acme_mmap(struct file *f, struct vm_area_struct *vma)
{
	if (vma->vm_flags & VM_WRITE)
		return -EPERM;                          /* the ring is read-only for user space */
	vm_flags_clear(vma, VM_MAYWRITE);           /* and cannot be mprotect()ed writable */
	return remap_vmalloc_range(vma, acme_dev.ring, vma->vm_pgoff);
}
```

The buffer was allocated with `vmalloc_user()`, which returns zeroed, page-aligned memory marked as
safe to map, and `remap_vmalloc_range()` refuses requests larger than the buffer. Which helper to use
depends on what is being mapped:

| Memory | Allocate with | Map with |
|---|---|---|
| A kernel buffer shared with user space | `vmalloc_user()` | `remap_vmalloc_range()` |
| A coherent DMA buffer | `dma_alloc_coherent()` | `dma_mmap_coherent()` (gets the cache attributes right) |
| Device registers or device memory | (physical address from the DT) | `vm_iomap_memory()`, uncached |

Mapping device registers into user space hands control of the hardware to an application, with no
validation by the kernel. That can be appropriate for a UIO or VFIO-style user-space driver, but it
bypasses everything the kernel normally protects, so it needs a deliberate decision.

A shared buffer needs a protocol on top: which part the device is writing, which part user space may
read. Here the event count from `read()` tells the reader how far the producer has got. Real drivers
use head and tail indices in a small header or through an ioctl, with memory barriers on both sides.

## Implementing poll and blocking reads

Both blocking `read()` and `poll()` rest on a **wait queue**: a list of sleeping tasks that the
producer wakes when something changes. The producer, typically an interrupt handler, updates the state
and calls `wake_up_interruptible()`:

```c
void acme_push_event(void)
{
	unsigned long flags;

	spin_lock_irqsave(&acme_dev.lock, flags);
	acme_dev.events++;
	spin_unlock_irqrestore(&acme_dev.lock, flags);
	wake_up_interruptible(&acme_dev.wq);        /* wakes blocked read() and poll() */
}
```

A blocking read sleeps on the queue until its condition becomes true:

```c
static ssize_t acme_read(struct file *f, char __user *buf, size_t len, loff_t *ppos)
{
	struct acme_file *af = f->private_data;
	u64 now, n;

	if (len < sizeof(n))
		return -EINVAL;
	if (f->f_flags & O_NONBLOCK) {
		if (!acme_pending(af))
			return -EAGAIN;
	} else if (wait_event_interruptible(acme_dev.wq, acme_pending(af))) {
		return -ERESTARTSYS;                    /* a signal arrived */
	}

	now = acme_events();
	n = now - af->seen;
	af->seen = now;
	if (copy_to_user(buf, &n, sizeof(n)))
		return -EFAULT;
	return sizeof(n);
}
```

`wait_event_interruptible()` re-checks the condition after every wake-up, so spurious wake-ups are
harmless, and it returns early if a signal arrives, so Ctrl-C works. Returning `-ERESTARTSYS` lets the
kernel restart the system call transparently or report `EINTR`, depending on how the signal is handled.
`O_NONBLOCK` callers get `-EAGAIN` instead of sleeping.

`poll()` never sleeps in the driver:

```c
static __poll_t acme_poll(struct file *f, poll_table *wait)
{
	struct acme_file *af = f->private_data;

	poll_wait(f, &acme_dev.wq, wait);           /* register; does not sleep */
	return acme_pending(af) ? EPOLLIN | EPOLLRDNORM : 0;
}
```

`poll_wait()` only registers the queue with the poll machinery; the core does the sleeping and calls
`acme_poll()` again after each wake-up. The return value reports what is possible **right now**. The
same callback serves `poll()`, `select()` and `epoll`, so an application can wait on this device, a
socket and a timer at once.

The most common poll bug is a mismatch between the condition `poll()` reports and the condition
`read()` waits for. If `poll()` says "readable" but `read()` then blocks, event loops hang. Here both
use the same `acme_pending()` helper.

## The user-space side

```c
int main(void)
{
	int fd = open("/dev/acme", O_RDONLY | O_CLOEXEC);
	if (fd < 0) { perror("open"); return 1; }

	struct acme_info info;
	if (ioctl(fd, ACME_IOC_GET_INFO, &info) < 0) { perror("ioctl"); return 1; }

	const uint8_t *ring = mmap(NULL, info.buf_size, PROT_READ, MAP_SHARED, fd, 0);
	if (ring == MAP_FAILED) { perror("mmap"); return 1; }

	struct pollfd pfd = { .fd = fd, .events = POLLIN };
	for (;;) {
		int r = poll(&pfd, 1, 1000);            /* wait up to 1 s */
		if (r < 0) { perror("poll"); break; }
		if (r == 0) { puts("timeout"); continue; }
		if (pfd.revents & POLLIN) {
			uint64_t n;
			if (read(fd, &n, sizeof n) == sizeof n)
				printf("%llu new events, first byte 0x%02x\n", (unsigned long long)n, ring[0]);
		}
	}
	return 0;
}
```

One `ioctl` to learn the buffer size, one `mmap` to see the buffer, then a loop that sleeps in `poll()`
until the driver has news and drains it with `read()`.

## References

- Linux kernel `Documentation/driver-api/ioctl.rst` (ioctl based interfaces) and `Documentation/userspace-api/ioctl/ioctl-number.rst`.
- J. Corbet, A. Rubini and G. Kroah-Hartman, *Linux Device Drivers*, 3rd edition (O'Reilly, 2005; APIs have since changed, concepts still hold), chapters 6 (ioctl, blocking I/O, poll) and 15 (mmap).
