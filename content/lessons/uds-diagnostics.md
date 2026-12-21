## UDS in one paragraph

**Unified Diagnostic Services** (ISO 14229) is the request/response protocol a workshop tester, an
end-of-line station or an OTA master uses to talk to an ECU: read data, run routines, read fault memory,
reprogram. It runs over a transport layer: ISO-TP on CAN (ISO 15765-2) or **DoIP** over Ethernet
(ISO 13400).

## Message format

A request starts with a **service ID (SID)**, often followed by a sub-function and parameters:

```
Request:   22 F1 90          ReadDataByIdentifier, DID 0xF190 (VIN)
Positive:  62 F1 90 57 30 4C …   SID + 0x40, echo DID, data
Negative:  7F 22 31          0x7F, the SID, NRC 0x31 requestOutOfRange
```

- A **positive response** uses `SID + 0x40`.
- A **negative response** is `7F <SID> <NRC>`. Common NRCs:
  - `0x13` incorrect message length;
  - `0x22` conditions not correct (for example the vehicle is moving);
  - `0x31` request out of range;
  - `0x33` security access denied;
  - `0x35` invalid key;
  - `0x7F` service not supported in the active session;
  - `0x78` **response pending**, which means "I'm working on it, keep waiting".
- Setting the **suppress-positive-response bit** (0x80 in the sub-function byte) skips the
  positive reply.

## Services you will implement

| SID | Service | Notes |
|---|---|---|
| `0x10` | DiagnosticSessionControl | `01` default, `02` programming, `03` extended |
| `0x11` | ECUReset | `01` hard reset |
| `0x27` | SecurityAccess | odd sub-function = request seed, even = send key |
| `0x22` / `0x2E` | Read / WriteDataByIdentifier | 16-bit DIDs (e.g. `F190` VIN, `F18C` serial) |
| `0x31` | RoutineControl | `01` start, `02` stop, `03` request results (e.g. erase memory, self-test) |
| `0x19` / `0x14` | ReadDTCInformation / ClearDiagnosticInformation | fault memory |
| `0x34`/`0x36`/`0x37` | RequestDownload / TransferData / RequestTransferExit | flashing |
| `0x3E` | TesterPresent | keeps a non-default session alive |
| `0x28`, `0x85` | CommunicationControl, ControlDTCSetting | quiet the network during flashing |

## Sessions and timing

The ECU starts in the **default session**, where only harmless services are allowed. Writing data or
running routines usually needs the **extended** session. Flashing needs the **programming** session,
often handled by the bootloader. A non-default session falls back to default when the **S3 timer**
(typically 5 s) expires without traffic, which is why testers send `3E 80`.

Response timing is negotiated: **P2** (initial response, for example 50 ms) and **P2\*** (after an
`0x78` response pending, for example 5 s). Long operations such as erasing flash must send `0x78`
instead of blocking silently.

## Security access

`0x27` implements a challenge/response:

```
→ 27 01            request seed (level 1)
← 67 01 3A 9C 11 F2    seed
→ 27 02 <key>      key = f(seed, secret)
← 67 02            unlocked
```

Rules a good implementation follows:

- Use a fresh random seed each time; return an all-zero seed if already unlocked.
- Limit failed attempts (NRC `0x36` exceeded number of attempts), then enforce a delay (NRC `0x37`
  required time delay not expired), and persist that delay across resets.
- Don't use a secret algorithm shared across the whole fleet. Modern vehicles use **0x29
  Authentication** (certificate-based, ISO 14229:2020) or per-ECU keys held in an HSM.

## DTCs and freeze frames

A **DTC** is a 3-byte code plus a **status byte** whose bits record its history:

| Bit | Meaning |
|---|---|
| 0 | testFailed (failing right now) |
| 1 | testFailedThisOperationCycle |
| 2 | pendingDTC |
| 3 | confirmedDTC (failed enough cycles to be stored) |
| 4 | testNotCompletedSinceLastClear |
| 5 | testFailedSinceLastClear |
| 6 | testNotCompletedThisOperationCycle |
| 7 | warningIndicatorRequested (lamp on) |

When a DTC is confirmed, the ECU stores a **snapshot record** (freeze frame): the conditions at the moment
of failure, such as voltage, speed, temperature and a timestamp. It can also store **extended data**
(occurrence counter, aging counter). A tester reads these with `19 04` and `19 06`. Debouncing (counter-
or time-based) prevents a single glitch from setting a DTC. Aging clears a DTC after enough fault-free
cycles.

## Implementation tips

- Validate the message length and the session/security preconditions **before** parsing parameters, and
  return the correct NRC. Testers rely on them.
- Keep the DID table and the routine table data-driven (generated from the diagnostic description,
  ODX/CDD), not as hand-written `switch` sprawl.
- Persist the DTC memory with wear-aware NVM writes; never block the main loop on a flash write.

## References

- ISO 14229-1:2020, *Road vehicles — Unified diagnostic services (UDS) — Part 1: Application layer*.
- ISO 14229-3:2022, *Unified diagnostic services on CAN implementation (UDSonCAN)*, and ISO 14229-2 (session layer services and timing).
- ISO 22901-1:2008, *Road vehicles — Open diagnostic data exchange (ODX)*, also published as ASAM MCD-2 D.
- AUTOSAR, *Specification of Diagnostic Communication Manager* (AUTOSAR_SWS_DiagnosticCommunicationManager) and *Specification of Diagnostic Event Manager* (AUTOSAR_SWS_DiagnosticEventManager).
