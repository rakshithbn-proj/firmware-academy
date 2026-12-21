## Why OTA is harder in a vehicle

Updating a phone means replacing one image on one device. Updating a vehicle means changing software on
many ECUs from different suppliers, over a link that may drop, on a machine whose failure can hurt people,
with a regulator watching. A good vehicle OTA system has to:

- deliver only genuine software, meant for this vehicle and these ECUs;
- install without disturbing a vehicle that is being driven, or else only when it is parked and safe;
- switch a set of ECUs to new versions that must work together, all or none;
- recover from a power loss, a failed write or a bad release without a workshop visit;
- record exactly which software every vehicle runs, for safety recalls and type approval.

## The pieces of an OTA system

| Component | Role |
|---|---|
| Backend | Holds releases, decides which vehicles get which campaign, signs metadata |
| Telematics unit (TCU) | Cellular link; downloads packages |
| Update master (often in the gateway or central computer) | Verifies metadata, orchestrates the campaign, distributes images to ECUs |
| Target ECUs | Verify and install their own image, report the result |
| HMI | Asks for the driver's consent, shows progress, explains restrictions |

The update master talks to target ECUs in one of two ways. ECUs with the storage and an update agent
receive images over Ethernet or CAN and install them themselves. Older or simpler ECUs are reprogrammed
by the update master acting as a diagnostic tester, running the same UDS sequence a workshop tool uses
(see the CAN bootloader lesson). The UDS route usually means the ECU cannot work while it is being
flashed, so the vehicle must be parked.

## A/B banks: installing while driving

The most useful feature an ECU can have for OTA is room for two copies of its software. Microcontrollers
with dual-bank flash, or larger ECUs with A/B partitions on eMMC or UFS, keep running from the active
copy while the new one is written to the other.

1. **Install**: write the inactive bank in the background, while the vehicle is driven. Read it back and
   check its hash.
2. **Activate**: at a safe moment, usually the next ignition cycle, tell the bootloader to start the
   other bank. This takes seconds, not minutes.
3. **Trial**: the new software runs, but only on probation. It must pass its self-tests and confirm
   itself within a limited number of boots.
4. **Confirm or roll back**: after confirmation the new bank becomes permanent. If it never confirms,
   the bootloader switches back to the old bank, which is still intact.

Single-bank ECUs can't do this. Their update needs a parked vehicle, enough battery charge for the whole
flash, and a bootloader that can always restart the transfer if the application is left half-written.

## Uptane: securing the update path

Signing an image proves who built it, but not that this vehicle should install it now. An attacker who
can replay old signed images could install a version with a known vulnerability (a rollback attack),
send the brake ECU's image to the wrong hardware variant, or hold back a security fix (a freeze attack).
**Uptane**, a framework built on The Update Framework (TUF) and published as an IEEE-ISTO standard,
was designed for these threats.

Uptane uses two repositories with different jobs and different keys:

- **Image repository**: lists every genuine image, with its length and hashes. Its signing keys are kept
  offline, so the backend's online servers can't forge an image.
- **Director repository**: decides what each vehicle should install, from the vehicle's reported
  software inventory. It signs per-vehicle instructions with online keys, because it works for each
  request.

Both use TUF's metadata roles: root (which keys are trusted for which role), targets (the images),
snapshot (which metadata versions belong together) and timestamp (proof the metadata is fresh). Expired
or older-version metadata is rejected, which defeats freeze and replay attacks on the metadata itself.

An ECU that does **full verification** checks the metadata chains from both repositories and installs an
image only if the Director's instruction matches the Image repository's entry. Stealing the Director's
online key then lets an attacker choose among genuine images, but not supply a new one. An ECU too small
to do that can use **partial verification**: it checks only the Director's targets metadata signature
and trusts the update master to have done the rest.

The targets metadata can also carry each image's hardware identifier and a release counter. A compact
version of the checks a target ECU makes before installing:

```c
struct target {                  /* one image entry from targets metadata */
    char     hw_id[16];          /* which ECU hardware the image is for */
    uint32_t length;
    uint8_t  sha256[32];
    uint32_t release;            /* release counter for anti-rollback */
};

enum check { CHECK_OK, CHECK_MISMATCH, CHECK_WRONG_HW, CHECK_BAD_IMAGE, CHECK_ROLLBACK };

/* The Director says what this ECU should install; the Image repository says
 * what a genuine image looks like. Both must agree, and the bytes received
 * must match them. */
enum check check_target(const struct target *director, const struct target *image_repo,
                        const char *my_hw_id, const uint8_t computed[32],
                        uint32_t received_len, uint32_t release_floor)
{
    if (director->length != image_repo->length ||
        memcmp(director->sha256, image_repo->sha256, 32) != 0)
        return CHECK_MISMATCH;
    if (strncmp(director->hw_id, my_hw_id, sizeof director->hw_id) != 0)
        return CHECK_WRONG_HW;
    if (received_len != director->length || memcmp(computed, director->sha256, 32) != 0)
        return CHECK_BAD_IMAGE;
    if (director->release < release_floor)
        return CHECK_ROLLBACK;
    return CHECK_OK;
}
```

This assumes the metadata signatures were already verified. The order of the checks matters little, but
none may be skipped: each one blocks a different attack.

After the campaign, each ECU signs a version report, and the update master sends the vehicle's combined
version manifest to the Director. That is how the backend knows what every vehicle runs, and the
Director uses it to plan the next update.

## Activation, trial and rollback

The A/B sequence as an ECU-side state machine:

```c
#define MAX_TRIAL_BOOTS 3

struct bank { uint32_t release; uint8_t valid; };

struct ecu {
    const char *name;
    struct bank bank[2];
    uint8_t  active;             /* bank the bootloader starts */
    uint8_t  trial;              /* 1 while the active bank is on probation */
    uint8_t  trial_boots;
    uint32_t release_floor;      /* anti-rollback floor (HSM monotonic counter) */
};

/* Write and verify the inactive bank; the running software is untouched. */
int ecu_install(struct ecu *e, uint32_t release, int write_ok)
{
    struct bank *b = &e->bank[!e->active];
    b->valid = 0;                /* invalidate first: a half-written bank must never boot */
    if (!write_ok)
        return -1;
    b->release = release;
    b->valid = 1;                /* set only after read-back and hash check */
    return 0;
}

void ecu_activate(struct ecu *e)
{
    e->active = !e->active;
    e->trial = 1;
    e->trial_boots = 0;
}

void ecu_rollback(struct ecu *e)
{
    e->active = !e->active;      /* the old bank is still intact */
    e->trial = 0;
}

/* Bootloader: a trial bank gets a limited number of boots to be confirmed. */
void ecu_boot(struct ecu *e)
{
    if (e->trial && ++e->trial_boots > MAX_TRIAL_BOOTS)
        ecu_rollback(e);
}

/* Application, after its self-test passed: make the new bank permanent.
 * Only now raise the anti-rollback floor, so a rollback stays possible
 * until the new software has proved itself. */
void ecu_confirm(struct ecu *e)
{
    e->trial = 0;
    if (e->bank[e->active].release > e->release_floor)
        e->release_floor = e->bank[e->active].release;
}
```

The last function holds a point that is easy to get wrong. **Anti-rollback** (refusing old, possibly
vulnerable releases) and **functional rollback** (going back to the previous release after a failed
update) pull in opposite directions. If the floor is raised when the new image is installed, the old bank
can no longer boot and a bad release leaves the ECU with nowhere to go. Raise it only on confirmation.

In a real ECU, `active`, `trial` and `trial_boots` live in flash or EEPROM, written so that a power loss
in the middle of an update leaves either the old state or the new one (for example two copies with
sequence numbers and CRCs). The boot counter is incremented *before* the application runs, so a version
that crashes during start-up still uses up its attempts.

## Updating a set of ECUs together

New features often need new software on several ECUs at once: a new gateway routing table, a brake
controller that sends a new signal, and an ADAS function that uses it. Mixing old and new versions may be
untested, or unsafe. The update master therefore treats the set as one transaction:

```c
enum campaign { CAMPAIGN_DONE, CAMPAIGN_ABORTED, CAMPAIGN_ROLLED_BACK };

/* A vehicle-level update: the new versions only work together, so the
 * ECUs switch together or not at all. */
enum campaign campaign_run(struct ecu *ecus, int n, const uint32_t *release,
                           const int *write_ok, int (*self_test)(const struct ecu *))
{
    for (int i = 0; i < n; i++)
        if (ecu_install(&ecus[i], release[i], write_ok[i]) != 0)
            return CAMPAIGN_ABORTED;     /* nothing activated yet: vehicle unchanged */

    for (int i = 0; i < n; i++)
        ecu_activate(&ecus[i]);
    for (int i = 0; i < n; i++)
        ecu_boot(&ecus[i]);

    for (int i = 0; i < n; i++) {
        if (!self_test(&ecus[i])) {
            for (int j = 0; j < n; j++)
                ecu_rollback(&ecus[j]);
            return CAMPAIGN_ROLLED_BACK;
        }
    }
    for (int i = 0; i < n; i++)
        ecu_confirm(&ecus[i]);
    return CAMPAIGN_DONE;
}
```

Installing everything before activating anything means a download or write failure costs nothing: the
vehicle still runs the old, consistent set, and the campaign can retry later. Only activation is
all-or-nothing, and rollback returns every ECU together. If a single-bank ECU is part of the set, it can't
roll back by switching banks. The update master must then keep the old image and reflash it, which is one
more reason to flash single-bank ECUs last.

## Preconditions and the driver

Before activation, and before any single-bank flash, the update master checks that it is safe to go on:
vehicle stationary and parked, ignition state as required, battery charge and voltage enough for the
whole operation, and no conflicting diagnostic session. The driver must give consent, and must be told
how long the vehicle will be unusable and what to do if something goes wrong. For an electric vehicle,
charging state matters too. If a precondition fails, the campaign waits; it doesn't push ahead.

## Regulation: UN R156

UN Regulation No. 156 sets type-approval requirements for software updates. A manufacturer needs a
certified **software update management system (SUMS)** covering processes: identifying which software
each vehicle type runs, assessing whether an update affects type-approved systems, checking
compatibility with each vehicle's configuration, protecting updates against manipulation, and keeping
records. Each type-approved system's software is identified by an **RXSWIN** (R series software
identification number), which an update must change when it affects that system. For OTA in particular,
the vehicle must be able to return to a working state (the previous version or a safe state) if an
update fails, must tell the user about it, must only update
when it is safe (with enough power), and must not be driven during an update that would make it unsafe.

UN R155 (cybersecurity management) is its companion. Together they made secure, recorded updates a legal
requirement for new vehicles in the markets that apply them, rather than a good practice.

## Common mistakes

- **Raising the anti-rollback counter at install time**, so a bad release can't be rolled back.
- **Marking a bank valid before its contents are verified**, or not invalidating it before writing, so a
  power cut leaves a half-written bank that looks bootable.
- **Confirming too early**, for example as soon as `main()` starts, before the communication and
  self-tests that prove the new version works in this vehicle.
- **Activating ECUs one by one as each finishes installing**, leaving the vehicle with a mixed set of
  versions if a later install fails.
- **Trusting the update master completely** in ECUs that could afford full verification, so one
  compromised gateway can install anything everywhere.
- **No record of what was installed**, so the backend's view of the fleet drifts from reality and
  recalls can't be targeted.

## References

- Uptane Alliance, *Uptane Standard for Design and Implementation*, version 2.1.0 (uptane.org).
- UNECE, *UN Regulation No. 156 — Software update and software update management system*.
- The Update Framework, *TUF Specification* (theupdateframework.io), which Uptane builds on.
- ISO 24089:2023, *Road vehicles — Software update engineering*.
