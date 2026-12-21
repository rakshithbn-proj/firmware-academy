## Why avionics moved to Ethernet

ARINC 429 sends 32-bit words at up to 100 kbit/s, one transmitter per wire. An integrated modular avionics
aircraft has hundreds of applications exchanging thousands of parameters, which would need an impractical
amount of point-to-point wiring. Commercial Ethernet offered the bandwidth and cheap, mature hardware, but
ordinary switched Ethernet gives no latency guarantee: frames can queue behind others, or be dropped when a
switch buffer overflows.

**AFDX** (Avionics Full-Duplex Switched Ethernet), standardised as **ARINC 664 Part 7**, keeps Ethernet's
frame format and physical layers and adds the rules that make it deterministic. It was first used on the
Airbus A380 and is used on the A350 and, as the Common Data Network, on the Boeing 787.

## The building blocks

- **End systems (ES)**: the network interface in each avionics computer. It shapes outgoing traffic,
  sends every frame on two networks, and checks and merges incoming frames.
- **Switches**: forward frames using static, configured tables. There is no address learning or spanning
  tree; the switch also **polices** each flow and drops frames that exceed their contract.
- **Two independent networks (A and B)**: every frame travels on both.
- Full-duplex links, usually 100 Mbit/s, so there are no collisions; contention happens only in switch
  output queues, and its worst case can be bounded.

## Virtual links

The central idea is the **virtual link (VL)**: a one-way, logical connection from one sending end system to
one or more receivers, like a dedicated ARINC 429 wire but on shared hardware. A VL is identified by a
16-bit VL ID carried in the frame's multicast destination MAC address, and switches route it by that ID
along configured paths.

Each VL has a traffic contract:

- **BAG (bandwidth allocation gap)**: the minimum time between two frames on the VL, a power of two from
  1 to 128 ms.
- **Lmax**: the largest frame size allowed, up to 1518 bytes.

Together they bound the VL's bandwidth:

```c
#define AFDX_OVERHEAD 20u   /* preamble + start delimiter + inter-frame gap, bytes */

/* Bandwidth reserved by one virtual link, in bits per second. */
double afdx_vl_bandwidth(unsigned lmax_bytes, unsigned bag_ms)
{
    return (lmax_bytes + AFDX_OVERHEAD) * 8.0 / (bag_ms / 1000.0);
}
```

A VL with 1518-byte frames every 1 ms reserves 12.3 Mbit/s; one with 200-byte frames every 32 ms reserves
55 kbit/s. Because every VL's maximum rate is known, the system integrator can check that no link or switch
port is ever overloaded and compute worst-case latency with methods such as network calculus.

Several applications' messages can share one VL, and one VL can carry several **sub-VLs** with their own
queues. Above the VL, AFDX uses ordinary UDP/IP, and applications usually see it through ARINC 653
sampling and queuing ports.

## Traffic shaping and jitter

An end system's **regulator** enforces the BAG for each VL: a frame queued too soon after the previous one
waits. A **scheduler** then picks among VLs that are ready. When several VLs become ready at once, a frame
may wait for the others to be sent, so its departure varies: this is **jitter**. ARINC 664 bounds it for a
port shared by n VLs:

```c
/* Bound on the jitter an end system adds to a VL's frames, when n VLs share
 * one physical port of link_bps: 40 us plus the time to send one maximum
 * frame from every VL. The standard caps it at 500 us. */
double afdx_max_jitter_us(const unsigned *lmax_bytes, int n, double link_bps)
{
    double bits = 0;
    for (int i = 0; i < n; i++)
        bits += (lmax_bytes[i] + AFDX_OVERHEAD) * 8.0;
    return 40.0 + bits / link_bps * 1e6;
}
```

Two VLs with 1518-byte frames and one with 200-byte frames on a 100 Mbit/s port give about 304 µs. Four VLs
with 1518-byte frames give about 532 µs, over the 500 µs limit, so that configuration must change: smaller
Lmax, fewer VLs on the port, or a faster link.

Switches **police** each VL with the same contract, using a token bucket sized from the BAG, Lmax and the
allowed jitter. A faulty end system that sends too much (a "babbling idiot") has its excess frames dropped
at the first switch, so it can't disturb other VLs. This is AFDX's fault containment.

## Two networks, one stream

Each end system sends every frame on both networks, with an 8-bit **sequence number (SN)** per VL. A
receiver passes each copy through **integrity checking** for its network, then through **redundancy
management**, which delivers the first valid copy and discards the second:

```c
/* Sequence numbers: 0 after a sender reset, then 1..255, wrapping to 1. */
static uint8_t sn_next(uint8_t sn)
{
    return (sn == 255) ? 1 : (uint8_t)(sn + 1);
}

/* Integrity checking, one instance per VL per network: accept the next SN, or
 * the one after it (one frame lost), or 0 (the sender restarted). */
struct afdx_ic { uint8_t psn; uint8_t started; };

int afdx_ic_accept(struct afdx_ic *ic, uint8_t sn)
{
    if (!ic->started || sn == 0 ||
        sn == sn_next(ic->psn) || sn == sn_next(sn_next(ic->psn))) {
        ic->psn = sn;
        ic->started = 1;
        return 1;
    }
    return 0;           /* duplicate, out of order or too many lost: discard */
}

/* Redundancy management, one per VL: the same frame arrives on networks A and
 * B with the same SN. Deliver whichever valid copy comes first. */
struct afdx_rm { uint8_t last_sn; uint8_t have; uint32_t last_us; uint32_t skew_max_us; };

int afdx_rm_accept(struct afdx_rm *rm, uint8_t sn, uint32_t now_us)
{
    if (rm->have && sn == rm->last_sn && now_us - rm->last_us <= rm->skew_max_us)
        return 0;       /* second copy of a frame already delivered */
    rm->last_sn = sn;
    rm->have = 1;
    rm->last_us = now_us;
    return 1;
}
```

If network A loses frame 2, B's copy is delivered, and A's integrity check accepts frame 3 because it is
within PSN + 2. Each frame is delivered exactly once, and a whole network can fail without any loss.
**SkewMax**, the largest expected difference in arrival time between the two networks, is configured per
VL from the network analysis. A copy arriving later than that is treated as a new frame, so SkewMax must
not be set too small. Real implementations also report integrity and redundancy errors per network, which
is how a failing link or switch is found.

## AFDX and TSN

Time-Sensitive Networking (the IEEE 802.1 TSN standards) brings similar ideas to standard Ethernet:

| Need | AFDX | TSN |
|---|---|---|
| Bounded bandwidth per flow | BAG and Lmax per VL | Stream reservation, credit-based shaper |
| Protect against babbling senders | Per-VL policing in switches | Per-stream filtering and policing (802.1Qci) |
| Redundant paths | Two networks, first valid wins | Frame replication and elimination (802.1CB) |
| Scheduled, time-triggered traffic | Not in Part 7 itself | Time-aware shaper (802.1Qbv) with time sync (802.1AS) |
| Configuration | Static, verified tables | Static or managed configuration |

AFDX is mature, certified and has a long service history. TSN offers higher speeds, scheduled traffic and
a wider supplier base, and aerospace profiles of TSN are being developed for future aircraft. The questions
an engineer asks of both are the same: what is each flow's contract, who enforces it, and what is the
worst-case latency?

## Common mistakes

- **Treating AFDX like office Ethernet**: dynamic addressing, learning or best-effort assumptions break the
  analysis.
- **Exceeding the jitter limit** by putting too many large-frame VLs on one end system port.
- **Sending faster than the BAG** in application code, then wondering why the switch drops frames.
- **SkewMax set too small**, so late copies from the slower network are delivered as duplicates.
- **Ignoring per-network error counters**, so a failed network goes unnoticed until the second one fails.

## References

- ARINC Specification 664P7, *Aircraft Data Network, Part 7: Avionics Full-Duplex Switched Ethernet Network*.
- IEEE 802.1Q-2022, *Bridges and Bridged Networks* (time-sensitive networking shapers), and IEEE 802.1CB-2017, *Frame Replication and Elimination for Reliability*.
- J.-Y. Le Boudec and P. Thiran, *Network Calculus: A Theory of Deterministic Queuing Systems for the Internet*, Springer LNCS 2050 (2001), the basis of worst-case latency bounds for virtual links.
