## Why ECUs have a security core

A modern vehicle has dozens of ECUs connected to each other and, through telematics, to the internet.
An attacker who can run code on one ECU, or inject frames on a bus, can try to reach the brakes or the
steering. Two defences start in the ECU itself: **secure boot**, so only genuine software runs, and
**message authentication**, so receivers can tell genuine frames from injected ones. Both need keys that
software on the main cores cannot read, which is what a **hardware security module (HSM)** provides.

## The automotive HSM

Automotive microcontrollers integrate an HSM: a separate security core with its own ROM, RAM and
firmware, crypto accelerators, a true random number generator, and protected key storage. The
application cores cannot read its memory; they ask it to perform operations on keys referred to by slot
number.

| HSM capability | Used for |
|---|---|
| AES engine with CMAC | SecOC message authentication, fast symmetric secure boot checks |
| Hash and public-key engines (SHA-2, ECDSA, RSA) | Verifying signed software and update packages |
| Key slots with usage restrictions | Keys usable only for one purpose (verify, not sign; MAC, not export) |
| True random number generator | Seeds for diagnostic security access, nonces, session keys |
| Monotonic counters | Anti-rollback and freshness values |
| Secure boot control | Verifying the application before or while it starts |

Two names you will meet: **SHE** (Secure Hardware Extension), an older, minimal specification with a
fixed set of AES-128 key slots and a defined key update protocol, and the **EVITA** project's full,
medium and light HSM classes, which describe how much capability an HSM offers. In AUTOSAR Classic,
software reaches the HSM through the crypto stack: the crypto service manager (Csm), crypto interface
(CryIf) and the vendor's crypto driver.

## Secure boot on an ECU

The principle is the chain of trust from the firmware signing lesson: verify before you trust. ECUs
add timing constraints, because many must be operational within tens of milliseconds of power-up.

- **Strict secure boot**: the HSM verifies the application (by signature or CMAC over the flash
  contents) before releasing the application core from reset. Strongest, but verification time adds to
  start-up time.
- **Parallel or authenticated boot**: the application starts at once, while the HSM verifies in the
  background. If verification fails, the HSM refuses to release keys (so the ECU cannot take part in
  authenticated communication), records the failure, and the ECU may be forced into a limited mode.
  This keeps start-up fast while still preventing a modified ECU from acting as a trusted node.
- **Symmetric checks after the first boot**: verifying a signature on every start-up is slow on small
  cores. Some designs verify the signature once after flashing, then store a CMAC of the image computed
  with an HSM-internal key and check that CMAC at each start-up.

## SecOC: authenticating CAN messages

CAN has no sender authentication: any node can send any identifier. **SecOC** (Secure Onboard
Communication, an AUTOSAR module) appends a **truncated MAC** and a **freshness value** to a PDU. The
MAC is computed with a symmetric key (AES-128 CMAC is typical) shared by the sender and the receivers of
that message, over the data ID, the payload and the full freshness value. Classic CAN frames are only 8
bytes, so both the MAC and the freshness value are truncated.

This implementation compiles and passes host tests; its CMAC is computed through OpenSSL as a stand-in
for the HSM, and matches the AES-CMAC test vector in RFC 4493 (example 2). The tests cover a valid
message, a replayed message, a gap of 199 lost messages, a corrupted payload and a frame checked with
the wrong data ID:

```c
/* Secured PDU on classic CAN: 4 data bytes | 1 byte truncated freshness | 3 bytes truncated MAC. */
#define DATA_LEN	4
#define FV_TX_BITS	8		/* low bits of the freshness value that are transmitted */
#define MAC_TX_BYTES	3		/* 24-bit truncated MAC */

struct secoc_rx {
	uint16_t data_id;
	uint32_t last_fv;		/* full freshness value of the last accepted message */
	unsigned int key_slot;
};

/* MAC input: data ID | payload | full freshness value (all big-endian). */
static int secoc_mac(unsigned int key_slot, uint16_t data_id, const uint8_t *data, uint32_t fv,
		     uint8_t mac[16])
{
	uint8_t in[2 + DATA_LEN + 4];

	in[0] = (uint8_t)(data_id >> 8);
	in[1] = (uint8_t)data_id;
	memcpy(&in[2], data, DATA_LEN);
	in[2 + DATA_LEN + 0] = (uint8_t)(fv >> 24);
	in[2 + DATA_LEN + 1] = (uint8_t)(fv >> 16);
	in[2 + DATA_LEN + 2] = (uint8_t)(fv >> 8);
	in[2 + DATA_LEN + 3] = (uint8_t)fv;
	return hsm_cmac(key_slot, in, sizeof(in), mac);
}

static int secoc_protect(unsigned int key_slot, uint16_t data_id, const uint8_t *data, uint32_t fv,
			 uint8_t pdu[8])
{
	uint8_t mac[16];

	if (secoc_mac(key_slot, data_id, data, fv, mac))
		return -1;
	memcpy(pdu, data, DATA_LEN);
	pdu[DATA_LEN] = (uint8_t)fv;			/* truncated freshness */
	memcpy(&pdu[DATA_LEN + 1], mac, MAC_TX_BYTES);	/* truncated MAC: most significant bytes */
	return 0;
}
```

```c
/* Rebuild the full freshness value: the smallest value above last_fv whose low bits match. */
static uint32_t secoc_rebuild_fv(uint32_t last_fv, uint8_t rx_low)
{
	uint32_t mask = (1u << FV_TX_BITS) - 1;
	uint32_t candidate = (last_fv & ~mask) | rx_low;

	if (candidate <= last_fv)
		candidate += mask + 1;			/* low bits wrapped since the last message */
	return candidate;
}

static bool secoc_verify(struct secoc_rx *rx, const uint8_t pdu[8])
{
	uint32_t fv = secoc_rebuild_fv(rx->last_fv, pdu[DATA_LEN]);
	uint8_t mac[16];

	if (secoc_mac(rx->key_slot, rx->data_id, pdu, fv, mac) ||
	    memcmp(mac, &pdu[DATA_LEN + 1], MAC_TX_BYTES) != 0)
		return false;				/* forged, corrupted, or replayed */
	rx->last_fv = fv;				/* accept: freshness only moves forward */
	return true;
}
```

How the pieces work together:

- **The freshness value** is a counter maintained by sender and receiver (or a synchronised time). It
  makes each message's MAC different even when the payload repeats, so recording and replaying a genuine
  frame fails: the receiver rebuilds a freshness value higher than the last accepted one, and the MAC no
  longer matches.
- **Only the low bits are transmitted.** The receiver rebuilds the full value as the smallest one above
  the last accepted value with matching low bits. If more messages are lost than the transmitted bits
  can represent (here 255), reconstruction picks the wrong value and verification fails; AUTOSAR's
  freshness value manager handles this with acceptance windows, retries with candidate values, and
  synchronisation messages that broadcast the full counter.
- **The truncated MAC** is a trade-off. Here 24 bits leave a 1 in 16.7 million chance of guessing a
  valid MAC per attempt. That is acceptable only because a successful guess buys one frame, failed
  checks are counted, and an intrusion detection system notices a flood of failures. Messages with more
  room (CAN FD, Ethernet) use longer MACs.
- **The data ID** is part of the MAC input, so a valid frame cannot be replayed under a different CAN
  identifier.
- **Not every message needs SecOC.** It costs bandwidth, CPU or HSM time and latency. A threat analysis
  (the ISO 21434 lesson) decides which signals need authentication: typically those that command
  actuators or affect safety.

## Key provisioning in production

Cryptography is only as good as key management, and keys must reach every ECU on the production line
without being exposed:

1. **Generate keys in the OEM's backend HSM.** Each ECU gets unique keys (for diagnostics, secure boot
   and key updates); SecOC keys are shared by the group of ECUs that exchange the protected messages.
2. **Inject them encrypted.** The factory station receives key update messages that are already
   encrypted and authenticated for the specific ECU (the SHE protocol's M1 to M5 messages are one
   standard example). The station never sees a key in plain form.
3. **Verify the update.** The ECU's HSM returns a proof (in SHE, the M4 and M5 messages) that the key was
   installed correctly; the station checks it and records the result against the vehicle
   identification number.
4. **Lock down.** Disable debug interfaces, set the HSM's production lifecycle state, and make
   diagnostic security access rely on per-ECU secrets rather than a shared algorithm.
5. **Plan for service.** A replacement ECU installed at a dealer needs its keys too, so the backend must
   provision keys to a specific vehicle securely, often by having the vehicle's key master ECU or an
   online connection distribute them.

## Common mistakes

- Keys stored in the application's flash "temporarily", where any memory dump reveals them.
- SecOC freshness counters that reset to zero at every ignition cycle, making old frames valid again.
- One SecOC key shared across all vehicles of a model, so extracting it from one car compromises all.
- Secure boot implemented, but debug ports left open in production.
- Seed-key security access using a fixed algorithm in every ECU of a model, so one reverse-engineered
  ECU unlocks all of them.

## References

- AUTOSAR, *Specification of Secure Onboard Communication* (AUTOSAR_SWS_SecureOnboardCommunication) and *Specification of Crypto Service Manager* (AUTOSAR_SWS_CryptoServiceManager).
- HIS (Herstellerinitiative Software), *SHE — Secure Hardware Extension Functional Specification*, version 1.1.
- EVITA project, Deliverable D3.2, *Secure On-board Architecture Specification* (2011), the origin of the full/medium/light HSM classes.
- NIST SP 800-193, *Platform Firmware Resiliency Guidelines* (2018), on root of trust and recovery.
