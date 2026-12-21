## Why classic CAN ran out of room

Classic CAN (ISO 11898-1) carries at most **8 data bytes** per frame at up to **1 Mbit/s**, and a
long bus usually runs at 500 kbit/s. The bit rate is capped by physics: during **arbitration**, every
node must see each bit within the same bit time, so the bit time must cover the signal's round trip on the
bus. Modern ECUs moved far more data (sensor fusion, flashing, security MACs), and 8 bytes leaves no room
for a counter, a CRC *and* an authentication tag.

## What CAN FD changes

CAN FD ("flexible data-rate") keeps arbitration exactly as before and speeds up only the part of the
frame where a single transmitter owns the bus:

```
| SOF | ID (11/29) | RRS IDE FDF res BRS | ESI DLC | DATA 0–64 bytes | stuff count | CRC 17/21 | ACK EOF |
|<──── nominal bit rate (e.g. 500 kbit/s) ───>|<────── data bit rate (e.g. 2 Mbit/s) ──────>|<─ nominal ─>|
```

- **FDF** (FD format) marks the frame as CAN FD.
- **BRS** (bit-rate switch): if set, the transmitter switches to the faster **data bit rate** after this
  bit (2 Mbit/s and 5 Mbit/s are common), and switches back after the CRC.
- **ESI** (error state indicator) tells receivers whether the transmitter is error-passive.
- **Payloads up to 64 bytes.** DLC 0–8 mean 0–8 bytes as before; DLC 9–15 mean **12, 16, 20, 24, 32, 48,
  64** bytes. Anything in between is padded.
- A stronger **CRC** (17 bits up to 16 bytes, 21 bits above) plus a **stuff-bit count** protect the longer
  frames.
- There are no remote frames in CAN FD.

What changes for firmware: CAN FD controllers (for example M_CAN or FDCAN blocks) need *two* bit-timing
configurations, transceivers rated for the data rate, larger message RAM, and a payload layout that uses
the allowed sizes. All nodes on the bus must at least tolerate FD frames: a classic-only controller
treats them as errors.

Data-phase timing needs care: **transmitter delay compensation** (TDC) must be enabled at higher data
rates, and the sample point is typically set later in the nominal phase (around 80%) and around
70–80% in the data phase. Use the values agreed across the whole network, not per-ECU guesses.

## Computing bus load

Bus load = Σ (frame time / period) over all messages. For classic CAN with an 11-bit ID and *n* data
bytes, the worst-case frame length including stuff bits is

```
bits = 47 + 8n + ⌊(34 + 8n − 1) / 4⌋
```

For n = 8: 47 + 64 + 24 = **135 bits**. At 500 kbit/s (2 µs per bit) that is **270 µs**.

| Message set (500 kbit/s) | Period | Load |
|---|---|---|
| 20 frames × 8 bytes | 10 ms | 20 × 270 µs / 10 ms = **54 %** |
| + 10 frames × 8 bytes | 100 ms | + 10 × 270 µs / 100 ms = **+2.7 %** |

Networks are usually designed to stay below about **50–60 %** in the worst case, leaving headroom for
error frames and late additions. Worst-case response time analysis then checks that each message meets
its deadline given higher-priority traffic.

With CAN FD only the data phase speeds up. A 64-byte frame at 500 kbit/s / 2 Mbit/s spends roughly 30
bits at the nominal rate (≈ 60 µs) and roughly 600 bits, including CRC and stuff bits, at the data rate
(≈ 300 µs). That is about **8× the payload of a classic frame in ~1.4× the time**. Exact figures depend
on stuffing; use your tool's calculator for sign-off.

## CAN XL

**CAN XL** (ISO 11898-1:2024) pushes further:

- Payloads up to **2048 bytes**.
- Data-phase rates of 10–20 Mbit/s, using **SIC XL** transceivers that drive the bus actively in both
  directions during the data phase.
- An 11-bit **priority ID** for arbitration, separated from a 32-bit **acceptance field** for
  addressing, plus an **SDU type** field that says what the payload carries (for example a tunnelled
  Ethernet frame).

It is positioned between CAN FD and 10BASE-T1S Ethernet: deterministic arbitration with near-Ethernet
payloads, often in **zonal architectures** that carry IP traffic over CAN.

## Practical rules

- Fix the bit timing per network, not per ECU, and verify it with an oscilloscope at temperature extremes.
- Reserve payload bytes for E2E protection (counter + CRC) and, if required, SecOC MAC truncations.
- Keep a bus-load budget in the network database and recompute it on every change.

## References

- ISO 11898-1:2024, *Road vehicles — Controller area network (CAN) — Part 1: Data link layer and physical coding sublayer* (classical CAN, CAN FD and CAN XL).
- Bosch, *CAN with Flexible Data-Rate Specification*, version 1.0 (2012), the original CAN FD definition.
- CAN in Automation, CiA 610-1, *CAN XL specifications and test plans — Data link layer*.
- CAN in Automation, CiA 601-3, *CAN FD system design — Recommendation for bit timing*.
