import type { QuizQuestion } from "../../schema";

export const gpuSemiconductorQuizzes: Record<string, QuizQuestion[]> = {
  "gpu-architecture-overview": [
    {
      question: "Threads in one warp take different sides of an if/else. What happens on a SIMT GPU?",
      choices: [
        "Each thread runs its branch in parallel at full speed",
        "Both paths execute one after the other with inactive lanes masked, wasting throughput",
        "The GPU raises an exception",
        "The warp is split across two shader cores",
      ],
      answerIndex: 1,
      explanation: "A warp issues one instruction for all lanes; divergent paths are serialised with masking.",
    },
    {
      question: "How do GPUs mainly hide long memory latency?",
      choices: [
        "Very large out-of-order windows per thread",
        "Keeping many warps resident and switching to a ready one each cycle",
        "Running at a higher clock than CPUs",
        "Prefetching the entire framebuffer into L1",
      ],
      answerIndex: 1,
      explanation: "Massive multithreading lets the scheduler issue from another warp while some wait on memory.",
    },
    {
      question: "Which resource limits occupancy (resident warps per core)?",
      choices: ["Registers per thread and shared memory per block", "The PCIe link width", "The size of the display", "The number of video engines"],
      answerIndex: 0,
      explanation: "Each resident warp needs registers and shared memory; when they run out, fewer warps fit.",
    },
    {
      question: "Which job typically belongs to firmware on a GPU's embedded microcontrollers?",
      choices: [
        "Compiling shaders",
        "Fetching commands from ring buffers, scheduling engines, power management and secure boot",
        "Rendering web pages",
        "Running the operating system's window manager",
      ],
      answerIndex: 1,
      explanation: "Command processors, power controllers and security processors all run firmware loaded and authenticated at boot.",
    },
    {
      question: "How does the host driver usually communicate with GPU firmware?",
      choices: ["Over a UART console", "Through mailboxes, doorbell registers and shared-memory queues", "Through the shader cores", "Only at boot via fuses"],
      answerIndex: 1,
      explanation: "Doorbells signal new work, and mailboxes plus shared-memory queues carry commands, replies and telemetry.",
    },
  ],
  "power-thermal-management": [
    {
      question: "Why is lowering voltage the strongest lever for dynamic power?",
      choices: ["Dynamic power is proportional to V²", "Voltage controls the fan speed", "Leakage stops entirely at low voltage", "Frequency doesn't affect power"],
      answerIndex: 0,
      explanation: "P_dyn ≈ α·C·V²·f; halving V cuts dynamic power by about 4× (at a frequency the lower voltage supports).",
    },
    {
      question: "What is the safe order when raising performance to a higher operating point?",
      choices: [
        "Raise frequency, then voltage",
        "Raise voltage, wait for it to settle, then raise frequency",
        "Change both in the same register write",
        "Lower voltage first",
      ],
      answerIndex: 1,
      explanation: "Logic must never run faster than its voltage supports; going down is the reverse (frequency first).",
    },
    {
      question: "When does power gating a block save energy?",
      choices: [
        "Always, even for a microsecond of idle time",
        "When the idle period exceeds the break-even time that recoups the entry/exit energy",
        "Only when the temperature is above the limit",
        "Never: clock gating is always better",
      ],
      answerIndex: 1,
      explanation: "Saving state, powering up and restoring cost energy and time; short idle periods can cost more than they save.",
    },
    {
      question: "A thermal sensor starts reading implausible values. What should the firmware do?",
      choices: [
        "Ignore the sensor and keep the current clocks",
        "Treat it as hot and drop to a conservative operating point, and flag the fault",
        "Disable the hardware thermal trip",
        "Raise the fan speed to zero to save power",
      ],
      answerIndex: 1,
      explanation: "Fail safe: an untrustworthy sensor must not be allowed to permit overheating.",
    },
    {
      question: "Why keep an independent hardware thermal trip when firmware already controls temperature?",
      choices: [
        "Regulations require two fans",
        "It protects the silicon even if the firmware hangs, crashes or is misconfigured",
        "It makes DVFS faster",
        "It reduces leakage",
      ],
      answerIndex: 1,
      explanation: "Defence in depth: the last line of protection must not depend on software working.",
    },
  ],
  "gpu-command-submission": [
    {
      question: "A ring of 1024 dwords has RPTR = 100 and WPTR = 99. How much space is free, and why?",
      choices: [
        "1024 dwords",
        "None: the ring is full, because one slot is always left empty so that full and empty states differ",
        "1 dword",
        "924 dwords",
      ],
      answerIndex: 1,
      explanation: "Free space is (RPTR − WPTR − 1) mod size = 0. If the writer could fill the last slot, WPTR would equal RPTR, which already means empty.",
    },
    {
      question: "Why must the driver issue a write barrier before writing the new WPTR to the doorbell?",
      choices: [
        "To flush the GPU's caches",
        "The command processor may fetch packets as soon as it sees the new WPTR, so every packet write must be visible in memory first",
        "To wake the GPU from sleep",
        "Doorbell registers are read-only otherwise",
      ],
      answerIndex: 1,
      explanation: "Without ordering, the GPU can read stale ring contents. In a Linux driver, writel() includes the needed barrier before the MMIO write.",
    },
    {
      question: "An engine has 8 hardware queue slots and 20 contexts have work queued. What does the scheduler do?",
      choices: [
        "Rejects submissions from the 12 contexts that have no slot",
        "Rotates queues through the 8 slots (oversubscription), using priority bands and time slices to decide which are mapped",
        "Merges the 20 queues into one ring in submission order",
        "Runs the extra contexts on the CPU",
      ],
      answerIndex: 1,
      explanation: "With more active queues than hardware slots, the scheduler maps and unmaps queues over time. Priority decides who gets a slot first, and time slicing stops one context holding a slot indefinitely.",
    },
    {
      question: "What does user-mode submission change compared with ioctl-based submission?",
      choices: [
        "Shaders run on the CPU",
        "The UMD writes its own ring and rings a doorbell mapped into the process, with no system call; firmware schedules the queue",
        "The kernel driver is no longer needed at all",
        "Fences are no longer used",
      ],
      answerIndex: 1,
      explanation: "The kernel still creates queues, maps memory and handles faults, but per-submission overhead disappears and scheduling moves into firmware.",
    },
    {
      question: "Why is instruction-level compute preemption more expensive than preempting at a dispatch boundary?",
      choices: [
        "It requires a GPU reset",
        "The registers and shared memory of every resident wave must be saved to the context save area, which can be megabytes",
        "It cannot be done by firmware",
        "It flushes the ring buffer",
      ],
      answerIndex: 1,
      explanation: "Fine-grained preemption gives the lowest latency but the most state to save and restore. Boundary preemption saves little state but may wait for a long dispatch to finish.",
    },
  ],
  "gpu-memory-management": [
    {
      question: "Why does each GPU context get its own virtual address space?",
      choices: [
        "To make shaders run faster",
        "Isolation (one application cannot read another's buffers) and the freedom to move buffers between VRAM and system memory without changing their GPU addresses",
        "Because GPUs cannot use physical addresses",
        "To avoid using TLBs",
      ],
      answerIndex: 1,
      explanation: "Per-context page tables enforce protection between clients, and remapping a PTE moves a buffer while command buffers keep using the same virtual address.",
    },
    {
      question: "A driver unmaps a buffer. In which order must it act before giving the pages to another context?",
      choices: [
        "Free the pages, then invalidate the TLB",
        "Clear the PTEs, make the writes visible, request a TLB invalidation and wait for its acknowledgement, then free the pages",
        "Invalidate the TLB, then clear the PTEs later",
        "Only clear the PTEs; TLBs update themselves",
      ],
      answerIndex: 1,
      explanation: "Until the invalidation completes, the GPU may still use a cached translation and access the freed memory, which would leak or corrupt another client's data.",
    },
    {
      question: "What do VMIDs (address-space identifiers) in GPU TLB entries avoid?",
      choices: [
        "Page faults",
        "Flushing the whole TLB on every context switch, because entries from different address spaces can coexist",
        "The need for page tables",
        "Memory migration",
      ],
      answerIndex: 1,
      explanation: "Tagged entries survive context switches. Because there are few hardware VMIDs, the driver or firmware recycles them and flushes a VMID's entries before reuse.",
    },
    {
      question: "What makes demand paging and unified memory possible on a GPU?",
      choices: [
        "Larger VRAM",
        "Recoverable (replayable) page faults: the GPU records the fault, the driver fixes the mapping or migrates the page, and the access is replayed",
        "Fatal page faults that stop the context",
        "Resizable BAR",
      ],
      answerIndex: 1,
      explanation: "Without replayable faults, every page must be mapped before the job starts. With them, pages can be placed on first touch, at a cost of tens of microseconds per fault.",
    },
    {
      question: "A buffer is used alternately by the CPU and the GPU in a tight loop with unified memory, and performance collapses. What is happening, and what helps?",
      choices: [
        "The GPU is overheating; lower the clock",
        "The pages thrash between system memory and VRAM on every access; map them remotely or restructure access, and prefetch in bulk where possible",
        "The TLB is too large",
        "The fences are signalling too early",
      ],
      answerIndex: 1,
      explanation: "Each migration costs a fault, a copy and TLB invalidations. Drivers detect thrashing and may leave the page in place with a remote mapping; prefetch hints avoid per-page faults.",
    },
  ],
  "gpu-microcontrollers": [
    {
      question: "Why is a thermal and power control loop usually run on an on-die microcontroller rather than in the host driver?",
      choices: [
        "Microcontrollers are faster than application CPUs",
        "It must react within microseconds and keep running while the host OS is busy or suspended",
        "Host drivers cannot read temperature sensors",
        "It saves memory",
      ],
      answerIndex: 1,
      explanation: "Latency and always-on operation are the main reasons, together with a security boundary and one implementation shared by every OS driver.",
    },
    {
      question: "In a register mailbox, why does the host clear the response register before writing the message ID?",
      choices: [
        "To reset the firmware",
        "Otherwise the previous message's response code could be read as an immediate reply to the new message",
        "The firmware requires it to wake up",
        "To save power",
      ],
      answerIndex: 1,
      explanation: "The host polls for a non-busy response. A stale value left from the last exchange would end the wait before the firmware has even seen the new request.",
    },
    {
      question: "The firmware never answers a mailbox message. What should the driver do?",
      choices: [
        "Keep polling until it answers",
        "Time out, report the error, stop sending, and recover by resetting and reloading the microcontroller",
        "Send the message again in a loop",
        "Ignore the failure and continue",
      ],
      answerIndex: 1,
      explanation: "Firmware can hang. An unbounded wait with the mailbox lock held stalls everything that depends on it; recovery needs a defined path.",
    },
    {
      question: "Security-processor firmware validates a length field in a message in host-writable shared memory, then reads the field again to copy the payload. What is wrong?",
      choices: [
        "Nothing, as long as the first check passed",
        "The host can change the field between the check and the use (a double fetch); the firmware must copy the message into private memory and validate the copy",
        "Length fields should be 64 bits",
        "Shared memory is read-only for the host",
      ],
      answerIndex: 1,
      explanation: "Time-of-check to time-of-use bugs let an attacker pass validation with one value and use another. Copy first, then validate and use only the private copy.",
    },
    {
      question: "A new driver release sends a message that older firmware does not implement. How should the interface be designed so this works?",
      choices: [
        "Require users to update firmware and driver together",
        "Firmware reports its interface version or capabilities at start-up and answers unknown messages with a clear code; the driver checks first and falls back when a feature is missing",
        "Let the firmware crash so the problem is noticed",
        "Never add new messages",
      ],
      answerIndex: 1,
      explanation: "Driver and firmware ship on different schedules. Version negotiation and defined unknown-message replies keep every supported combination working or failing clearly.",
    },
  ],
  "firmware-signing-and-security": [
    {
      question: "Why does a boot ROM store only the hash of the root public key in fuses?",
      choices: [
        "Hashes are more secure than keys",
        "Fuses are scarce; the image carries the full public key, and the ROM checks that its hash matches the fused value before using it",
        "Public keys must be kept secret",
        "The ROM cannot read long fuse values",
      ],
      answerIndex: 1,
      explanation: "A 256-bit hash fits in far fewer fuses than an RSA or ECC public key, and is just as binding: no other key has that hash.",
    },
    {
      question: "Firmware is verified while it sits in external flash, then executed from flash. What is the weakness?",
      choices: [
        "Flash is too slow",
        "An attacker with physical access can change the contents between the check and execution; the image should be copied to internal SRAM and verified there",
        "Signatures cannot be checked in flash",
        "The SVN is not checked",
      ],
      answerIndex: 1,
      explanation: "This is a time-of-check to time-of-use attack. Verify the exact bytes that will execute, in memory the attacker cannot modify.",
    },
    {
      question: "In remote attestation, why does the verifier send a fresh random nonce that the device must include in its signed quote?",
      choices: [
        "To encrypt the PCR values",
        "To prove the quote was produced now, not replayed from an earlier boot with good measurements",
        "To select which PCRs to report",
        "To derive the attestation key",
      ],
      answerIndex: 1,
      explanation: "Without a nonce, a compromised device could resend an old, valid quote. The signature over the nonce and PCRs ties the measurements to this request.",
    },
    {
      question: "When should the device blow the fuses that raise its minimum SVN after an update?",
      choices: [
        "As soon as the new image is written to flash",
        "Only after the new image has booted and passed its health checks, so a failed update can still fall back to the previous image",
        "Before downloading the update",
        "Never; fuses are only programmed in the factory",
      ],
      answerIndex: 1,
      explanation: "Raising the minimum first would make the old image unbootable while the new one may not work: a brick. Commit only once the new image has proved itself.",
    },
    {
      question: "What is the difference between secure boot and measured boot?",
      choices: [
        "They are the same thing",
        "Secure boot refuses to run unauthorised code; measured boot records hashes of what ran (extending PCRs) so a remote verifier can check them through attestation",
        "Measured boot is faster",
        "Secure boot needs a TPM",
      ],
      answerIndex: 1,
      explanation: "Enforcement happens on the device. Measurement produces evidence that a third party can verify, using a signed quote over the PCRs and a fresh nonce.",
    },
  ],
  "pre-silicon-validation": [
    {
      question: "Why must boot ROM code receive the most thorough pre-silicon verification of all firmware?",
      choices: [
        "It is the largest piece of firmware",
        "It is fixed in the silicon at tape-out, so a bug cannot be patched later without workarounds or a new chip revision",
        "It runs fastest",
        "It is written in assembly",
      ],
      answerIndex: 1,
      explanation: "Every boot path and error path of the ROM must be exercised on the real RTL before tape-out, including fault injection such as corrupted images.",
    },
    {
      question: "A team needs to boot Linux (a few billion cycles) on the design before silicon. Which platform makes that practical?",
      choices: [
        "RTL simulation at around 100 Hz",
        "An FPGA prototype or an emulator, running at tens of MHz or around 1 MHz",
        "Gate-level simulation",
        "None: OS boot must wait for silicon",
      ],
      answerIndex: 1,
      explanation: "5 billion cycles take under 2 minutes at 50 MHz and about 83 minutes at 1 MHz, but years at RTL simulation speeds.",
    },
    {
      question: "Firmware with a busy-wait loop calibrated for a 1 GHz chip runs on a 50 MHz FPGA. What happens, and what is the fix?",
      choices: [
        "Nothing changes",
        "Every delay lasts 20 times longer than intended; derive delays from the platform's real clock or use a hardware timer",
        "Delays become 20 times shorter",
        "The FPGA runs the loop at 1 GHz anyway",
      ],
      answerIndex: 1,
      explanation: "Cycle-count loops scale with the clock. Platform-aware delay code, or a timer, keeps real-time intervals correct on every platform.",
    },
    {
      question: "What is the purpose of a magic console register in simulation and emulation builds?",
      choices: [
        "To replace the boot ROM",
        "To print a character with one register write that the model or testbench captures, instead of thousands of simulated cycles per UART character",
        "To store crash dumps",
        "To configure the PLL",
      ],
      answerIndex: 1,
      explanation: "On slow platforms, logging through a real UART model wastes most of the run time. A test-finish register works the same way for pass/fail results.",
    },
    {
      question: "A driver works on the virtual platform but fails in RTL simulation. Which explanation is most likely?",
      choices: [
        "RTL simulation is less accurate than the model",
        "The functional model was more forgiving than the real hardware, for example accepting accesses before a clock was enabled, or ignoring timing",
        "The compiler changed",
        "Virtual platforms run different firmware",
      ],
      answerIndex: 1,
      explanation: "Models describe what registers do, not when or under which conditions. RTL exposes real behaviour, which is why firmware tests are run on it too.",
    },
  ],
  "post-silicon-bringup": [
    {
      question: "Why does bring-up proceed strictly bottom-up (power, clocks, reset, debug, ROM, SRAM, PLLs, DRAM, …)?",
      choices: [
        "It is the order in the datasheet",
        "Each step depends on those below it; skipping ahead turns one simple problem, such as a sagging rail, into several confusing symptoms higher up",
        "Debug tools only work in that order",
        "To save power",
      ],
      answerIndex: 1,
      explanation: "A marginal rail or clock shows up as random DRAM errors or crashes later. Confirming each layer first keeps problems isolated and cheap to diagnose.",
    },
    {
      question: "JTAG reads the expected IDCODE, but the CPU appears dead. What does the IDCODE result tell you?",
      choices: [
        "The silicon is faulty",
        "The debug logic is powered and the scan chain is wired correctly, so the next step is to halt the CPU and read its PC and status",
        "The boot ROM has finished",
        "DRAM is working",
      ],
      answerIndex: 1,
      explanation: "A working IDCODE rules out board-level JTAG wiring and debug power problems. Halting the core shows how far the boot ROM got.",
    },
    {
      question: "Why does the address bus test write only at power-of-two offsets?",
      choices: [
        "Those addresses are faster",
        "Each such offset exercises exactly one address line, so a stuck or shorted line makes two offsets alias and the test detects which line is bad",
        "DRAM only accepts power-of-two addresses",
        "To reduce test time by half",
      ],
      answerIndex: 1,
      explanation: "With one line per write, aliasing between offsets points directly at the faulty line. Cell tests over every location come afterwards.",
    },
    {
      question: "A test fails on every silicon sample but passes on the emulator with the same firmware. A shmoo plot shows it passing at lower frequency. What does this suggest?",
      choices: [
        "A firmware logic bug",
        "A timing problem in the physical design, since the RTL logic is correct and the failure moves with frequency",
        "A manufacturing defect in one part",
        "A JTAG problem",
      ],
      answerIndex: 1,
      explanation: "Passing on emulation points away from logic errors; failing on all parts points away from random defects; frequency sensitivity points to a timing path.",
    },
    {
      question: "How should firmware apply an erratum workaround for a bug fixed in stepping B0?",
      choices: [
        "Always apply it, to be safe",
        "Apply it only when the chip revision read at boot falls in the affected range, and log the erratum ID",
        "Ask the user at boot",
        "Remove it from the source once B0 exists",
      ],
      answerIndex: 1,
      explanation: "Unconditional workarounds can cost performance or break fixed parts. Revision-keyed tables with errata IDs keep behaviour correct and traceable.",
    },
  ],
  "dft-fuses-production": [
    {
      question: "How does a scan chain test the logic between flip-flops?",
      choices: [
        "By running the firmware at full speed",
        "Shift a pattern into the chained flip-flops, run one or two functional clocks to capture the logic's outputs, then shift the results out and compare",
        "By measuring supply current only",
        "By reading every register through JTAG",
      ],
      answerIndex: 1,
      explanation: "In test mode the scan flip-flops form shift registers. ATPG patterns set every input to the logic, and the captured outputs reveal stuck-at and transition faults.",
    },
    {
      question: "Why must scan access be locked on production parts?",
      choices: [
        "It slows the chip down",
        "Scan can set and read every flip-flop, including those holding keys and security state",
        "It wears out the fuses",
        "Scan only works on the wafer",
      ],
      answerIndex: 1,
      explanation: "Unrestricted scan bypasses every security mechanism. Production lifecycle states disable it or require authentication, and entering test mode should clear secrets.",
    },
    {
      question: "Memory BIST finds a failing SRAM cell at final test. How can the part still ship?",
      choices: [
        "It cannot",
        "A spare row or column is mapped in place of the faulty one, and the repair information is stored in fuses so it is applied at every power-up",
        "Firmware avoids that address",
        "The cell is re-tested until it passes",
      ],
      answerIndex: 1,
      explanation: "Built-in self-repair uses redundant rows and columns; the fused repair data is loaded automatically at power-up.",
    },
    {
      question: "A fuse row reads 0x00F0 and the test station asks firmware to program 0x000F. What should the firmware do?",
      choices: [
        "Program 0x000F, giving 0x00FF",
        "Refuse before blowing anything, because the request needs fuses that are already 1 to become 0",
        "Clear the row first",
        "Program 0x000F into the next row",
      ],
      answerIndex: 1,
      explanation: "Fuses only go from 0 to 1. Refusing impossible requests up front avoids leaving a row in a half-programmed state that matches neither the old nor the requested value.",
    },
    {
      question: "Why should factory test and calibration steps be idempotent and resumable?",
      choices: [
        "To make them faster",
        "Power or communication can fail at any point on a production line; rerunning a step must give the same result without blowing extra fuses or corrupting calibration",
        "Test stations cannot run a step twice",
        "Idempotent steps need no logging",
      ],
      answerIndex: 1,
      explanation: "Production stations run unattended at high volume. Steps that can safely be repeated turn interruptions into retries instead of scrapped parts.",
    },
  ],

  "gpu-simt-and-occupancy": [
    {
      question: "How does SIMT differ from a SIMD vector unit from the programmer's point of view?",
      choices: [
        "SIMT has no hardware vector lanes",
        "In SIMT you write scalar code for one thread; the hardware groups 32 threads into a warp and masks lanes on divergence, whereas SIMD makes software manage vector width and masks explicitly",
        "SIMD supports branches but SIMT does not",
        "SIMT runs each thread on its own core with its own instruction fetch",
      ],
      answerIndex: 1,
      explanation:
        "A warp issues one instruction for 32 lanes, much like a 32-wide SIMD unit, but the programming model is per-thread and the hardware handles divergence with active masks.",
    },
    {
      question: "A kernel branches on `threadIdx.x % 2`, with a different math function on each path. What happens inside each warp?",
      choices: [
        "Each lane runs only its own path, so there is no cost",
        "The warp executes both paths one after the other, with half its lanes masked off each time: roughly half the throughput for that region",
        "The compiler splits the warp into two warps of 16",
        "The kernel fails to compile",
      ],
      answerIndex: 1,
      explanation:
        "Divergence within a warp serialises the paths. Branching on `threadIdx.x / 32` keeps whole warps on one path and costs nothing extra.",
    },
    {
      question: "A memory-bound kernel is limited to low occupancy by its register use. Besides adding warps, what keeps enough bytes in flight to approach peak bandwidth?",
      choices: [
        "Adding __syncthreads() calls",
        "More bytes in flight per thread: vector loads such as float4, several independent loads per thread, or asynchronous copies",
        "Making each block larger without changing registers",
        "Reading the same address from every thread",
      ],
      answerIndex: 1,
      explanation: "Little's law: bytes in flight = latency × bandwidth, about 750 KB on an A100-class part. That can come from many warps or from more independent memory work per warp.",
    },
    {
      question: "On a compute capability 8.0 SM (64 warp slots, 65,536 registers allocated in units of 256 per warp), a kernel uses 256-thread blocks and 34 registers per thread. What is the theoretical occupancy?",
      choices: [
        "100 %, because 34 × 256 is less than 65,536",
        "75 %: 34 × 32 = 1,088 rounds up to 1,280 registers per warp, so 51 warps fit, which is 6 whole blocks of 8 warps = 48 of 64 slots",
        "53 %: 34 / 64",
        "50 %, because the block limit is reached",
      ],
      answerIndex: 1,
      explanation:
        "Register allocation granularity matters. 65,536 / 1,280 = 51 warps, but blocks are allocated whole, so 6 blocks × 8 warps = 48 warps.",
    },
    {
      question: "A block of 32 threads uses 16 registers and no shared memory on that same SM, which allows at most 32 resident blocks. What limits occupancy?",
      choices: [
        "Registers",
        "The resident-block limit: 32 blocks × 1 warp = 32 of 64 warp slots, so 50 %",
        "Shared memory",
        "Nothing; occupancy is 100 %",
      ],
      answerIndex: 1,
      explanation:
        "Very small blocks run into the per-SM block limit before warps or registers. Use at least 64 threads per block on this architecture.",
    },
    {
      question: "Why is maximum occupancy not always the goal?",
      choices: [
        "Occupancy has no effect on performance",
        "Once latency is hidden, more warps add nothing; a kernel can run faster at lower occupancy if extra registers per thread give more instruction-level parallelism or avoid spills",
        "High occupancy damages the GPU",
        "Occupancy only matters for graphics shaders",
      ],
      answerIndex: 1,
      explanation:
        "Occupancy is a means of hiding latency, not a target. Forcing registers down with `__launch_bounds__` can cause spills to local memory, which is slower. Measure both ways.",
    },
  ],

  "gpu-memory-hierarchy": [
    {
      question: "A warp of 32 threads loads 32 consecutive, aligned 4-byte floats. How many 32-byte sectors does the access touch?",
      choices: ["1", "4", "32", "128"],
      answerIndex: 1,
      explanation: "32 × 4 B = 128 B, which is four 32-byte sectors, and every fetched byte is used. This is a fully coalesced access.",
    },
    {
      question: "The same warp reads floats with a stride of 8 elements (32 bytes). What fraction of fetched bytes is useful?",
      choices: ["100 %", "50 %", "25 %", "12.5 %"],
      answerIndex: 3,
      explanation:
        "Each lane's float lands in its own sector: 32 sectors (1,024 bytes) fetched for 128 useful bytes. Array-of-structs layouts often produce exactly this pattern.",
    },
    {
      question: "A tiled transpose declares `__shared__ float tile[32][32]` and reads it by columns. Why is that slow, and what is the usual fix?",
      choices: [
        "Shared memory cannot be read by columns",
        "Every element of a column maps to the same one of the 32 four-byte banks, causing a 32-way bank conflict; padding to `tile[32][33]` shifts each row by one bank",
        "The tile is too large for shared memory",
        "Columns must be read with atomics",
      ],
      answerIndex: 1,
      explanation:
        "Bank = (address / 4) mod 32. With a 32-float pitch, column c of every row is in bank c. With a pitch of 33, row r's element is in bank (r + c) mod 32, so all banks differ.",
    },
    {
      question: "Why do CUDA programs call both `cudaGetLastError()` and `cudaDeviceSynchronize()` (or check a later synchronising call) after a launch while debugging?",
      choices: [
        "Kernel launches are synchronous, so only one call is needed",
        "The launch is asynchronous: `cudaGetLastError()` catches launch configuration errors immediately, while faults inside the kernel are reported only at a later synchronisation point",
        "`cudaDeviceSynchronize()` clears the error before it can be read",
        "Both calls are required for the kernel to start",
      ],
      answerIndex: 1,
      explanation:
        "Without the synchronisation, an illegal address inside the kernel surfaces at some unrelated later API call, which misleads debugging.",
    },
    {
      question: "A kernel that touches `cudaMallocManaged` memory first written on the CPU runs much slower on its first launch than on later ones. Why, and what helps?",
      choices: [
        "The kernel is recompiled at first launch",
        "The GPU page-faults on CPU-resident pages and the driver migrates them during the kernel; `cudaMemPrefetchAsync()` moves the data to the GPU before the launch",
        "Unified memory is always uncached",
        "The GPU clock starts low and needs a warm-up kernel",
      ],
      answerIndex: 1,
      explanation:
        "On-demand migration stalls warps on GPU page faults. Prefetching, `cudaMemAdvise()` hints, or explicit copies from pinned memory avoid the stalls.",
    },
    {
      question: "Why is copying from pinned (page-locked) host memory faster and more predictable than from ordinary pageable memory?",
      choices: [
        "Pinned memory is located on the GPU",
        "The copy engine DMAs directly from pages that cannot move; pageable memory first has to be staged through a pinned bounce buffer by the driver",
        "Pinned memory is compressed",
        "Pageable memory cannot be copied to the GPU at all",
      ],
      answerIndex: 1,
      explanation:
        "DMA needs physical pages that stay put. Pinned buffers also allow `cudaMemcpyAsync` to overlap with kernel execution in streams.",
    },
  ],

  "gpu-performance-analysis": [
    {
      question: "A GPU has 19.5 TFLOP/s of FP32 and 1,555 GB/s of DRAM bandwidth. SAXPY does 2 FLOPs and moves 12 bytes per element. What is its best possible throughput?",
      choices: [
        "19.5 TFLOP/s, the compute peak",
        "About 259 GFLOP/s: intensity 0.167 FLOP/byte × 1,555 GB/s, about 1.3 % of peak, because it is memory-bound",
        "About 9.7 TFLOP/s, half the peak",
        "About 1,555 GFLOP/s",
      ],
      answerIndex: 1,
      explanation:
        "The ridge point is 19.5e12 / 1.555e12 ≈ 12.5 FLOP/byte. SAXPY sits far to the left of it, so bandwidth sets the roof. Judge it by achieved bandwidth, not FLOP/s.",
    },
    {
      question: "How does tiling a matrix multiply through shared memory change its position on the roofline?",
      choices: [
        "It raises the compute peak",
        "It raises arithmetic intensity by reusing each loaded element many times, moving the kernel right, towards the compute-bound region",
        "It lowers DRAM bandwidth",
        "It has no effect; GEMM is always compute-bound",
      ],
      answerIndex: 1,
      explanation:
        "A naive GEMM rereads operands from DRAM and is memory-bound. Tiling cuts DRAM bytes per FLOP, so it approaches the ideal intensity of 2N³ FLOPs over 3N² elements.",
    },
    {
      question: "What is the raw per-direction bandwidth of a PCIe Gen4 x16 link?",
      choices: [
        "16 GB/s",
        "About 31.5 GB/s: 16 lanes × 16 GT/s × 128/130 ÷ 8",
        "64 GB/s",
        "600 GB/s",
      ],
      answerIndex: 1,
      explanation:
        "Gen4 runs 16 GT/s per lane with 128b/130b encoding. Protocol overhead brings achievable throughput to roughly 80 % of raw. Gen5 doubles it to about 63 GB/s.",
    },
    {
      question: "A pipeline copies 256 MB to the GPU (10.2 ms), runs a 0.33 ms kernel and copies the result back (10.2 ms). With 4 or more streams and separate copy engines, what is the best achievable time?",
      choices: [
        "0.33 ms, because everything overlaps with the kernel",
        "About 10.2 ms: overlap hides faster stages behind the slowest one, but cannot beat the slowest, which is PCIe",
        "20.8 ms, because streams do not overlap copies",
        "5.1 ms",
      ],
      answerIndex: 1,
      explanation:
        "With N chunks the time approaches d + (h + k)/N, which tends to the slowest stage. The real fix for a transfer-bound pipeline is keeping data resident on the GPU.",
    },
    {
      question: "Nsight Compute shows a kernel at 20 % of SM throughput and 25 % of memory throughput, with warp stalls dominated by \"long scoreboard\". What is the most likely limiter?",
      choices: [
        "Compute throughput",
        "Memory bandwidth",
        "Memory latency that is not hidden: too few warps or too little independent work in flight",
        "PCIe bandwidth",
      ],
      answerIndex: 2,
      explanation:
        "Neither roof is close, so the machine is waiting. Long-scoreboard stalls are waits on L1TEX and global memory results. Add parallelism or ILP, or prefetch into shared memory.",
    },
    {
      question: "An inference workload launches thousands of tiny kernels per request, and the timeline shows short kernels separated by gaps. Which fix targets the actual problem?",
      choices: [
        "Increase the clock frequency",
        "Fuse kernels and/or capture the sequence in a CUDA Graph to cut per-launch overhead",
        "Use more registers per thread",
        "Switch to unified memory",
      ],
      answerIndex: 1,
      explanation:
        "Each launch costs microseconds of CPU and front-end time. When kernels are that short, launch overhead dominates and the SMs sit idle between kernels.",
    },
  ],

  "gpu-sync-and-recovery": [
    {
      question: "Under the base PCIe ordering rules, a posted write is allowed to pass an earlier read request. Why?",
      choices: [
        "To make reads faster",
        "To avoid deadlock: a read waiting for its completion must not be able to block the writes that would let the system make progress",
        "Because writes are always more important than reads",
        "It is not allowed: posted writes never pass anything",
      ],
      answerIndex: 1,
      explanation: "Posted writes may not pass earlier posted writes, which gives the producer–consumer guarantee, but they must be able to pass read requests so that blocked reads cannot stall the fabric.",
    },
    {
      question: "A device DMA-writes results to host memory and then sends an MSI interrupt. Without Relaxed Ordering, why can the driver read the results as soon as the interrupt arrives?",
      choices: [
        "The driver always reads a device register first",
        "Both are posted writes in the same direction, and PCIe forbids a posted write from passing an earlier posted write",
        "MSIs are delayed by a fixed time",
        "The IOMMU orders them",
      ],
      answerIndex: 1,
      explanation:
        "This is the PCIe producer–consumer guarantee. Setting the Relaxed Ordering attribute on the data writes would remove it.",
    },
    {
      question: "The GPU wrote fence sequence number 2 after the driver had processed up to 0xFFFFFFFF. How should the driver decide which fences to signal?",
      choices: [
        "Use `hw_seq > last_seq`; 2 > 0xFFFFFFFF is false, so signal nothing",
        "Use a wrap-safe comparison such as `(int32_t)(hw_seq - last_seq) > 0` and signal every fence from last_seq + 1 to hw_seq: here 0, 1 and 2",
        "Signal only fence 2",
        "Reset the GPU, because sequence numbers must never wrap",
      ],
      answerIndex: 1,
      explanation:
        "32-bit sequence numbers wrap. The kernel's `__dma_fence_is_later()` uses the same signed-difference test, and one interrupt may complete several jobs.",
    },
    {
      question: "Why must a `dma_fence` always signal in bounded time, even when the GPU hangs?",
      choices: [
        "To keep the GPU clock running",
        "Memory reclaim, other drivers and user space may wait on it; an unsignalled fence can deadlock the kernel, so hung work is reset and its fence signalled with an error",
        "Because fences are allocated on the stack",
        "It is only a recommendation for performance",
      ],
      answerIndex: 1,
      explanation:
        "This is why the signalling path must not allocate with GFP_KERNEL, which lockdep checks through `dma_fence_begin_signalling()`, and why GPU reset is mandatory, not optional.",
    },
    {
      question: "In amdgpu's timeout handler, what is the order of recovery attempts?",
      choices: [
        "Full GPU reset first, then soft recovery",
        "Capture a core dump, try soft recovery of the guilty VMID, then a per-ring reset, then mark the job failed and do a full GPU recovery",
        "Reboot the machine",
        "Resubmit the same job until it completes",
      ],
      answerIndex: 1,
      explanation:
        "Escalate from the smallest reset that contains the fault, capturing evidence before any reset destroys it. Innocent work is resubmitted after a full reset.",
    },
    {
      question: "A fleet node logs NVIDIA Xid 79 (\"GPU has fallen off the bus\"). What is the right reaction?",
      choices: [
        "Restart the application",
        "Treat the whole device as lost: MMIO reads return all ones and the driver can only tear down; drain the node and service the hardware or link",
        "Ignore it; it is a correctable error",
        "Lower the clock and continue",
      ],
      answerIndex: 1,
      explanation:
        "Containment depends on the error class. A page fault points to one application, a contained ECC error kills one job, and a lost PCIe link takes out the device.",
    },
  ],
};
