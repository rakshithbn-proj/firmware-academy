## A bus designed for fighters

MIL-STD-1553, first published by the US Department of Defense in 1973 and best known in its 1553B revision,
defines a serial data bus for military aircraft. It is still everywhere: fighters, helicopters, transport
aircraft, satellites, missiles, ground vehicles and the International Space Station. Its design goals were
determinism, fault tolerance and robustness in a harsh electrical environment, and it meets them with a
simple idea: one **bus controller** decides who speaks and when.

| Property | Value |
|---|---|
| Data rate | 1 Mbit/s |
| Encoding | Manchester II bi-phase, transformer-coupled |
| Word | 20 bit times: 3-bit sync, 16 data bits, odd parity |
| Terminals | Up to 31 remote terminals per bus |
| Medium | Twisted shielded pair, terminated at both ends |
| Redundancy | Usually two buses (A and B) |
| Access | Command/response: nothing transmits unless the bus controller asks |

## Roles

- **Bus controller (BC)**: the only terminal that starts transfers. It runs a schedule of messages,
  typically in major and minor frames repeating at fixed rates.
- **Remote terminals (RTs)**: subsystems (an inertial unit, a stores management system, a display) that
  respond to commands addressed to them. Each has a 5-bit address.
- **Bus monitor (BM)**: listens to all traffic without responding, for recording or test equipment.

Because only the BC initiates transfers, there are no collisions and no arbitration. The bus's timing is
fully determined by the BC's schedule, which makes worst-case latency easy to analyse.

## Words

Every transfer is made of 20-bit words. The first three bit times are a **sync** pattern that is not valid
Manchester data, so receivers can find word boundaries: a command or status word's sync is positive for 1.5
bit times then negative for 1.5; a data word's sync is the inverse. Then come 16 data bits, most significant
first, and an odd parity bit.

```c
/* Manchester II: 3-bit-time sync, 16 data bits, parity = 40 half-bit chips (+1/-1). */
void mil1553_encode(uint16_t w, int is_command_or_status, int8_t chips[40])
{
    int8_t s = is_command_or_status ? 1 : -1;  /* command/status sync starts positive */
    int n = 0;
    for (int i = 0; i < 3; i++) chips[n++] = s;
    for (int i = 0; i < 3; i++) chips[n++] = (int8_t)-s;
    for (int i = 15; i >= -1; i--) {
        unsigned bit = (i >= 0) ? (w >> i) & 1u : mil1553_parity(w);
        chips[n++] = bit ? 1 : -1;               /* one: positive then negative */
        chips[n++] = bit ? -1 : 1;
    }
}
```

Every data bit has a transition in the middle, which carries the clock and lets the receiver detect
invalid encodings. A decoder checks the sync, a mid-bit transition in every bit, the parity and the word
length, and rejects the word if any check fails.

There are three word types:

**Command word**, from the BC: which RT, which direction, which subaddress, how many data words.

```c
/* Command word fields (bit times 4..19, most significant first). */
#define CMD_RT(w)     (((w) >> 11) & 0x1Fu)
#define CMD_TX(w)     (((w) >> 10) & 0x1u)    /* 1: RT transmits */
#define CMD_SA(w)     (((w) >> 5) & 0x1Fu)    /* 0 or 31: mode code */
#define CMD_WC(w)     ((w) & 0x1Fu)           /* word count or mode code */

uint16_t mil1553_command(unsigned rt, unsigned transmit, unsigned subaddr, unsigned count)
{
    return (uint16_t)(((rt & 0x1Fu) << 11) | ((transmit & 1u) << 10) |
                      ((subaddr & 0x1Fu) << 5) | (count & 0x1Fu));   /* 32 words -> 0 */
}

unsigned mil1553_word_count(uint16_t cmd)
{
    unsigned wc = CMD_WC(cmd);
    return wc == 0 ? 32u : wc;
}

/* Odd parity over the 16 data bits: the parity bit makes the total number of ones odd. */
unsigned mil1553_parity(uint16_t w)
{
    unsigned ones = 0;
    for (int i = 0; i < 16; i++)
        ones += (w >> i) & 1u;
    return (ones & 1u) ? 0u : 1u;
}
```

A command telling RT 5 to transmit 4 words from subaddress 3 is `0x2C64`, which has six ones, so its parity
bit is 1. A word count field of 0 means 32 words. Subaddresses 0 and 31 mark a **mode code** instead of a
data transfer, and the word count field then holds the mode code: for example, transmit status word,
transmitter shutdown, reset remote terminal, or transmit built-in-test word. Address 31, where the system
uses it, is the broadcast address.

**Data word**: 16 bits of payload, with a data sync. What the bits mean is defined in the system's
interface control document (ICD), per RT and subaddress.

**Status word**, from the RT, sent in response to every valid command addressed to it: the RT's own address
and a set of flags.

```c
/* Status word bits */
#define ST_MESSAGE_ERROR   (1u << 10)
#define ST_INSTRUMENTATION (1u << 9)
#define ST_SERVICE_REQUEST (1u << 8)
#define ST_BROADCAST_RCVD  (1u << 4)
#define ST_BUSY            (1u << 3)
#define ST_SUBSYSTEM_FLAG  (1u << 2)
#define ST_DYN_BUS_ACCEPT  (1u << 1)
#define ST_TERMINAL_FLAG   (1u << 0)
```

## Message formats

| Transfer | Sequence on the bus |
|---|---|
| BC to RT | Command (receive), data words, then the RT's status |
| RT to BC | Command (transmit), the RT's status, then its data words |
| RT to RT | Receive command to RT A, transmit command to RT B, B's status and data, then A's status |
| Mode command | Command with subaddress 0 or 31; status, plus one data word for some mode codes |
| Broadcast | Command to address 31; receiving RTs don't respond, but set the broadcast-received bit |

An RT must begin its status response within a few microseconds of the end of the last word it received
(4 to 12 µs in 1553B). If no response arrives within the BC's timeout, the BC treats it as a failed
message.

## Handling the response

The BC checks every status word before trusting the transfer:

```c
enum rt_result { RT_OK, RT_NO_RESPONSE, RT_WRONG_ADDRESS, RT_MESSAGE_ERROR, RT_BUSY, RT_FLAGGED };

/* Bus controller's check of an RT's status word. */
enum rt_result mil1553_check_status(uint16_t cmd, int responded, uint16_t status)
{
    if (!responded)
        return RT_NO_RESPONSE;          /* retry, possibly on the other bus */
    if (CMD_RT(status) != CMD_RT(cmd))
        return RT_WRONG_ADDRESS;
    if (status & ST_MESSAGE_ERROR)
        return RT_MESSAGE_ERROR;        /* RT rejected our message: data not used */
    if (status & ST_BUSY)
        return RT_BUSY;                 /* RT couldn't move the data */
    if (status & (ST_SUBSYSTEM_FLAG | ST_TERMINAL_FLAG))
        return RT_FLAGGED;              /* data transferred, but report the fault */
    return RT_OK;
}
```

The **service request** bit is not an error: it asks the BC to schedule an extra transfer, for example
because the RT has an asynchronous event to report. A **message error** means the RT received a word that
failed validation (bad parity, wrong word count, invalid Manchester) and the BC must not assume its data
arrived. In practice, BCs retry a failed message a configured number of times, often switching to the other
bus, and record a fault if it keeps failing.

## Redundancy and the physical layer

Most systems use a **dual-redundant** bus: two independent cables (A and B), with every terminal connected to
both. The BC sends each message on one bus; on failure it retries on the other. An RT accepts commands on
either bus, and a new valid command on one bus overrides a message in progress on the other.

Terminals connect through **transformer-coupled stubs**: a coupler on the main bus with isolation
resistors and a transformer, so a short circuit inside one terminal doesn't take down the bus. The main bus
is terminated at both ends with resistors matching the cable's characteristic impedance; missing or wrong
terminations cause reflections that corrupt words, often only at some terminals.

## Firmware on 1553

Firmware rarely toggles Manchester bits itself. Dedicated protocol chips or FPGA cores handle encoding,
validation and response timing, and firmware works with their shared memory:

- **As BC**: build the message schedule (command blocks, data buffers, retry policy, bus selection),
  start each frame on time, and process results and status words.
- **As RT**: map subaddresses to buffers, update transmit data so the BC always reads a consistent set
  (double-buffering, so a transmission never mixes old and new words), consume received data, and handle
  mode codes.
- **Built-in test**: wraparound tests, monitoring of message error counts, and terminal flag reporting.

## Common mistakes

- **Torn data**: updating an RT transmit buffer while the BC is reading it, so a multi-word value mixes two
  samples.
- **Ignoring status flags**: using received data after a message error, or never reporting a subsystem
  flag.
- **Retrying forever on the same bus** instead of switching to the redundant bus and recording a fault.
- **Termination and stub problems**: long direct-coupled stubs or missing terminators that work on the
  bench and fail in the aircraft harness.
- **ICD mismatches**: the BC and RT disagree about scaling or word order for a subaddress.

## References

- MIL-STD-1553B, *Digital Time Division Command/Response Multiplex Data Bus* (with Notices 1–4).
- MIL-HDBK-1553A, *Multiplex Applications Handbook* (1988).
- SAE AS15531, *Digital Time Division Command/Response Multiplex Data Bus* (the commercial equivalent of MIL-STD-1553B).
