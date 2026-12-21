## Character devices in one picture

A **character device** is a byte stream exposed as a file in `/dev`. User space calls `open`, `read`,
`write`, `ioctl`. The kernel routes each call, through the device number on the inode, to the
`file_operations` your driver registered.

```
user: read(fd, buf, n) ──▶ VFS ──▶ cdev for (major, minor) ──▶ your .read()
```

## Device numbers

Every device node has a **major** number (which driver) and a **minor** number (which instance). Ask the
kernel for a free range instead of hard-coding one:

```c
static dev_t devt;
ret = alloc_chrdev_region(&devt, 0, 1, "demo");   /* first minor 0, count 1 */
/* MAJOR(devt), MINOR(devt) */
```

## Registering the cdev and creating /dev/demo

```c
static struct cdev demo_cdev;
static struct class *demo_class;

cdev_init(&demo_cdev, &demo_fops);
demo_cdev.owner = THIS_MODULE;
ret = cdev_add(&demo_cdev, devt, 1);           /* live from here: calls may arrive */

demo_class = class_create("demo");             /* kernels ≥ 6.4: one argument */
device_create(demo_class, NULL, devt, NULL, "demo");   /* udev creates /dev/demo */
```

`cdev_add` makes the device usable immediately, so finish initialising your state **before** calling it.
`device_create` emits a uevent; udev (or mdev/devtmpfs) creates the node. No `mknod` is needed.

Teardown runs in reverse: `device_destroy`, `class_destroy`, `cdev_del`, `unregister_chrdev_region`.

For a single simple node, **`misc_register()`** does all of this in one call with a shared major
number. Reach for it first.

## file_operations

```c
static const struct file_operations demo_fops = {
    .owner   = THIS_MODULE,
    .open    = demo_open,
    .release = demo_release,
    .read    = demo_read,
    .write   = demo_write,
};
```

`open` can stash per-open state in `file->private_data`; `release` runs when the **last** reference to
the open file is closed (after `dup`/`fork`, not on every `close`).

## Moving data across the boundary

User pointers are untrusted and may be unmapped, so **never dereference them**. Use the copy helpers.
They check the address range and handle page faults:

```c
#define BUF_SZ 256
static char kbuf[BUF_SZ];
static size_t kbuf_len;
static DEFINE_MUTEX(demo_lock);

static ssize_t demo_read(struct file *f, char __user *ubuf, size_t len, loff_t *off)
{
    ssize_t ret;

    mutex_lock(&demo_lock);
    if (*off >= kbuf_len) { ret = 0; goto out; }          /* 0 = end of file */
    len = min(len, kbuf_len - (size_t)*off);
    if (copy_to_user(ubuf, kbuf + *off, len)) { ret = -EFAULT; goto out; }
    *off += len;
    ret = len;
out:
    mutex_unlock(&demo_lock);
    return ret;
}

static ssize_t demo_write(struct file *f, const char __user *ubuf, size_t len, loff_t *off)
{
    len = min(len, (size_t)BUF_SZ);
    mutex_lock(&demo_lock);
    if (copy_from_user(kbuf, ubuf, len)) { mutex_unlock(&demo_lock); return -EFAULT; }
    kbuf_len = len;
    mutex_unlock(&demo_lock);
    return len;
}
```

Key rules:

- `copy_to_user`/`copy_from_user` return the number of bytes **not** copied. Non-zero → return
  `-EFAULT`.
- They may sleep (page faults), so call them only in process context and never under a spinlock.
- Return the number of bytes handled. A short read or write is legal, and user space must loop.
- Bound every length by your buffer size; never trust `len`.
- Two processes can call your driver at the same time, so protect shared state (here with a mutex).

## Errors user space understands

Return negative errno values: `-EINVAL` for bad arguments, `-EFAULT` for bad pointers, `-EAGAIN` when a
non-blocking (`O_NONBLOCK`) call would block, `-ERESTARTSYS` when a sleep is interrupted by a signal. The C
library turns them into `-1` plus `errno`.

## References

- J. Corbet, A. Rubini and G. Kroah-Hartman, *Linux Device Drivers*, 3rd edition (O'Reilly, 2005; APIs have since changed, concepts still hold), chapter 3.
- Linux kernel `include/linux/fs.h` (`struct file_operations`) and `include/linux/cdev.h`.
- Linux kernel `Documentation/admin-guide/devices.rst` (allocated device numbers).
