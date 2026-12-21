## Why vehicles moved to Ethernet

Cameras, radar, displays, central computers and over-the-air updates need far more bandwidth than CAN's
megabits. Automotive Ethernet provides it, and its switched topology suits the zonal architectures of
newer vehicles. Two things made it practical: physical layers designed for cars, and protocols for
service-oriented communication and guaranteed timing on top.

## Single-pair physical layers

Office Ethernet uses four twisted pairs and bulky connectors. Automotive PHYs run **full duplex over a
single unshielded twisted pair**, using echo cancellation to send and receive on the same wires, which
cuts cable weight and cost and still meets automotive EMC limits:

| Standard | Rate | Notes |
|---|---|---|
| 10BASE-T1S (IEEE 802.3cg) | 10 Mbit/s | Multidrop: several nodes on one pair, collision-free with PLCA; a CAN replacement candidate |
| 100BASE-T1 (IEEE 802.3bw) | 100 Mbit/s | The workhorse for ECU links, about 15 m reach |
| 1000BASE-T1 (IEEE 802.3bp) | 1 Gbit/s | Cameras, backbones |
| 2.5/5/10GBASE-T1 (IEEE 802.3ch) | Multi-gigabit | Central compute, high-resolution sensors |

Firmware details that come with them:

- **Master/slave roles**: a point-to-point T1 link needs one PHY configured as master (clock source) and
  the other as slave; misconfiguring both the same way means no link.
- **Link-up time** matters at start-up: functions that must work within a few hundred milliseconds of
  wake-up need a PHY and switch configuration that comes up fast.
- **Sleep and wake-up over the data lines** (specified by the OPEN Alliance TC10 work) let ECUs on an
  Ethernet link sleep and be woken like CAN nodes.
- ECUs usually contain a small **Ethernet switch**, configured by firmware at start-up with VLANs,
  priorities and, for TSN, traffic schedules.

## SOME/IP: service-oriented communication

CAN distributes **signals**: a sender broadcasts values in frames, and anyone interested reads them.
**SOME/IP** (Scalable service-Oriented MiddlewarE over IP) distributes **services**: a server offers an
interface, and clients call it or subscribe to it, over UDP or TCP. A service interface has:

- **Methods**: request/response calls, or fire-and-forget requests with no response.
- **Events**: notifications sent to subscribers, grouped into **eventgroups** for subscription.
- **Fields**: a value with a getter, a setter and a change notification.

Every message starts with a 16-byte header in network byte order. This code compiles and passed host
tests, and a message it produced (wrapped in a UDP packet) was decoded by Wireshark's SOME/IP dissector
as Service ID 0x1234, Method ID 0x0001, Length 12, Client ID 0x0042, Session ID 0x0007, version 1,
interface version 2, type Request, return code OK, payload `00000546`:

```c
/* SOME/IP header: 16 bytes, big-endian (network byte order). */
enum someip_type {
	SOMEIP_REQUEST = 0x00, SOMEIP_REQUEST_NO_RETURN = 0x01, SOMEIP_NOTIFICATION = 0x02,
	SOMEIP_RESPONSE = 0x80, SOMEIP_ERROR = 0x81,
};

struct someip_hdr {
	uint16_t service_id, method_id;	/* method IDs >= 0x8000 are events */
	uint32_t length;		/* bytes after this field: 8 header bytes + payload */
	uint16_t client_id, session_id;
	uint8_t protocol_version;	/* 0x01 */
	uint8_t interface_version;	/* major version of the service interface */
	uint8_t message_type;
	uint8_t return_code;		/* 0x00 = E_OK */
};
```

```c
static size_t someip_write(uint8_t *out, const struct someip_hdr *h, const void *payload,
			   uint32_t payload_len)
{
	put16(out + 0, h->service_id);
	put16(out + 2, h->method_id);
	put32(out + 4, 8 + payload_len);
	put16(out + 8, h->client_id);
	put16(out + 10, h->session_id);
	out[12] = h->protocol_version;
	out[13] = h->interface_version;
	out[14] = h->message_type;
	out[15] = h->return_code;
	memcpy(out + 16, payload, payload_len);
	return 16 + payload_len;
}

static int someip_parse(const uint8_t *in, size_t len, struct someip_hdr *h, const uint8_t **payload)
{
	if (len < 16)
		return -EINVAL;
	h->service_id = get16(in);
	h->method_id = get16(in + 2);
	h->length = get32(in + 4);
	if (h->length < 8 || h->length > len - 8)
		return -EINVAL;			/* never trust a length field */
	h->client_id = get16(in + 8);
	h->session_id = get16(in + 10);
	h->protocol_version = in[12];
	h->interface_version = in[13];
	h->message_type = in[14];
	h->return_code = in[15];
	if (h->protocol_version != 0x01)
		return -EPROTO;
	*payload = in + 16;
	return (int)(h->length - 8);		/* payload length */
}
```

- The **message ID** is the service ID plus the method or event ID; event IDs have the top bit set.
- The **request ID** (client ID plus session ID) lets a client match responses to requests, the same job
  as the sequence numbers in the microcontroller mailbox lesson.
- **Length** counts the bytes after the length field, so it is 8 plus the payload length. Parsers must
  check it against the received size before using it.
- Payload serialisation is also big-endian, with no implicit padding, and length fields in front of
  strings and dynamic arrays. Large messages over UDP use **SOME/IP-TP**, flagged in the message type, to
  segment them.

### Service discovery

**SOME/IP-SD** lets clients find servers at run time instead of hard-coding IP addresses and ports. SD
messages are themselves SOME/IP messages (message ID 0xFFFF8100), usually sent to a multicast address on
UDP port 30490. They carry entries such as:

- **OfferService**: "service 0x1234, instance 1, version 2.x, is available at this address and port, for
  the next N seconds" (the TTL). Servers repeat offers; an offer with TTL 0 withdraws the service.
- **FindService**: a client asks who offers a service, speeding up start-up.
- **SubscribeEventgroup** and its acknowledgement: a client asks to receive an eventgroup's
  notifications at its address.

Start-up phases (initial wait, repetition, main phase with cyclic offers) are tuned to balance fast
availability against network load, and are a frequent source of "the service appears too late" bugs.

## TSN: deterministic Ethernet

Standard Ethernet is best-effort: a frame waits behind whatever is already being transmitted. A
1500-byte frame plus 38 bytes of preamble, header, checksum and inter-frame gap occupies a 100 Mbit/s
link for (1538 × 8) / 100 000 000 ≈ 123 µs. A control message can wait that long at every switch it
crosses, and longer under bursts. **Time-Sensitive Networking** (IEEE 802.1 TSN standards) adds the
tools to bound this:

| Standard | What it does |
|---|---|
| IEEE 802.1AS (gPTP) | Synchronises clocks across the network to sub-microsecond accuracy, measuring link delays and electing a grandmaster |
| IEEE 802.1Qav (credit-based shaper) | Smooths audio and video streams so they cannot starve other traffic (from AVB) |
| IEEE 802.1Qbv (time-aware shaper) | Gate control lists open and close each priority queue on a schedule synchronised by gPTP, giving scheduled traffic a guaranteed window |
| IEEE 802.1Qbu / 802.3br (frame preemption) | Interrupts a long low-priority frame to send an urgent one, then resumes it |
| IEEE 802.1CB (FRER) | Sends frames over two paths and removes duplicates, for redundancy |
| IEEE 802.1Qci (per-stream filtering and policing) | Drops traffic that exceeds its contract, containing a misbehaving node |

gPTP also gives ECUs a common time base, which sensor fusion needs: a camera frame and a radar return are
only comparable if both carry timestamps from the same clock.

## Security on the network

Ethernet's flexibility is also an attack surface. Typical measures: VLANs to separate domains, firewall
rules in switches and gateways that allow only expected flows, MACsec (IEEE 802.1AE) for link-level
encryption and authentication, and authentication of SOME/IP traffic where needed. The cybersecurity
lessons cover how these choices follow from a threat analysis.

## Common problems

- **No link**: both PHYs configured as master (or both slave), or wrong polarity or speed settings.
- **Service not found at start-up**: SD offers sent before the switch or PHY link is ready, or
  multicast filtered by a VLAN or switch rule.
- **Wrong values**: payload serialised in the wrong byte order, or interface versions mismatched between
  client and server.
- **Occasional latency spikes on control traffic**: no traffic shaping or priorities, so control frames
  queue behind bulk transfers such as software downloads.

## References

- IEEE 802.3bw-2015 (100BASE-T1), IEEE 802.3bp-2016 (1000BASE-T1) and IEEE 802.3cg-2019 (10BASE-T1S).
- AUTOSAR, *SOME/IP Protocol Specification* (AUTOSAR_PRS_SOMEIPProtocol) and *SOME/IP Service Discovery Protocol Specification* (AUTOSAR_PRS_SOMEIPServiceDiscoveryProtocol).
- IEEE 802.1AS-2020 (gPTP time synchronisation), IEEE 802.1Qbv (scheduled traffic, now in IEEE 802.1Q-2022) and IEEE 802.1Qav (credit-based shaper).
- IEEE 802.1AE-2018, *MAC Security (MACsec)*.
