## Why ECUs are reprogrammed over CAN

Every ECU in a vehicle must be reprogrammable: at the end of the production line, at the dealer, and
increasingly over the air (a later lesson). For decades the standard path has been a diagnostic tester
talking **UDS** (the diagnostics lesson) over **ISO-TP** on CAN to a **bootloader** in the ECU. The same
pieces also run over CAN FD and, with DoIP, over Ethernet.

## ISO-TP: carrying long messages in 8-byte frames

A classic CAN frame carries at most 8 data bytes, but UDS messages can be thousands of bytes long.
**ISO-TP** (ISO 15765-2) segments them. The first nibble of each frame's first byte is the **protocol
control information**:

| Frame | First byte(s) | Carries |
|---|---|---|
| Single frame (SF) | `0x0L`, L = length 1–7 | The whole message |
| First frame (FF) | `0x1L LL`, 12-bit length up to 4095 | Length and first 6 bytes |
| Consecutive frame (CF) | `0x2N`, N = sequence number | Next 7 bytes |
| Flow control (FC) | `0x3S BS STmin` | Receiver's permission: continue, wait or overflow; block size; minimum gap |

The sender transmits a first frame and waits for flow control. The receiver answers with how many
consecutive frames it accepts before the next flow control (**block size**, 0 for no limit) and the
minimum time between them (**STmin**: 0–127 ms, or 0xF1–0xF9 for 100–900 µs). Sequence numbers count 1,
2, … 15, 0, 1 and let the receiver detect a lost frame. These functions compile and passed host tests
that send a 300-byte message (a first frame plus 42 consecutive frames, with the sequence number
wrapping) and detect a missing frame:

```c
/* ISO-TP (ISO 15765-2) over classic CAN: 8-byte frames, first nibble is the frame type. */
enum { SF = 0x0, FF = 0x1, CF = 0x2, FC = 0x3 };

/* Build frame 'idx' of a message; returns its length, or 0 when no frame remains.
 * idx 0 is the single or first frame; idx >= 1 are consecutive frames. */
static int isotp_tx_frame(const uint8_t *msg, uint16_t len, unsigned int idx, uint8_t f[8])
{
	unsigned int off, n;

	memset(f, 0xCC, 8);				/* padding byte */
	if (len <= 7) {					/* single frame */
		if (idx)
			return 0;
		f[0] = (uint8_t)(SF << 4 | len);
		memcpy(&f[1], msg, len);
		return 8;
	}
	if (idx == 0) {					/* first frame: 12-bit length, 6 bytes */
		f[0] = (uint8_t)(FF << 4 | (len >> 8));
		f[1] = (uint8_t)len;
		memcpy(&f[2], msg, 6);
		return 8;
	}
	off = 6 + (idx - 1) * 7;
	if (off >= len)
		return 0;
	n = len - off < 7 ? len - off : 7;
	f[0] = (uint8_t)(CF << 4 | (idx & 0x0F));	/* sequence number wraps 1..15, 0, 1 ... */
	memcpy(&f[1], msg + off, n);
	return 8;
}
```

```c
struct isotp_rx {
	uint8_t buf[4095];
	uint16_t len, got;
	uint8_t next_sn;
};

/* Feed one received frame. Returns 1 when a message is complete, 0 if more is needed,
 * 2 if a flow control frame must be sent now, negative on error. */
static int isotp_rx_frame(struct isotp_rx *rx, const uint8_t f[8])
{
	unsigned int n;

	switch (f[0] >> 4) {
	case SF:
		rx->len = f[0] & 0x0F;
		if (rx->len == 0 || rx->len > 7)
			return -EINVAL;
		memcpy(rx->buf, &f[1], rx->len);
		return 1;
	case FF:
		rx->len = (uint16_t)((f[0] & 0x0F) << 8 | f[1]);
		if (rx->len < 8)
			return -EINVAL;
		memcpy(rx->buf, &f[2], 6);
		rx->got = 6;
		rx->next_sn = 1;
		return 2;				/* reply: FC "continue to send" */
	case CF:
		if ((f[0] & 0x0F) != rx->next_sn)
			return -EILSEQ;			/* lost or repeated frame: abort */
		n = rx->len - rx->got < 7 ? rx->len - rx->got : 7;
		memcpy(rx->buf + rx->got, &f[1], n);
		rx->got += n;
		rx->next_sn = (rx->next_sn + 1) & 0x0F;
		return rx->got == rx->len;
	default:
		return -EINVAL;
	}
}

/* Flow control: continue, block size (0 = no limit), minimum separation time in ms. */
static void isotp_fc(uint8_t f[8], uint8_t block_size, uint8_t st_min_ms)
{
	memset(f, 0xCC, 8);
	f[0] = FC << 4 | 0x0;				/* 0 = ClearToSend, 1 = Wait, 2 = Overflow */
	f[1] = block_size;
	f[2] = st_min_ms;
}
```

- **Padding**: unused bytes are filled (0xCC or 0xAA are common OEM choices) so every frame has a fixed
  length; some networks require it.
- **Timeouts** guard every wait: the sender waits a bounded time for flow control (N_Bs), the receiver a
  bounded time for the next consecutive frame (N_Cr), typically 1000 ms.
- On CAN FD, frames carry up to 64 bytes, so single frames grow to 62 bytes and consecutive frames to
  63, and an escape form of the first frame carries a 32-bit length for messages above 4095 bytes.

The throughput limit is worth knowing. A classic CAN frame with an 11-bit identifier and 8 data bytes
is about 111 bits before bit stuffing. At 500 kbit/s that is about 4500 frames per second, or about
31.5 kB/s of payload at 7 bytes per consecutive frame, before STmin and flash programming time. A 1 MB
application therefore takes more than 33 seconds even in theory, which is why flashing time is a design
parameter and why CAN FD and Ethernet are taking over for large ECUs.

## The UDS reprogramming sequence

OEMs specify the exact sequence in their flashing specifications, but most follow the same pattern
built from standard UDS services:

| Step | Request | Purpose |
|---|---|---|
| 1 | `10 03` (functional, to all ECUs) | Extended diagnostic session |
| 2 | `31 01 <id>` | OEM routine: check programming preconditions (vehicle stopped, voltage OK) |
| 3 | `85 02` (functional) | Stop storing DTCs, so missing messages during flashing do not set faults |
| 4 | `28 03 01` (functional) | Disable normal communication, freeing the bus |
| 5 | `10 02` (physical, to the target ECU) | Programming session: the ECU resets into its bootloader |
| 6 | `27 xx` seed, `27 xx+1` key | Security access for programming |
| 7 | `2E <did> <data>` | Write a fingerprint: tester ID, date (OEM-defined identifier) |
| 8 | `31 01 FF 00 <addr> <size>` | Routine eraseMemory |
| 9 | `34 00 44 <addr> <size>` | RequestDownload: no compression or encryption, 4-byte address and size |
| 10 | `36 01 <data>`, `36 02 …` | TransferData blocks, block counter starting at 1 and wrapping after 0xFF |
| 11 | `37` | RequestTransferExit |
| 12 | `31 01 FF 01` | Routine checkProgrammingDependencies: CRC or signature, compatibility |
| 13 | `11 01` | ECU reset into the new software |
| 14 | `10 01`, `28 00 01`, `85 01` (functional) | Back to the default session; communication and DTC storage on again |

Details that matter in implementation:

- The positive response to RequestDownload includes **maxNumberOfBlockLength**, the largest
  TransferData request the ECU accepts, so the tester sizes its blocks to the bootloader's buffer.
- Erasing and writing flash take time. The ECU replies with negative response `7F <sid> 78`
  (**response pending**) to stretch the deadline instead of letting the tester time out.
- The tester sends **TesterPresent** (`3E 80`, response suppressed) periodically so the session does not
  fall back to default during long transfers.
- Many OEM flows download a **flash driver** into RAM first, so the erase and write routines are not
  resident in the ECU's flash where a fault could call them by accident.

## Bootloader and application

The ECU's flash is divided so that a failed or interrupted update can always be repeated:

```text
┌──────────────────────┐  reset vector
│ Bootloader           │  never erased in the field; has CAN, ISO-TP, UDS, flash driver hooks
├──────────────────────┤
│ Application header   │  magic, length, CRC or signature, version
│ Application code     │  erased and rewritten by flashing
├──────────────────────┤
│ Calibration data     │  separately flashable on many ECUs
├──────────────────────┤
│ Validity flag        │  written last, only after all checks pass
└──────────────────────┘
```

At every reset, the bootloader decides whether to start the application. This decision logic compiled
and passed host tests for a valid image, an erased flag, a programming request, a corrupted byte and an
impossible length:

```c
#define APP_MAGIC	0x41505031u
#define VALID_PATTERN	0x5AA5C33Cu	/* written last, after "check programming dependencies" */
#define PROG_REQUEST	0xB007B007u	/* left in no-init RAM by the application on 0x10 0x02 */

struct app_header {			/* at the start of the application area */
	uint32_t magic;
	uint32_t length;		/* bytes of code after the header */
	uint32_t crc32;			/* over those bytes */
	uint32_t sw_version;
};

enum boot_choice { RUN_APP, STAY_IN_BOOTLOADER };

static enum boot_choice boot_decide(const struct app_header *h, const uint8_t *code,
				    uint32_t area_size, uint32_t valid_flag, uint32_t *prog_req)
{
	if (*prog_req == PROG_REQUEST) {
		*prog_req = 0;			/* consume it: a reset must not loop in the bootloader */
		return STAY_IN_BOOTLOADER;	/* tester asked for the programming session */
	}
	if (valid_flag != VALID_PATTERN)
		return STAY_IN_BOOTLOADER;	/* erased, or programming was interrupted */
	if (h->magic != APP_MAGIC || h->length > area_size - sizeof(*h))
		return STAY_IN_BOOTLOADER;
	if (crc32(code, h->length) != h->crc32)
		return STAY_IN_BOOTLOADER;	/* corrupted: wait for reprogramming */
	return RUN_APP;
}
```

- **The validity flag is written last**, only after checkProgrammingDependencies has passed. Power loss
  at any earlier moment leaves the flag erased, so the ECU stays in its bootloader and the tester can
  start again. This is what makes the process safe against interruption.
- **The programming request** is how the application hands over: on `10 02` it writes a pattern into a
  RAM area that startup code does not initialise, resets, and the bootloader sees the pattern. Clearing
  it at once prevents a reset loop.
- **The bootloader is itself protected**: it is not erased by normal flashing, and its own update (if
  allowed at all) uses a separate, carefully designed path, because a broken bootloader turns the ECU
  into a part that must be replaced.
- Security: production bootloaders check a **signature**, not only a CRC, before setting the validity
  flag (the secure boot lesson), and seed-key security access alone is not sufficient protection.

## Common failures

- **Tester times out during erase**: the ECU does not send response-pending while it works.
- **Flash fails on some vehicles only**: other ECUs still transmitting because communication control
  was not applied to the right network.
- **ECU bricked after power loss**: validity flag written before verification, or the bootloader area
  erased by mistake.
- **Endless bootloader loop**: programming request flag never cleared.
- **Slow flashing**: small block length, large STmin, or flash written in small chunks; profile each.

## References

- ISO 15765-2:2024, *Road vehicles — Diagnostic communication over Controller Area Network (DoCAN) — Part 2: Transport protocol and network layer services* (ISO-TP).
- ISO 14229-1:2020, *Unified diagnostic services (UDS) — Part 1: Application layer* (services 0x10, 0x27, 0x31, 0x34, 0x36, 0x37, 0x11).
- AUTOSAR, *Specification of CAN Transport Layer* (AUTOSAR_SWS_CANTransportLayer), for block size and STmin handling.
