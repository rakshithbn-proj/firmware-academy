## A GPU or SoC is a team of processors

The big application cores or shader arrays are not the only processors on a modern chip. A dozen or
more small microcontrollers, often RISC-V or Arm Cortex-M/R cores, sometimes vendor-specific designs,
run firmware that manages the chip. Much "GPU firmware" or "SoC firmware" work is writing that firmware
or the host driver code that talks to it.

| Microcontroller | Typical responsibilities |
|---|---|
| Power / system management unit | DVFS, voltage regulator control, power gating, thermal limits, fan control, telemetry |
| Security processor | Root of trust for secure boot, firmware authentication, key storage, fuse access, protected content |
| Scheduler / command processor controllers | Context scheduling, queue mapping, preemption, hang detection (the previous lessons) |
| Display controller microcontroller | Panel power sequencing, link training, panel self-refresh while the GPU sleeps |
| Media engine firmware | Video encode and decode session control |
| Memory controller / PHY firmware | DRAM training at boot, periodic retraining, refresh management |
| Always-on / sensor hub core (SoCs) | Wake-up sources, sensors and low-power audio while the main cores sleep |
| Image signal processor, DSPs, modem (SoCs) | Camera pipelines, audio processing, radio protocol stacks |

Examples you will meet by name include AMD's SMU (power) and PSP (security), Intel's GuC (scheduling)
and HuC (media), and NVIDIA's GSP, which runs most of the GPU's resource management on a RISC-V core.

Why put this work on a microcontroller instead of in the host driver?

- **Latency.** A power or thermal loop must react within microseconds, independent of how busy or
  asleep the host OS is.
- **Always on.** It keeps running while the host is suspended or the GPU's main power is off.
- **Security boundary.** A security processor can keep keys and decisions away from a host kernel that
  might be compromised.
- **One implementation.** The same firmware serves Windows, Linux and other drivers, which then only
  need to speak its interface.
- **Offload.** Scheduling thousands of queues or handling interrupts in firmware frees host CPU time.

## Host-to-firmware interfaces

### Register mailboxes

The simplest interface is a few registers: the host writes arguments, then a message ID, which raises
an interrupt in the microcontroller; the firmware does the work and writes a response code. This is the
host side, compiled and tested against a simulated firmware on the host (normal replies, a rejected
argument, an unknown message, and a firmware that never answers):

```c
/* Register mailbox: argument and message registers written by the host, response by firmware. */
enum { MB_MSG = 0, MB_ARG0, MB_ARG1, MB_RESP, MB_RESULT };

#define RESP_BUSY	0x00		/* host clears it before each message */
#define RESP_OK		0x01
#define RESP_BAD_ARG	0xFE
#define RESP_UNKNOWN	0xFF

#define MSG_SET_FREQ_LIMIT	0x12	/* arg0 = domain, arg1 = MHz */
#define MSG_GET_TEMPERATURE	0x20	/* arg0 = sensor; result in millidegrees */

/* One message at a time: the caller holds the mailbox lock. */
static int mbox_send(uint32_t msg, uint32_t arg0, uint32_t arg1, uint32_t *result,
		     unsigned int timeout_us)
{
	uint32_t resp;

	regs[MB_RESP] = RESP_BUSY;
	regs[MB_ARG0] = arg0;
	regs[MB_ARG1] = arg1;
	regs[MB_MSG] = msg;			/* writing the message ID raises the firmware IRQ */

	for (;;) {
		resp = regs[MB_RESP];
		if (resp != RESP_BUSY)
			break;
		if (timeout_us-- == 0)
			return -ETIMEDOUT;	/* firmware hung: report, then reset it */
		delay_us(1);
	}
	if (resp == RESP_BAD_ARG)
		return -EINVAL;
	if (resp != RESP_OK)
		return -EOPNOTSUPP;		/* older firmware without this message */
	if (result)
		*result = regs[MB_RESULT];
	return 0;
}
```

The rules that this code follows are the ones that matter in practice:

- **Clear the response before sending.** Otherwise a stale `RESP_OK` from the previous message looks
  like an instant reply.
- **Write the message register last.** It triggers the firmware, so arguments must already be in place.
  On real hardware the register writes are ordered MMIO accesses (`writel()` in Linux).
- **Always time out.** Firmware can hang or crash. The driver reports the timeout, stops sending, and
  recovers by resetting and reloading the microcontroller, rather than spinning forever with a lock
  held.
- **One message at a time** per mailbox, serialised by a lock in the driver, because the registers hold
  only one request.
- **Map unknown-message responses to a clear error.** Older firmware may not know a newer message;
  the driver must handle that rather than treat it as a failure of the hardware.

### Shared-memory queues and RPC

Register mailboxes carry a few words per message. For richer traffic (scheduling requests, telemetry
tables, event logs) host and firmware share memory: **command and response queues**, built as ring
buffers like the GPU rings in the command submission lesson, with doorbell interrupts in each
direction. Some designs run a full RPC protocol over them, with hundreds of message types.

Messages in shared memory are an ABI between two separately built programs, possibly with different
compilers and word sizes, so their layout must be explicit:

```c
#define FW_IF_MAJOR	2		/* incompatible changes */
#define FW_IF_MINOR	3		/* backwards-compatible additions */

struct fw_msg_hdr {
	uint16_t type;
	uint16_t size;			/* whole message in bytes, header included */
	uint32_t seq;			/* echoed in the reply to match it to the request */
};

struct fw_set_power_limit {
	struct fw_msg_hdr hdr;
	uint32_t milliwatts;
	uint8_t domain;
	uint8_t reserved[3];		/* explicit padding, must be zero */
};
_Static_assert(sizeof(struct fw_set_power_limit) == 16, "ABI: size is part of the interface");

/* Called on every message the firmware reads from shared memory (host-writable). */
static int fw_check_msg(const void *shared, size_t avail, struct fw_set_power_limit *out)
{
	memcpy(out, shared, sizeof(*out) <= avail ? sizeof(*out) : avail);	/* copy first */
	if (avail < sizeof(*out) || out->hdr.size != sizeof(*out))
		return -EINVAL;			/* validate the private copy, never the shared one */
	if (out->domain > 3 || out->reserved[0] | out->reserved[1] | out->reserved[2])
		return -EINVAL;
	return 0;
}

static int fw_compatible(uint16_t fw_major, uint16_t fw_minor)
{
	return fw_major == FW_IF_MAJOR && fw_minor >= 1;	/* oldest minor the driver supports */
}
```

- **Fixed-size types and explicit padding.** The `reserved` bytes make the layout identical on every
  compiler, and requiring them to be zero leaves room to give them a meaning later.
- **A size field and a static assertion.** The size is part of the interface; the assertion breaks the
  build if someone changes the structure by accident.
- **Sequence numbers** tie each reply to its request, so a late reply to a timed-out request is not
  mistaken for the answer to the next one.
- **Copy, then validate.** Firmware that reads messages directly from host-writable memory can be
  attacked by a host that changes a field after it was checked (a double-fetch or time-of-check to
  time-of-use bug). `fw_check_msg()` validates its private copy. This matters most for a security
  processor, whose whole purpose is not to trust the host.
- **Neither side trusts the other's lengths or addresses.** The host must also validate what firmware
  returns before using a length to copy data.
- **Version numbers**: a major version for incompatible changes, a minor version for additions.

## Firmware loading, update and versioning

Firmware reaches a microcontroller in one of two ways:

- **Loaded by the host driver** at initialisation, from a file (`request_firmware()` in Linux, reading
  from `/lib/firmware`). Updating the driver package updates the firmware.
- **Stored in flash on the board or in ROM**, such as a graphics card's firmware image or an SoC's boot
  firmware. It runs before any OS driver, and is updated by a flashing tool or a capsule update.

Either way, **the driver and the firmware are released on different schedules**, and every combination
a user can end up with must work or fail clearly:

1. At start-up, the firmware reports its version and interface version; the driver checks
   compatibility before using any other message.
2. Within a major version, newer firmware must accept everything older drivers send, and drivers must
   accept older firmware, falling back when a feature is missing (an unknown-message reply, or a
   capability bit that is clear).
3. A new major version needs a driver that knows it. Drivers often support two or three major versions
   at once during a transition.

```c
static int fw_compatible(uint16_t fw_major, uint16_t fw_minor)
{
	return fw_major == FW_IF_MAJOR && fw_minor >= 1;	/* oldest minor the driver supports */
}
```

For firmware loaded from files, the Linux kernel adds a constraint of its own: a new kernel must keep
working with the firmware files that existing distributions ship. Drivers therefore name firmware files
with versions, declare them with `MODULE_FIRMWARE()` so packaging tools know what to include, and try a
list of acceptable versions, newest first.

For firmware in flash, updates must survive power loss: **two image slots (A/B)**, write the new image
into the inactive slot, verify it, switch over only after verification, and fall back automatically if
the new image fails to boot. Every image is signed and checked before it runs, and anti-rollback stops
an attacker from installing an older, vulnerable version: the next lesson covers both.

## Debugging firmware you cannot attach a debugger to

On a shipping product, the microcontrollers are usually locked down. Plan observability in from the
start:

- A **log buffer** in shared memory that the host driver can dump (often exposed through debugfs).
- **Crash records**: on an exception, firmware saves its registers and a backtrace where the host can
  read them after the hang is detected.
- **Telemetry and counters**: messages handled, errors, retries, time spent in each state.
- **A version string** including build ID, readable at any time; bug reports without it are much
  harder to act on.

## Common failures

- **Mailbox timeouts under load**: firmware busy in a long operation with no way to answer; split work
  into steps or add a separate queue for slow requests.
- **Works with one firmware version only**: the driver relies on a message or field without checking
  the version or capability.
- **Random replies to the wrong request**: no sequence numbers, so a late reply is matched to a new
  request.
- **Structure mismatch after a compiler change**: implicit padding instead of explicit, fixed layout.
- **Security bug in a firmware message handler**: validated a field in shared memory, then read it again.

## References

- Linux kernel `Documentation/gpu/amdgpu/driver-core.rst` (firmware-driven IP blocks and how the driver loads their microcode).
- Linux kernel `Documentation/gpu/xe/xe_firmware.rst` (GuC and HuC firmware loading and version compatibility).
- Linux kernel `Documentation/driver-api/firmware/` (request_firmware and firmware search paths).
