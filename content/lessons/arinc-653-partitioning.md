## The problem partitioning solves

**Integrated Modular Avionics (IMA)** puts many functions, each possibly at a different Design
Assurance Level, onto one shared computer. Certification then needs proof that a failure in one function
cannot affect another. Otherwise everything would have to meet the highest DAL. **ARINC 653** defines
an OS interface (APEX) and execution model that provides that proof through **robust partitioning**.

## Spatial partitioning

Each **partition** gets its own memory regions, enforced by the MMU/MPU and configured statically:

- A partition can't read or write another partition's memory, or the kernel's.
- Devices are assigned to partitions; DMA must be constrained (IOMMU) or the guarantee is void.
- All allocation happens at initialisation. In normal mode a partition can't create new memory
  regions, processes or ports.

## Temporal partitioning

Time is divided into a fixed, repeating **major frame** (MAF). Within it, each partition owns one or more
**partition windows**, each with a fixed offset and duration:

```
| P1 (flight ctl) 10 ms | P2 (nav) 5 ms | P1 10 ms | P3 (maint) 3 ms | spare 2 ms |
|<──────────────────────────── major frame 30 ms ───────────────────────────────>|
```

- The OS switches partitions at window boundaries **no matter what the running partition is doing**: a
  partition stuck in a loop only wastes its own time.
- Inside a window, the partition's **processes** (threads) are scheduled by priority, preemptively.
- A partition's period and duration requirements come from its rate (for example a 50 Hz control law
  needs a window every 20 ms) and its WCET with margin.
- Caches, shared buses and multicore interference make "time isolation" hard in practice. That is
  why WCET analysis and multicore guidance (CAST-32A / AMC 20-193) matter.

### Designing and checking a major frame

A worked schedule for three partitions: flight control at 50 Hz needing 6 ms per period (its WCET
with margin), navigation at 25 Hz needing 8 ms, and maintenance needing 3 ms every 40 ms. The major
frame is the least common multiple of the periods, 40 ms. Flight control needs a window in **each**
20 ms half, not just 12 ms somewhere in the frame. Integrators check this with tools; the check itself
fits in a page. Compiled with GCC and run on the host (with AddressSanitizer and UBSan):

```c
/* Check an ARINC 653-style major frame: windows inside the frame, no overlaps, and each
 * partition receiving its budget in every one of its periods. */
#include <stdio.h>

typedef struct { int part; int offset_us; int dur_us; } window;
typedef struct { const char *name; int period_us; int budget_us; } partition;

static const partition parts[] = {
    { "P1 flight control", 20000, 6000 },   /* 50 Hz, WCET 6 ms with margin */
    { "P2 navigation",     40000, 8000 },   /* 25 Hz                         */
    { "P3 maintenance",    40000, 3000 },
};
#define MAF_US 40000                         /* LCM of the periods */
static const window win[] = {                /* sorted by offset */
    { 0,     0, 8000 }, { 1,  8000, 10000 },
    { 0, 20000, 8000 }, { 2, 28000,  4000 },
};
#define NP (int)(sizeof parts / sizeof parts[0])
#define NW (int)(sizeof win / sizeof win[0])

int main(void)
{
    int errors = 0, used = 0;
    for (int i = 0; i < NW; i++) {
        int end = win[i].offset_us + win[i].dur_us;
        if (end > MAF_US) { printf("window %d runs past the frame\n", i); errors++; }
        if (i + 1 < NW && end > win[i + 1].offset_us) { printf("windows %d and %d overlap\n", i, i + 1); errors++; }
        used += win[i].dur_us;
    }
    for (int p = 0; p < NP; p++)
        for (int start = 0; start < MAF_US; start += parts[p].period_us) {
            int got = 0;
            for (int i = 0; i < NW; i++)
                if (win[i].part == p && win[i].offset_us >= start &&
                    win[i].offset_us + win[i].dur_us <= start + parts[p].period_us)
                    got += win[i].dur_us;
            printf("%-18s period at %5d us: %5d us of %5d us needed %s\n", parts[p].name, start,
                   got, parts[p].budget_us, got >= parts[p].budget_us ? "ok" : "SHORT");
            if (got < parts[p].budget_us) errors++;
        }
    printf("frame use %d of %d us (%d%%), %d error(s)\n", used, MAF_US, used * 100 / MAF_US, errors);
    return errors != 0;
}
```

```text
P1 flight control  period at     0 us:  8000 us of  6000 us needed ok
P1 flight control  period at 20000 us:  8000 us of  6000 us needed ok
P2 navigation      period at     0 us: 10000 us of  8000 us needed ok
P3 maintenance     period at     0 us:  4000 us of  3000 us needed ok
frame use 30000 of 40000 us (75%), 0 error(s)
```

The 10 ms of spare time is deliberate: it absorbs partition-switch overhead (saving context,
reprogramming the MMU, and on some systems flushing caches so one partition cannot change another's
timing), and it leaves room for growth without redesigning the frame. A real tool also checks the
switch overhead per window and the jitter each partition can tolerate.

## Inter-partition communication: APEX ports

Partitions talk only through **ports** connected by **channels** defined in the configuration, never
through shared variables:

| Port type | Semantics | Typical use | Key calls |
|---|---|---|---|
| **Sampling** | holds the latest message; a read returns it with a **validity** flag based on its refresh period | periodic data: attitude, airspeed | `WRITE_SAMPLING_MESSAGE`, `READ_SAMPLING_MESSAGE` |
| **Queuing** | FIFO of messages with fixed maximum count and size; nothing is lost unless the queue is full | events, commands, logs | `SEND_QUEUING_MESSAGE`, `RECEIVE_QUEUING_MESSAGE` (with timeouts) |

```c
/* Read the latest air data; reject stale values */
READ_SAMPLING_MESSAGE(air_data_port, (MESSAGE_ADDR_TYPE)&msg, &len, &validity, &rc);
if (rc == NO_ERROR && validity == VALID) {
    use(msg.airspeed);
} else {
    enter_degraded_mode();
}
```

Validity is computed from the message's **age** against the port's configured refresh period. If
flight control writes air data once per 20 ms window and navigation reads it at the start of its own
window, the age at the read depends on where the two windows sit in the frame and on whether the
producer completed its last write. So the refresh period is a design parameter derived from the
consumer's requirement ("airspeed may be at most 30 ms old"), not a copy of the producer's rate.

Within a partition, processes use the usual primitives: buffers, blackboards, semaphores and events.

## Health monitoring

The **Health Monitor (HM)** handles errors according to tables in the configuration, at three levels:

- **Process level**: for example a deadline miss or a numeric error. The partition's own error-handler
  process decides (restart the process, log it, stop it).
- **Partition level**: for example a memory violation. Configured actions include `IGNORE`, `COLD_START`,
  `WARM_START` and `IDLE`.
- **Module level**: for example a hardware fault or configuration error. Reset or shut down the module.

Partition modes are `COLD_START`, `WARM_START`, `NORMAL` and `IDLE`. A partition creates its
processes and ports during start-up, then calls `SET_PARTITION_MODE(NORMAL)`.

## Configuration is the design

Everything (partitions, memory, windows, ports, channels, HM tables) lives in a configuration file (XML
in ARINC 653 Part 1). Integrators own it, it is verified like code, and changing one partition's
window is a system-level change. This static design is what makes the system analysable and
certifiable.

## Debug this

> After a new feature is added to the flight-control partition, the navigation partition occasionally
> drops into degraded mode because its air-data sampling port reads `INVALID`. Navigation itself has
> not changed, and the health monitor shows no error in navigation.

1. **Temporal partitioning worked: that is the clue.** Flight control cannot steal navigation's time,
   so navigation runs on schedule. What changed is the **data** it receives.
2. **Correlate with the health-monitor log.** Flight control shows occasional process deadline misses,
   configured as "log and continue", at the same frames where navigation sees `INVALID`. The new
   feature sometimes pushes the flight-control process past the end of its first window, so the air-data
   write for that half of the frame never happens.
3. **Work out the age.** The port's refresh period is 15 ms (someone chose "50 Hz plus margin"). With
   the write in the first window missing, the newest message is the one from the previous frame's second
   window, written at about 28 ms, so at navigation's read at 8 ms into the next frame it is about 20 ms
   old. One missed write is enough to exceed 15 ms.
4. **Fix the causes, in order.** Re-measure flight control's WCET with the new feature and resize its
   windows, or move the optional work after the air-data write in the process. Then derive the refresh
   period from navigation's requirement (how old may airspeed be?) and record it as a configuration
   requirement. Navigation's degraded mode did exactly what it should: it is the safety net, not the bug.

## Interview answer

> **"What does ARINC 653 give you, and how would you configure a partitioned system?"**
>
> It provides robust partitioning, so applications of different DALs can share one processor and be
> certified separately. Spatially, each partition has fixed memory regions enforced by the MMU, and
> devices and DMA are assigned statically. Temporally, a fixed major frame gives each partition windows
> at fixed offsets, and the OS switches at the boundaries whatever the partition is doing. Partitions
> communicate only through configured sampling and queuing ports, and a health monitor handles errors
> at process, partition and module level according to configured tables. Configuration is the design:
> I size windows from each partition's rate and WCET, check that every period receives its budget,
> leave spare time for switch overhead and growth, and derive port refresh periods from the consumers'
> requirements. The hard part in practice is multicore interference, which is why CAST-32A / AMC 20-193
> exist.


## References

- ARINC Specification 653P1-5, *Avionics Application Software Standard Interface, Part 1: Required Services* (2019): partitions, schedules, ports and health monitoring.
- ARINC Specification 653P2, *Part 2: Extended Services*.
- RTCA DO-297 / EUROCAE ED-124, *Integrated Modular Avionics (IMA) Development Guidance and Certification Considerations* (2005), on robust partitioning.