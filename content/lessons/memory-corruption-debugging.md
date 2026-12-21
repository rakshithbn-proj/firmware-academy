## The idea

Memory corruption is a bug where the **symptom appears far from the cause**. A buffer overrun in the
UART driver shows up minutes later as a nonsense gain value in the control loop, or as a HardFault in
code that is perfectly correct. Debugging it means working backwards from "who overwrote this?" to the
write that did it. The tools fall into three groups:

| Approach | Tools | Catches |
|---|---|---|
| **Catch the write in the act** | hardware watchpoints (DWT on Cortex-M, debug registers on x86/AArch64), MPU/MMU guard regions | wild writes to a known victim; stack overflow into a guard |
| **Detect it on the host** | AddressSanitizer, Valgrind, UBSan, static analysis | overflows, use-after-free, double free, uninitialised reads, in code that can run on a PC |
| **Detect it on the target** | stack painting, canaries, heap guard words, fault-status registers | overflow after the fact, with enough evidence to narrow it down |

## Why it matters

These are the bugs that survive testing and reach the field, because they depend on input sizes,
timing and memory layout. Interviewers at every firmware company ask "a variable gets corrupted at
random, how do you find out what is writing it?", and the expected answer starts with a hardware
watchpoint, not with print statements. In safety work, memory-safety evidence (static analysis, stack
analysis, MPU partitioning) is part of the certification argument.

## Signatures

| Symptom | Suspect |
|---|---|
| A global changes value with no code writing it | overrun of the variable *before* it in memory (check the map file) |
| HardFault with a nonsense PC or LR, or `INVSTATE` | corrupted return address: stack overflow or a stack buffer overrun |
| Crash in `malloc`/`free` itself | heap metadata corrupted earlier by an overrun or double free |
| Data "changes" after being freed and reallocated | use-after-free: a stale pointer writes into someone else's block |
| Corruption only with optimisation on, or only on one board | undefined behaviour (see [Undefined Behaviour, Strict Aliasing and Object Lifetime](/lessons/ub-aliasing-lifetime)), uninitialised memory, or layout-dependent overrun |
| Corruption correlates with DMA activity | DMA into freed or reused buffers, cache maintenance missing, wrong length register |

## Catch the writer with a hardware watchpoint

A firmware-style bug: the UART handler trusts a length byte from the wire.

```c
struct config { int mode; int gain; };
uint8_t rx_buf[16] = { 0 };                           /* the linker placed it just before g_config */
struct config g_config = { .mode = 1, .gain = 4 };

// Bug: trusts the length byte from the wire. A 24-byte frame overruns rx_buf.
void uart_frame(const uint8_t *frame) {
    uint8_t len = frame[0];
    memcpy(rx_buf, frame + 1, len);
}
```

Run on the host with the layout forced (`-fno-toplevel-reorder`), a 24-byte frame printed
`rx_buf 0x404050 g_config 0x404060` and then `mode=0 gain=0`: the configuration was silently
destroyed. The **map file** shows the same adjacency on a target. A hardware watchpoint finds the writer
in one run (real GDB session):

```text
(gdb) watch -l g_config.mode
Hardware watchpoint 2: -location g_config.mode
(gdb) continue

Hardware watchpoint 2: -location g_config.mode

Old value = 1
New value = 0
__memcpy_avx512_unaligned_erms () at ../sysdeps/x86_64/multiarch/memmove-vec-unaligned-erms.S:347
(gdb) bt 3
#0  __memcpy_avx512_unaligned_erms () at ../sysdeps/x86_64/multiarch/memmove-vec-unaligned-erms.S:347
#1  0x000000000040122c in uart_frame (frame=0x7fffffffb5e0 "\030") at corrupt.c:13
#2  0x0000000000401342 in main (argc=2, argv=0x7fffffffb738) at corrupt.c:34
```

`-location` watches the *address*, not the expression, so it keeps working outside the variable's scope.
On Cortex-M the same thing uses a DWT comparator: a J-Link/OpenOCD/pyOCD GDB server exposes it as a
hardware watchpoint. M3/M4 parts typically have four comparators, M0+ two. With no debugger attached
in the field, program a DWT comparator from firmware to raise a DebugMonitor exception and log the PC.
Watchpoints are cheap and do not change timing. A software watchpoint (single-stepping) does, so check
that GDB says **Hardware** watchpoint.

The fix is to validate untrusted lengths (`if (len > sizeof rx_buf) drop the frame`) and count the
drops, so that malformed input is visible.

**Background:** setting up watchpoints in GDB is covered in [SWD, JTAG and GDB](/lessons/swd-and-gdb#breakpoints-and-watchpoints), and decoding the fault status registers in [HardFault Analysis](/lessons/hardfault-analysis).

## Detect it on the host: sanitizers

Firmware logic (protocol parsers, filters, state machines) should build on a PC for unit tests. Then
AddressSanitizer catches the same bug immediately, at the faulting line:

```text
==8632==ERROR: AddressSanitizer: global-buffer-overflow on address 0x55570a16a330 ...
WRITE of size 24 at 0x55570a16a330 thread T0
    #0 ... in memcpy ...
    #1 ... in uart_frame .../corrupt.c:13
    #2 ... in main .../corrupt.c:34
0x55570a16a330 is located 0 bytes after global variable 'rx_buf' defined in 'corrupt.c:8:9' (0x55570a16a320) of size 16
```

Use-after-free, with the allocation and free stacks, which is the evidence you need:

```c
void use_after_free(void) {
    char *msg = malloc(32);
    strcpy(msg, "telemetry");
    free(msg);
    printf("%c\n", msg[0]);                          /* read after free */
}
```

```text
==8635==ERROR: AddressSanitizer: heap-use-after-free on address 0x503000000040 ...
READ of size 1 at 0x503000000040 thread T0
    #0 ... in use_after_free .../corrupt.c:20
0x503000000040 is located 0 bytes inside of 32-byte region [0x503000000040,0x503000000060)
freed by thread T0 here:
    #1 ... in use_after_free .../corrupt.c:19
previously allocated by thread T0 here:
```

Valgrind finds the same bug without recompiling, typically 10–50× slower: `Invalid read of size 1 at
use_after_free (corrupt.c:20) ... Address 0x4a7b040 is 0 bytes inside a block of size 32 free'd`.
ASan costs roughly 2× in time and more memory, and needs a rebuild. Use ASan in CI and Valgrind for
binaries you can't rebuild. And `-fstack-protector-strong` turns a stack overrun into an immediate
`*** stack smashing detected ***: terminated` instead of a corrupted return address.

**Limits.** Sanitizers only see code that runs on the host and with the inputs your tests give. They
don't model DMA, peripherals or the target's memory map. Fuzz the parsers (libFuzzer with ASan) to
reach unusual inputs.

## Detect it on the target

**Stack painting.** Fill every task stack with a pattern at creation, then measure how much was never
touched:

```c
#define STACK_PAINT 0xC5C5C5C5u

// Fill a task's stack with a known pattern at creation (stack grows down from top).
void stack_paint(uint32_t *base, size_t words) {
    for (size_t i = 0; i < words; i++) base[i] = STACK_PAINT;
}

// High-water mark: count untouched words from the bottom (lowest address) upwards.
// FreeRTOS's uxTaskGetStackHighWaterMark() works the same way.
size_t stack_unused_words(const uint32_t *base, size_t words) {
    size_t n = 0;
    while (n < words && base[n] == STACK_PAINT) n++;
    return n;
}
```

Log the high-water mark of every task during testing at worst-case load, and keep margin: often 25 %
or more, as a project rule. A high-water mark measures what happened, not the worst case. Static
stack analysis (`-fstack-usage` plus a call-graph tool, or a commercial analyser) bounds it, as long as
there is no recursion or function pointer it can't resolve.

**Guard regions.** Put an MPU region with no access permissions (32 bytes or more) at the bottom of
each stack, so an overflow faults immediately instead of corrupting the neighbour. FreeRTOS-MPU and
Zephyr's `CONFIG_HW_STACK_PROTECTION` do this. Armv8-M (Cortex-M23/M33/M55) has stack-limit registers,
`MSPLIM` and `PSPLIM`, that fault on overflow without spending an MPU region.

**Heap guards.** Put guard words around each allocation and check them on free, or periodically:

```c
// Returns 0 if intact, -1 if something wrote below the block, +1 if past its end.
int block_check(const struct block *b) {
    uint32_t tail;
    if (b->head != GUARD_HEAD) return -1;
    memcpy(&tail, b->payload + b->size, sizeof tail);
    return tail == GUARD_TAIL ? 0 : 1;
}
```

The tests write 21 bytes into a 20-byte block and check that `block_check` reports +1. Many
safety-critical projects avoid the problem entirely: no heap after initialisation (MISRA C:2012
Rule 21.3 forbids `malloc`/`free`), with static pools sized at design time.

**Fault registers.** On a Cortex-M fault, log the stacked frame (R0–R3, R12, LR, PC, xPSR) and the fault
status registers before resetting: CFSR at `0xE000ED28`, HFSR at `0xE000ED2C`, MMFAR at `0xE000ED34`
and BFAR at `0xE000ED38`. A tested decoder for the causes:

```c
static const struct { uint32_t bit; const char *name; } cfsr_bits[] = {
    { 1u << 0,  "IACCVIOL: MPU instruction access violation" },
    { 1u << 1,  "DACCVIOL: MPU data access violation (MMFAR valid if MMARVALID)" },
    { 1u << 4,  "MSTKERR: fault stacking on exception entry (stack overflow?)" },
    { 1u << 7,  "MMARVALID: MMFAR holds the faulting address" },
    { 1u << 8,  "IBUSERR: bus fault on instruction fetch" },
    { 1u << 9,  "PRECISERR: precise data bus error (BFAR valid if BFARVALID)" },
    { 1u << 10, "IMPRECISERR: imprecise data bus error (stacked PC is not the culprit)" },
    { 1u << 12, "STKERR: bus fault stacking on exception entry" },
    { 1u << 15, "BFARVALID: BFAR holds the faulting address" },
    { 1u << 16, "UNDEFINSTR: undefined instruction (corrupt PC or code?)" },
    { 1u << 17, "INVSTATE: invalid EPSR state (branch to an even address: Thumb bit clear)" },
    { 1u << 18, "INVPC: invalid EXC_RETURN on exception return" },
    { 1u << 19, "NOCP: coprocessor access with FPU disabled" },
    { 1u << 24, "UNALIGNED: unaligned access trap" },
    { 1u << 25, "DIVBYZERO: divide by zero trap" },
};
```

`INVSTATE` with a PC that points to data almost always means a corrupted function pointer or return
address. `IMPRECISERR` means the stacked PC is *after* the faulting store, because of the write buffer.
Setting `DISDEFWBUF` in ACTLR during debugging makes bus faults precise, at a performance cost.

## Debug this

*Scenario: a motor controller occasionally stops with a HardFault. The crash log shows
CFSR = 0x00020000 (INVSTATE), stacked PC = 0x20001A40 (an SRAM address), and LR = 0x2000xxxx. The fault
happens only when diagnostics run over CAN at the same time as a parameter download.*

Diagnosis: INVSTATE with a PC in SRAM means the CPU "returned" into data, so a return address on the
stack was overwritten. Two candidates: stack overflow, or a stack buffer overrun. Check the high-water
marks: the CAN diagnostics task shows 0 unused words, so its stack is fully used. Its handler
allocates a 256-byte response buffer as a local, and the parameter download adds nesting. Fixes: make
the buffer static (owned by the task), enlarge the stack with measured margin, and add an MPU guard
region (or PSPLIM on Armv8-M) so that the next overflow faults at the exact instruction. Add a test
combining both activities at maximum rate, and a stack analysis entry in the build.

## Interview answer

> **"A global variable gets corrupted at random. How do you find the cause?"**
> "First I check the map file to see what lives just before it, because an overrun of the neighbour is
> the most common cause. Then I set a hardware watchpoint on the variable's address, a DWT comparator
> on Cortex-M, so the core halts on the exact store, and the backtrace names the writer; it doesn't
> perturb timing. If it only happens in the field, I program the comparator from firmware to log the
> PC on hit. In parallel, I run the suspect logic on the host under AddressSanitizer and a fuzzer, and
> check stack high-water marks in case it's an overflow. Once found, I fix the root cause, typically
> an unvalidated length, add a test with the triggering input, and add a guard, like an MPU region or
> bounds check, so a recurrence fails loudly."

## References

- Arm, *Armv7-M Architecture Reference Manual* (DDI 0403): DWT comparators, fault status registers
  (CFSR, HFSR, MMFAR, BFAR), the exception stack frame.
- Arm, *Armv8-M Architecture Reference Manual* (DDI 0553): stack-limit registers MSPLIM and PSPLIM.
- Clang/GCC documentation: AddressSanitizer (`-fsanitize=address`); Valgrind Memcheck manual.
- GDB manual: "Setting Watchpoints" (hardware watchpoints, `watch -location`).
- FreeRTOS documentation: `uxTaskGetStackHighWaterMark()`, stack overflow checking, FreeRTOS-MPU;
  Zephyr documentation: "Thread stack protection".
- MISRA C:2012, Rule 21.3 (dynamic memory allocation).
