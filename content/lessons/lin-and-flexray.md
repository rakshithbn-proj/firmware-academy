## Not everything needs CAN

CAN (see the CAN FD lesson) is the general-purpose vehicle bus, but it is not the cheapest option for a
window switch, nor deterministic enough for some chassis systems. Two other buses fill those gaps: **LIN**
for low-cost sub-networks, and **FlexRay** for time-triggered, fault-tolerant communication.

## LIN: one master, a schedule, and cheap nodes

LIN (Local Interconnect Network, standardised as ISO 17987) connects simple devices such as switches,
motors, sensors and lights to a nearby ECU that acts as the **master**. It is designed to be as cheap
as possible:

- **One wire** plus ground, at battery voltage levels, up to 20 kbit/s (19.2 kbit/s is common).
- **UART-based**: frames are made of ordinary 8N1 bytes, so any microcontroller with a UART and a LIN
  transceiver can be a node.
- **No crystal needed** in slaves: they measure the master's sync byte and adjust their baud rate, so a
  cheap RC oscillator is enough.
- Typically up to 16 nodes on one bus.

### Frames and the schedule

Only the master starts communication. It sends a **header**; whichever node owns that frame ID (the
master itself or one slave) sends the **response**:

```text
| break ≥13 bits | delimiter | sync 0x55 | protected ID | data 1–8 bytes | checksum |
|<-------------------- header (master) ------------------>|<--- response (publisher) --->|
```

- The **break** (at least 13 dominant bits) cannot occur in normal UART data, so every node recognises
  the start of a frame. The **sync byte** 0x55 gives alternating edges for baud-rate measurement.
- The **protected identifier** is a 6-bit frame ID (0–63) plus two parity bits.
- The **checksum** covers the data (classic, LIN 1.x) or the protected ID and the data (enhanced,
  LIN 2.x). Diagnostic frames always use the classic checksum.

Both calculations compile and passed host tests against known values (ID 0x00 → 0x80, 0x01 → 0xC1,
0x3C → 0x3C, 0x3D → 0x7D) and the receiver's rule that the sum including the checksum is 0xFF:

```c
/* Protected identifier: 6-bit frame ID plus two parity bits. */
static uint8_t lin_pid(uint8_t id)
{
	uint8_t b = id & 0x3F;
	uint8_t p0 = ((b >> 0) ^ (b >> 1) ^ (b >> 2) ^ (b >> 4)) & 1;
	uint8_t p1 = (uint8_t)(~((b >> 1) ^ (b >> 3) ^ (b >> 4) ^ (b >> 5)) & 1);

	return (uint8_t)(b | p0 << 6 | p1 << 7);
}

/* Enhanced checksum (LIN 2.x): inverted 8-bit sum with carry wrap-around, over PID and data.
 * The classic checksum (LIN 1.x, and diagnostic frames 0x3C/0x3D) covers the data only. */
static uint8_t lin_checksum(uint8_t pid, const uint8_t *data, int len, int enhanced)
{
	unsigned int sum = enhanced ? pid : 0;
	int i;

	for (i = 0; i < len; i++) {
		sum += data[i];
		if (sum > 0xFF)
			sum -= 0xFF;		/* add the carry back in */
	}
	return (uint8_t)~sum;
}
```

The master runs a **schedule table**, configured from the network's LIN description file (LDF): a
fixed list of frame slots, repeated forever. Because only the master initiates, there are no collisions
and timing is predictable. A slot must fit the worst-case frame: the nominal frame time is 34 header bits
plus 10 bits per data and checksum byte, and the specification allows 40 % extra. An 8-byte frame at
19.2 kbit/s is (34 + 90) bits ≈ 6.46 ms nominal, up to about 9.04 ms, so it fits a 10 ms slot.

Special frame types add flexibility without breaking the master's control:

- **Event-triggered frames**: several slaves share one slot and respond only when their data changed;
  a collision is resolved by the master polling each one individually.
- **Sporadic frames**: the master sends them only when it has new data for them.
- **Diagnostic frames**: ID 0x3C (master request) and 0x3D (slave response) carry diagnostic and
  configuration messages, including UDS over LIN through the master ECU acting as gateway.

Power management is built in: the master sends a go-to-sleep command (a master request frame whose
first data byte is 0x00), and any node can wake the bus with a dominant pulse of 250 µs to 5 ms.

### LIN in firmware

On the master, the schedule runs from a timer interrupt; the UART driver must generate the break (many
microcontrollers have a LIN mode that does it in hardware) and check that what it reads back matches
what it sent. On slaves, the critical parts are break detection, baud-rate synchronisation and
responding within the allowed time. A slave that publishes a frame must have its data ready when the
header arrives, because there is no time to fetch it from a slow sensor in between.

## FlexRay: time-triggered and redundant

FlexRay (ISO 17458) was developed for systems that need guaranteed timing and fault tolerance, such as
active suspension and chassis control in high-end vehicles:

- **10 Mbit/s per channel**, with **two channels** (A and B) that can carry the same frames for
  redundancy or different frames for more bandwidth.
- **Time-triggered**: every node shares a synchronised global time, and every frame has a fixed slot.
- Up to 254 bytes of payload per frame.

### The communication cycle

Time is divided into repeating **cycles** (typically 1 to 5 ms), numbered 0–63:

```text
|<----------------------------- communication cycle ----------------------------->|
| static segment: slot 1 | slot 2 | … | slot n | dynamic segment: minislots | symbol window | NIT |
```

- **Static segment**: equal-length slots (TDMA), each owned by one node per channel. Latency and jitter
  are fixed at design time, which is the point of FlexRay.
- **Dynamic segment**: minislots handed out in frame-ID order (FTDMA). A node with something to send
  transmits when its ID comes up; others skip quickly. It gives event-driven traffic a bounded slice of
  the cycle.
- **Symbol window** for special symbols (such as wake-up and media tests), and the **network idle time**
  (NIT), during which nodes apply clock corrections.
- **Cycle multiplexing**: a slot can carry different frames in different cycles (for example, one frame
  in even cycles and another in odd cycles), using the 64-cycle counter.

**Clock synchronisation** is distributed: designated sync nodes send sync frames, and every node
measures their arrival times to correct both the offset and the rate of its own clock. Bus guardians and
star couplers can stop a faulty node from transmitting outside its slot (the "babbling idiot" failure).

### FlexRay in firmware

The FlexRay controller (communication controller, often integrated in automotive microcontrollers)
handles the protocol, but firmware must line up with the schedule: application tasks are synchronised to
the FlexRay cycle, so data is computed just before its slot and consumed just after reception. The whole
schedule, slot assignments and timing parameters are designed offline and stored in a configuration
file; changing one ECU's messages typically means regenerating the configuration for every node. That
inflexibility, plus cost, is why new designs mostly use CAN FD and automotive Ethernet (with TSN for
determinism) instead, although FlexRay remains in many vehicles on the road.

## Choosing a bus

| Requirement | LIN | CAN / CAN FD | FlexRay | Automotive Ethernet |
|---|---|---|---|---|
| Typical bit rate | ≤ 20 kbit/s | 0.5–1 Mbit/s; 2–8 Mbit/s data phase (FD) | 10 Mbit/s × 2 channels | 10 Mbit/s to multi-Gbit/s |
| Access | Master schedule | Event-driven, priority arbitration | Time-triggered + dynamic segment | Switched; TSN for scheduling |
| Determinism | High (fixed schedule) | Good for high-priority IDs, depends on load | Very high | High with TSN |
| Cost per node | Lowest | Low | High | Falling, but highest per port |
| Typical use | Seats, mirrors, windows, switches, sensors | Powertrain, body, chassis, diagnostics | Chassis, X-by-wire in some vehicles | Cameras, infotainment, backbones, zonal links |

A practical rule: if a node is a simple actuator or sensor attached to one ECU, use LIN. If ECUs exchange
control signals with moderate bandwidth, use CAN FD. If the function needs a fixed time grid and
redundant channels and the vehicle platform already has FlexRay, use it; on new platforms, the same
requirements are usually met with Ethernet and TSN.

## References

- ISO 17987 series, *Road vehicles — Local Interconnect Network (LIN)* (Parts 1–8), and the LIN Specification Package 2.2A it is based on.
- ISO 17458 series, *Road vehicles — FlexRay communications system* (Parts 1–5).
- FlexRay Consortium, *FlexRay Communications System Protocol Specification*, version 3.0.1 (2010).
