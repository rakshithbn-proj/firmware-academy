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

## References

- ARINC Specification 653P1-5, *Avionics Application Software Standard Interface, Part 1: Required Services* (2019): partitions, schedules, ports and health monitoring.
- ARINC Specification 653P2, *Part 2: Extended Services*.
- RTCA DO-297 / EUROCAE ED-124, *Integrated Modular Avionics (IMA) Development Guidance and Certification Considerations* (2005), on robust partitioning.
