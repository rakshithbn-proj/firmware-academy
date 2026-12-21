## A bus built for noisy machines

CAN (Controller Area Network) was designed by Bosch in the 1980s for cars, and it now runs in
vehicles, industrial machines, medical devices, robots and aircraft systems. It solves a specific
problem: many controllers exchanging short, prioritised messages over one shared pair of wires,
reliably, in an electrically noisy environment, with no central master.

Each node has two parts:

- A **CAN controller**, often built into the MCU (bxCAN or FDCAN on STM32, FlexCAN on NXP), which
  handles framing, arbitration, CRC, acknowledgement and error handling.
- A **transceiver** chip (TJA1051, MCP2562, SN65HVD230 and many others) that converts the
  controller's logic-level TX/RX pins to the differential bus and back.

## Differential signalling, dominant and recessive

The bus is a twisted pair, CAN_H and CAN_L, terminated with a **120 Ω resistor at each end**.

| Bus state | CAN_H | CAN_L | Differential | Logic value |
|---|---|---|---|---|
| Recessive (nobody driving) | ≈ 2.5 V | ≈ 2.5 V | ≈ 0 V | 1 |
| Dominant (someone driving) | ≈ 3.5 V | ≈ 1.5 V | ≈ 2 V | 0 |

The receiver looks only at the *difference* between the wires, so noise that hits both equally
cancels out. The key property: **dominant always wins**. If one node drives dominant and another
leaves the bus recessive, everyone reads dominant (0). Arbitration and acknowledgement are both
built on this.

The terminations matter for more than reflections. With the power off, the resistance between CAN_H
and CAN_L should be about **60 Ω** (two 120 Ω in parallel). 120 Ω means one terminator is missing;
40 Ω means there is one too many. Measuring this is the first step in debugging any CAN bus.

Classical CAN runs at up to 1 Mbit/s on short buses; 500 kbit/s and 250 kbit/s are common in
vehicles. The maximum bus length falls as the bit rate rises, because every node must see each bit
within the same bit time.

## Arbitration: the lowest ID wins

Every message carries an **identifier** that names its content (such as "engine speed"), not its
sender or receiver. Any node may start transmitting when the bus is idle. If two start at once,
arbitration resolves it without losing a single bit:

1. Each transmitter sends its identifier, most significant bit first, and reads the bus back at the
   same time.
2. A node that sends recessive (1) but reads dominant (0) knows someone with a lower ID is
   transmitting. It stops immediately and becomes a receiver.
3. The node with the lowest identifier never sees a mismatch and finishes its frame undisturbed.

```text
ID bit:        10 9 8 7 6 5 4 3 2 1 0
Node A 0x123:   0 0 1 0 0 1 0 0 0 1 1    → keeps transmitting, wins
Node B 0x12F:   0 0 1 0 0 1 0 1 …         → sends 1, reads 0 at bit 3: stops
Bus:            0 0 1 0 0 1 0 0 0 1 1
```

So the identifier **is** the priority: lower numbers are more urgent. Assign IDs by deadline, with
brake and steering messages low and diagnostics high. The losing node retries automatically as soon
as the bus is free. Two nodes must never transmit the same identifier, because they would both win
arbitration and then collide in the data field.

## Frames

A classical **data frame** looks like this:

| Field | Bits | Purpose |
|---|---|---|
| SOF | 1 | Start of frame (dominant) |
| Identifier | 11 (standard) or 29 (extended) | Message ID and priority |
| RTR | 1 | Data frame (dominant) or remote request (recessive) |
| IDE | 1 | Standard (dominant) or extended (recessive) identifier |
| DLC | 4 | Data length: 0–8 bytes |
| Data | 0–64 | The payload |
| CRC | 15 + delimiter | Error detection |
| ACK | 1 + delimiter | Any receiver that got the frame right drives this bit dominant |
| EOF | 7 | End of frame (recessive) |

Standard identifiers (11-bit, CAN 2.0A) and extended identifiers (29-bit, CAN 2.0B) share the bus.
A standard frame beats an extended frame with the same first 11 bits, because the IDE bit is dominant
for standard frames.

The transmitter inserts a complementary **stuff bit** after every five identical bits, so the
receivers always see edges to resynchronise on. Stuffing makes frame length depend on the data. A
standard frame with 8 data bytes is 111 bits including the inter-frame space without stuffing, and up
to about 135 bits in the worst case. At 500 kbit/s that is 270 µs, so bus load calculations should
use the worst case.

**CAN FD** keeps the same arbitration but switches to a higher bit rate (commonly 2–5 Mbit/s) for the
data phase and allows up to 64 data bytes. Classical CAN controllers treat FD frames as errors, so
mixing them on one bus needs care.

## Acceptance filters

A busy bus carries thousands of frames per second, and most nodes care about a few IDs. The
controller's hardware **acceptance filters** drop the rest before they cost an interrupt. A common
form is an ID with a mask: a frame is accepted when the bits selected by the mask match:

```c
/* A frame passes when every bit selected by the mask matches the filter. */
static bool can_filter_match(uint32_t id, uint32_t filter, uint32_t mask)
{
    return ((id ^ filter) & mask) == 0;
}

/* filter 0x100, mask 0x7F0 accepts 0x100–0x10F and nothing else. */
```

Set filters so the CPU only sees what it uses. A node that receives everything and filters in
software spends a large share of its time in the receive interrupt.

## Errors and fault confinement

CAN detects errors in five ways: **bit** errors (a transmitter reads back something other than what it
sent, outside arbitration), **stuff** errors (six identical bits in a row), **CRC** errors, **form**
errors (a fixed-format bit has the wrong value) and **ACK** errors (nobody acknowledged). A node that
detects an error sends an error frame, which destroys the current frame for everyone, and the
transmitter retries.

To stop one faulty node from jamming the bus, every controller keeps two counters: the transmit error
counter (TEC) and the receive error counter (REC). Errors increase them (a transmit error adds 8),
and successful frames decrease them by 1.

```c
typedef enum { CAN_ERROR_ACTIVE, CAN_ERROR_PASSIVE, CAN_BUS_OFF } can_state_t;

static can_state_t can_state(unsigned tec, unsigned rec)
{
    if (tec > 255)              return CAN_BUS_OFF;       /* disconnected from the bus */
    if (tec > 127 || rec > 127) return CAN_ERROR_PASSIVE; /* may only send passive error flags */
    return CAN_ERROR_ACTIVE;                              /* normal operation */
}
```

- **Error active**: normal. The node signals errors with dominant error flags.
- **Error passive**: the node has seen too many errors. It may still communicate, but it signals errors
  with recessive flags that cannot disturb other traffic, and waits longer between its transmissions.
- **Bus off**: the node has stopped participating entirely. It may rejoin only after observing 128
  occurrences of 11 consecutive recessive bits, and many controllers also need software to request
  recovery (on STM32 bxCAN, the `ABOM` bit makes it automatic).

Design decisions around bus-off are system decisions. Rejoin automatically and immediately, and a
node with a hardware fault keeps disturbing the bus. Never rejoin, and a short glitch silences a node
until the next power cycle. A common compromise: recover, count bus-off events, and fall back to a
degraded mode after too many in a short time.

## Bit timing

Each bit is divided into **time quanta** (tq) generated by a prescaler from the controller's clock:
one synchronisation quantum, then a segment before the **sample point** and a segment after it.
All nodes must use the same bit rate and similar sample points. Automotive practice puts the sample
point at around 75–90 %, often 87.5 %.

Example for bxCAN on an STM32F4 with a 42 MHz APB1 clock and 500 kbit/s: prescaler 6 gives 7 MHz,
or 14 tq per bit. One sync quantum, 11 tq before the sample point and 2 after it place the sample
point at 12 / 14 ≈ 86 %.

## Debugging checklist

1. Measure about 60 Ω between CAN_H and CAN_L with power off.
2. A node alone on the bus never gets an ACK. It retransmits forever and goes error passive. Test with
   at least two nodes, or use the controller's loopback mode.
3. Check that every node uses the same bit rate and a compatible sample point.
4. Confirm the transceiver is not in standby (many have a standby or silent pin) and that its supply
   is correct.
5. Read the error counters and the last error code register. They say what kind of error is happening.
6. Use a CAN interface on a laptop (a USB-CAN adapter with SocketCAN's `candump` on Linux, for
   example) to see the actual traffic and error frames.

## References

- ISO 11898-1:2024, *Road vehicles — Controller area network (CAN) — Part 1: Data link layer and physical coding sublayer*, and ISO 11898-2:2024 (high-speed physical medium attachment).
- Bosch, *CAN Specification*, version 2.0 (1991).
- CAN in Automation, CiA 601-3, *CAN FD system design — Recommendation for bit timing* (also applies to choosing sample points for classical CAN).
