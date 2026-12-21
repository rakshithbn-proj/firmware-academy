## The idea

The instruction set is a contract. The **microarchitecture** is how a core keeps that contract quickly.
Three ideas explain most of the performance and many of the surprises:

1. **Pipelining**: overlap the fetch, decode, execute, memory and write-back of successive instructions.
2. **Prediction and speculation**: guess branch outcomes and run ahead rather than wait.
3. **Out-of-order (OoO) execution**: execute instructions when their inputs are ready, not in program
   order, then *retire* them in order so the result looks sequential.

| Core | Pipeline (per Arm's descriptions) | Why it is built that way |
|---|---|---|
| Cortex-M0+ | 2-stage, in-order | minimum area and power |
| Cortex-M4 | 3-stage, in-order | predictable timing for control loops |
| Cortex-M7 | 6-stage, in-order, dual-issue, with branch prediction | DSP throughput; caches and TCM |
| Cortex-R5/R52 | in-order, with TCMs | deterministic real-time with an MPU |
| Cortex-A53/A55 | in-order, dual-issue | efficient application core |
| Cortex-A7x/X, Neoverse | wide out-of-order | throughput; timing hard to bound |

## Why it matters

- **Performance**: a mispredicted branch or a cache miss costs more than dozens of arithmetic
  instructions. Knowing this lets you predict which version of a loop is faster, then measure it.
- **Real-time**: OoO execution, speculation and caches make worst-case execution time hard to bound.
  That is why safety controllers use Cortex-R/M cores with tightly coupled memory, and why the WCET
  lesson spends time on multicore interference.
- **Memory ordering**: store buffers and out-of-order loads are the hardware reason the memory model
  exists.
- **Security**: speculative execution leaves traces in the caches (Spectre).

## Pipeline hazards

| Hazard | Example | Resolution |
|---|---|---|
| Data (read-after-write) | `add r1, r2, r3` then `sub r4, r1, r5` | **forwarding** passes the result straight to the next instruction |
| Load-use | `ldr r1, [r0]` then `add r2, r1, #1` | a stall of one or more cycles; the compiler schedules independent work in between |
| Control | a branch whose outcome is unknown at fetch | **branch prediction**; on a miss, flush and refetch |
| Structural | two instructions need the one multiplier | stall, or duplicate the unit |

The deeper the pipeline, the more instructions are in flight when a branch resolves, and the more are
thrown away on a misprediction.

## Branch prediction: a measurement

Sum the bytes ≥ 128 in a 16 MiB array, with a data-dependent branch:

```c
uint64_t sum_branchy(const uint8_t *v, size_t n) {
    uint64_t sum = 0;
    for (size_t i = 0; i < n; i++)
        if (v[i] >= 128)          /* data-dependent branch */
            sum += v[i];
    return sum;
}
```

And without a branch, turning the condition into a mask:

```c
uint64_t sum_branchless(const uint8_t *v, size_t n) {
    uint64_t sum = 0;
    for (size_t i = 0; i < n; i++) {
        uint64_t mask = -(uint64_t)(v[i] >= 128);   /* all ones or all zeros */
        sum += v[i] & mask;
    }
    return sum;
}
```

Measured on a 2.3 GHz Xeon VM, built with `-O1 -fno-if-conversion -fno-tree-vectorize` to keep the branch
in the machine code:

```text
random  : branchy 66.3 ms  branchless 13.8 ms
sorted  : branchy 12.7 ms  branchless 13.5 ms
```

With random data the branch is unpredictable, and the branchy loop is about **5× slower**. Sorting the
same data makes the branch predictable (all "no", then all "yes"), and the difference disappears. The
arithmetic: (66.3 − 12.7) ms over 16.8 M elements, with about half of them mispredicted, is about 6.4 ns,
or **roughly 15 cycles per misprediction** on this core.

At plain `-O2`, GCC removed the branch itself (both versions ran in 9–15 ms). Compilers already do
if-conversion (`csel` on Arm, `cmov` on x86) and vectorisation. **Read the assembly before hand-optimising.**

Predictors combine a **branch target buffer** (where does this branch go?), a **direction predictor**
(history-based: taken or not?) and a **return stack** for function returns. Loop branches and
consistently biased branches predict almost perfectly. Branches on random data, and indirect calls with
many targets, do not.

## Out-of-order execution

An OoO core:

1. **Renames** architectural registers to a larger physical register file, removing false dependencies.
2. Puts instructions in **issue queues** and executes each one when its operands are ready.
3. Tracks everything in a **reorder buffer (ROB)** and **retires** in program order. Exceptions are taken
   at retirement, so they stay **precise**.
4. Buffers stores in a **store buffer** until retirement. Later loads can complete first, and can be
   forwarded data from older stores to the same address.

The store buffer is why a core can see its own store immediately while other cores see it later, and
why the store-buffering litmus test can return 0/0. Barriers and acquire/release instructions constrain
what the store buffer and the load pipeline may reorder.

Memory-level parallelism is the big win. An OoO core keeps many cache misses outstanding at once, so
independent loads overlap. A **pointer chase**, where each address depends on the previous load, defeats
it. That is why linked lists are slow and arrays are fast.

## Speculation and Spectre

The core executes past predicted branches before knowing whether it should. Wrong-path results are
discarded architecturally, but their **cache footprint is not**. Spectre variant 1 (bounds-check bypass):

```text
if (idx < len)          // predicted taken while idx is out of bounds
    y = table[secret[idx] * 64];   // speculatively loads a line chosen by the secret
```

The attacker then times accesses to `table` and recovers the secret from which line is cached. Linux
mitigates v1 with `array_index_nospec()` (`include/linux/nospec.h`). On arm64 it uses the `CSDB`
speculation barrier, `hint #20` in `arch/arm64/include/asm/barrier.h`. Other variants are handled by
branch-predictor hardening and firmware services (`Documentation/admin-guide/hw-vuln/spectre.rst`).
Firmware on a shared SoC must treat speculation as part of the threat model, for example for secure
monitors and hypervisors.

## Performance rules that follow

1. Make the common path predictable: sort or partition data, hoist invariant branches, and keep error
   checks in `unlikely()` paths.
2. Prefer arrays to pointer-linked structures in hot loops.
3. Break long dependency chains, for example with several accumulators in a reduction.
4. Use branchless code only where data is unpredictable, and only when measurement shows a gain. It always
   does the work of both sides.
5. For hard real time, prefer in-order cores, TCM and locked caches. Predictability beats average speed.

## Debug this

*A packet classifier on a Cortex-A72 runs at 9 Mpps in the lab and 4 Mpps in the field. The code and
build are identical. Lab traffic is a replayed capture of one flow. Field traffic is many flows with
mixed protocols.*

Diagnosis: the classifier's protocol switch and table lookups are branch- and cache-sensitive. One
replayed flow makes every branch predictable and keeps one hash bucket hot. Mixed traffic causes
mispredictions and misses. Confirm with PMU counters (branch-misses and cache-misses per packet, under
both traffic types, using `perf stat`). Then reduce unpredictable branches (a table-driven
classifier) and improve locality. The lab benchmark was wrong, not the code: benchmark with
representative traffic.

## Interview answer

> **"Why does sorting an array make this loop faster?"**
> "Because of branch prediction. With random data the `if` goes either way about half the time, so the
> predictor misses often. Each miss flushes the instructions fetched down the wrong path. On the VM I
> measured, that was about 15 cycles per miss and a 5× slowdown. Sorted, the branch is a long run of
> not-taken then taken, which predicts almost perfectly. The fixes are making the data predictable, or
> removing the branch with a conditional select or a mask. Modern compilers often do that themselves at
> -O2, so I'd check the assembly and measure branch-misses with perf before changing code."

## References

- J. Hennessy and D. Patterson, *Computer Architecture: A Quantitative Approach* (pipelining, ILP,
  speculation).
- Arm Cortex-M7, Cortex-A53 and Cortex-R52 Technical Reference Manuals (pipeline descriptions).
- P. Kocher et al., "Spectre Attacks: Exploiting Speculative Execution", IEEE S&P 2019.
- Linux kernel `include/linux/nospec.h`, `arch/arm64/include/asm/barrier.h`,
  `Documentation/admin-guide/hw-vuln/spectre.rst` (v6.17).
