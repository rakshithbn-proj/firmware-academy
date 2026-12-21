## What firmware security has to guarantee

Every microcontroller from the previous lesson runs code with great power: the security processor
holds keys, the power controller can drive voltages outside safe limits, the scheduler sees every
client's memory. If an attacker can run modified firmware on any of them, every protection above it is
gone. A secure design guarantees three things:

1. **Authenticity**: only firmware signed by the vendor (or the product owner) runs.
2. **Freshness**: an old, signed but vulnerable version cannot be reinstalled (**anti-rollback**).
3. **Evidence**: the device can prove to someone else which firmware it booted (**measured boot and
   attestation**).

Confidentiality (encrypting images) is sometimes added to protect intellectual property, but it does not
replace any of the three: an encrypted image without a valid signature must still be refused.

## The chain of trust

Trust starts in hardware that cannot be changed and is extended one stage at a time:

```text
Boot ROM (mask ROM, immutable)
  │  has the hash of the root public key(s) in OTP fuses
  ▼
First-stage firmware ── verified by the ROM: key hash matches fuses, signature valid, SVN allowed
  │
  ▼
Next stage (main firmware, other microcontrollers' images) ── verified by the stage before it
  │
  ▼
OS loader / host driver-loaded firmware ── verified before it is released from reset
```

- The **boot ROM** is the root: it is part of the silicon, so it cannot be modified, but bugs in it
  cannot be fixed either, which is why ROM code is kept small and reviewed intensely.
- **Public keys are not stored whole in fuses** (too many bits). The image carries its public key, and
  the ROM checks that the key's hash matches the hash programmed into **one-time programmable (OTP)
  fuses** at the factory.
- Several key slots with **revocation fuses** let a vendor retire a key that leaked without making all
  chips useless.
- For firmware the host driver loads into a GPU microcontroller, the driver only copies the image into
  place. The microcontroller's own boot ROM, or the security processor, verifies it before the core is
  allowed to run it. A compromised host can therefore deny service, but cannot run its own code there.

## Verifying an image

This model of the verification step compiles and passes host tests covering a good image, a rolled-back
image, a revoked key, a bad signature and an oversized header:

```c
struct fw_header {
	uint32_t magic;
	uint32_t svn;			/* security version: raised only for security fixes */
	uint32_t version;		/* ordinary release number, for humans and logs */
	uint32_t payload_size;
	uint32_t key_index;		/* which of the root keys signed it */
	uint8_t signature[96];		/* e.g. ECDSA P-384 over header (minus signature) + payload */
};

#define FW_MAGIC	0x46574831u
#define MAX_PAYLOAD	(256u * 1024)
#define NUM_KEYS	4

/* Fuses form a thermometer code: n blown fuses mean "minimum security version n". */
static unsigned int min_svn(void)
{
	return (unsigned int)__builtin_popcountll(otp_svn_fuses);
}

enum verdict { BOOT_OK, BAD_HEADER, KEY_REVOKED, BAD_SIGNATURE, ROLLED_BACK };

/* Runs on an image already copied into internal SRAM, so it cannot change after the check. */
static enum verdict fw_verify(const struct fw_header *h, const uint8_t *payload)
{
	if (h->magic != FW_MAGIC || h->payload_size > MAX_PAYLOAD || h->key_index >= NUM_KEYS)
		return BAD_HEADER;
	if (otp_key_revoked & (1u << h->key_index))
		return KEY_REVOKED;
	if (!verify_signature(h, offsetof(struct fw_header, signature), h->signature, h->key_index) ||
	    !verify_signature(payload, h->payload_size, h->signature, h->key_index))
		return BAD_SIGNATURE;
	if (h->svn < min_svn())
		return ROLLED_BACK;		/* validly signed, but older than allowed */
	return BOOT_OK;
}
```

Details that decide whether this is secure:

- **Verify where the code will run from.** The image is copied into internal SRAM first and verified
  there. Verifying in external DRAM or flash and then executing from it leaves a window in which an
  attacker with physical access can swap the contents (a time-of-check to time-of-use attack).
- **Sanity-check the header before trusting any field.** `payload_size` and `key_index` come from the
  attacker-controlled image; bound them before using them to index or copy.
- **Sign the header too**, including the SVN, or an attacker could take a signed old image and edit its
  version field.
- **Fail closed.** Every error path refuses to boot that image: the device falls back to another image
  slot or a recovery mode, never "boots anyway" with a warning.
- Glitching attacks (voltage or clock faults injected to skip a branch) are a real threat for devices in
  attackers' hands. Hardened ROMs check results twice, use values other than 0/1 for success, and add
  random delays.

## Anti-rollback with fuses or counters

A signature proves an image came from the vendor, not that it is current. If version 3 had a
vulnerability fixed in version 4, an attacker would simply reinstall version 3, which is still validly
signed. **Anti-rollback** stores a minimum acceptable **security version number (SVN)** in storage that
can only increase:

| Storage | How it only increases | Notes |
|---|---|---|
| OTP fuses | A blown fuse cannot be restored | Few bits (tens), so the SVN is raised only for security fixes |
| Replay-protected memory (eMMC RPMB, UFS RPMB) | Authenticated writes with a write counter | Plenty of space; needs a key shared with the storage device |
| TPM or secure element NV counters | Monotonic counter command | Off-chip, so the link must be protected |

With fuses, the SVN is usually a **thermometer code**: blowing one more fuse raises the minimum by one.
The commit step runs only after the new image has proved itself:

```c
/* Called only after the new image has booted and passed its health checks. */
static void fw_commit_svn(const struct fw_header *h)
{
	uint64_t want;

	if (h->svn <= min_svn() || h->svn > 64)
		return;				/* nothing to raise (or out of fuses) */
	want = h->svn == 64 ? ~0ull : (1ull << h->svn) - 1;	/* lowest svn bits set */
	otp_blow(want & ~otp_svn_fuses);	/* blow only the fuses not yet blown */
}
```

- **SVN is not the release number.** A product with 64 fuses can raise its SVN 64 times in its life, so
  ordinary releases keep the same SVN and only security-relevant fixes increase it. The header carries
  both numbers.
- **Commit after a successful boot**, not when the update is written. If the new image fails its health
  checks, the device must still be allowed to fall back to the previous image, which has the old SVN.
  Raising the minimum first would turn a bad update into a brick.
- **Idempotent and monotonic.** Committing twice changes nothing; committing an older image never
  lowers the minimum, as the fuses enforce anyway.
- Fuses are slow to program and need a programming voltage; some chips can only blow them in specific
  conditions, so the commit step must cope with being retried on the next boot.

## Measured boot: recording what ran

Secure boot **enforces** a policy on the device. **Measured boot** **records** what actually ran, so that
someone else can decide whether to trust it. Each stage, before running the next, computes the next
stage's hash and **extends** a register with it:

```text
PCR_new = H(PCR_old || H(next_stage))
```

The register (a **Platform Configuration Register**, PCR, in a TPM) cannot be written directly, only
extended, so its final value depends on every measurement and their order. This script reproduces the
calculation for three boot stages (its result was checked against the same computation in Python):

```sh
hex2bin() { printf "$(printf '%s' "$1" | sed 's/../\\x&/g')"; }

pcr=$(printf '%064d' 0)                          # a PCR starts as 32 zero bytes
for f in bl2.bin bl31.bin u-boot.bin; do         # in boot order
  d=$(sha256sum "$f" | cut -d' ' -f1)             # measure the component...
  pcr=$(hex2bin "$pcr$d" | sha256sum | cut -d' ' -f1)   # ...and extend: H(pcr || digest)
done
echo "$pcr"
```

Changing one byte in any stage, or swapping two stages, gives a completely different final value. A
log of the individual measurements (the event log) lets a verifier replay the extends and see which
component differs from what it expected.

The measurements go into a **TPM** (discrete chip, or firmware TPM running in a trusted execution
environment). Smaller devices often use **DICE** (Device Identifier Composition Engine, a Trusted
Computing Group specification) instead: each layer derives the next layer's secret from its own secret
and the next layer's hash, so the keys a device can use change whenever its firmware changes.

## Attestation: proving it to someone else

Measurements are only useful if a remote party can trust the report:

1. The device has an **attestation key** whose public half is certified as belonging to genuine
   hardware (a certificate chain from the vendor, created at manufacturing).
2. A verifier sends a fresh random **nonce**.
3. The device returns a **quote**: its PCR values (or DICE certificate chain) and the nonce, signed with
   the attestation key. The nonce proves the quote is fresh rather than replayed.
4. The verifier checks the signature and certificate chain, replays the event log against the PCRs,
   and compares the measurements with known-good values.
5. Only then does it release something valuable: network access, a disk-encryption key, credentials,
   or a workload to run in a data centre.

Data-centre GPUs use this so that a customer can verify the firmware of the GPU running their
confidential workload before sending it any data.

## Production checklist

- Root key hash and key revocation fuses programmed and **locked** at manufacturing.
- Debug ports (JTAG, SWD) disabled or protected by authenticated debug in production parts.
- Signing keys kept in a hardware security module, with a documented process for who can sign what.
- A tested **key rotation and revocation** plan before the first key needs revoking.
- A recovery path for a failed update that still requires signed images.
- The SVN policy written down: which fixes raise it, and how many fuses remain.

## References

- NIST SP 800-193, *Platform Firmware Resiliency Guidelines* (2018).
- Trusted Computing Group, *Hardware Requirements for a Device Identifier Composition Engine (DICE)*, and *TPM 2.0 Library Specification* (PCRs and measured boot).
- DMTF DSP0274, *Security Protocol and Data Model (SPDM) Specification* (device attestation).
