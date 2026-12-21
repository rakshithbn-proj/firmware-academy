// Deterministic decoding of crash dumps (PW-20): Cortex-M HardFault register dumps, Linux kernel
// oopses / BUG / WARNING reports, and plain logs. Pure: no AI, no DB. The facts it finds are what
// the AI analysis is told to build on, and they are shown even when AI is off.

import { slugify } from "@/lib/text/sections";

export const MAX_DUMP_CHARS = 20_000;

export type DumpKind = "cortex-m-fault" | "linux-kernel" | "log";

/** A pointer into a hand-written lesson section. */
export type LessonRef = { slug: string; heading: string; anchor: string };

export type Finding = { id: string; title: string; detail: string; lesson: LessonRef | null };

export type Decoded = {
  kind: DumpKind;
  facts: { label: string; value: string }[];
  findings: Finding[];
  /** Call-trace frames, innermost first (kernel only). */
  trace: string[];
  /** Distinct lessons from the findings, in order. */
  lessons: LessonRef[];
};

function ref(slug: string, heading: string): LessonRef {
  return { slug, heading, anchor: slugify(heading) };
}

/** Lesson sections a finding can point at; a unit test checks every one exists. */
export const DEBUG_LESSONS = {
  faultRegisters: ref("hardfault-analysis", "Step 1: what kind of fault? The status registers"),
  stackedFrame: ref("hardfault-analysis", "Step 2: where? The stacked frame"),
  faultHandler: ref("hardfault-analysis", "Step 3: make the handler useful in the field"),
  corruption: ref("memory-corruption-debugging", "Signatures"),
  watchpoint: ref("memory-corruption-debugging", "Catch the writer with a hardware watchpoint"),
  oopsAnatomy: ref("oops-analysis", "Anatomy of an oops"),
  oopsToLine: ref("oops-analysis", "From offset to source line"),
  oopsCapture: ref("oops-analysis", "Capturing crashes you were not watching"),
  kernelLocking: ref("kernel-locking", ""),
  watchdogReset: ref("watchdogs", "Knowing why you reset"),
  method: ref("debugging-methodology", ""),
  boot: ref("boot-failure-debugging", ""),
} satisfies Record<string, LessonRef>;

// ─── Cortex-M ────────────────────────────────────────────────────────────────

const CFSR_BITS: [number, string, string, keyof typeof DEBUG_LESSONS][] = [
  [0, "IACCVIOL", "MPU/execute-never violation on an instruction fetch: jumped into data, or an XN region.", "faultRegisters"],
  [1, "DACCVIOL", "MPU violation on a data access (often a stack guard or a NULL page).", "faultRegisters"],
  [3, "MUNSTKERR", "MemManage fault while unstacking on exception return: the stack pointer was corrupted.", "corruption"],
  [4, "MSTKERR", "MemManage fault while stacking on exception entry: usually stack overflow into a guard region.", "corruption"],
  [5, "MLSPERR", "MemManage fault during lazy floating-point state preservation.", "faultRegisters"],
  [8, "IBUSERR", "Bus error on an instruction fetch: executing from an invalid or unclocked address.", "faultRegisters"],
  [9, "PRECISERR", "Precise data bus error: BFAR holds the address and the stacked PC is the faulting instruction.", "stackedFrame"],
  [
    10,
    "IMPRECISERR",
    "Imprecise data bus error (buffered write): the stacked PC is after the culprit. Disable the write buffer to make it precise.",
    "faultRegisters",
  ],
  [11, "UNSTKERR", "Bus fault while unstacking on exception return: corrupted stack pointer or EXC_RETURN.", "corruption"],
  [12, "STKERR", "Bus fault while stacking on exception entry: stack overflow or an invalid SP.", "corruption"],
  [13, "LSPERR", "Bus fault during lazy floating-point state preservation.", "faultRegisters"],
  [16, "UNDEFINSTR", "Undefined instruction: executing data, a corrupted function pointer, or code for another core.", "stackedFrame"],
  [17, "INVSTATE", "Invalid state: branched to an address with bit 0 clear (Thumb bit), typically a bad function pointer.", "stackedFrame"],
  [18, "INVPC", "Invalid PC load on exception return: corrupted EXC_RETURN or stack.", "corruption"],
  [19, "NOCP", "Coprocessor access with the FPU disabled: enable CPACR before using floating point.", "faultRegisters"],
  [20, "STKOF", "Stack limit (PSPLIM/MSPLIM) exceeded: stack overflow caught by ARMv8-M hardware.", "corruption"],
  [24, "UNALIGNED", "Unaligned access with UNALIGN_TRP set, or an unaligned LDM/STM/LDRD.", "faultRegisters"],
  [25, "DIVBYZERO", "Integer divide by zero with DIV_0_TRP set.", "faultRegisters"],
];

function hexAfter(text: string, names: string[]): number | null {
  for (const n of names) {
    const m = new RegExp(`(?:^|[^A-Za-z0-9_])${n}\\s*(?:\\[[^\\]]*\\])?\\s*[:=]?\\s*(?:0x)?([0-9a-fA-F]{1,8})\\b`, "m").exec(text);
    if (m) return parseInt(m[1], 16) >>> 0;
  }
  return null;
}

const hex32 = (v: number) => `0x${v.toString(16).toUpperCase().padStart(8, "0")}`;

function decodeCortexM(text: string): Decoded {
  const facts: Decoded["facts"] = [];
  const findings: Finding[] = [];
  const cfsr = hexAfter(text, ["CFSR", "SCB->CFSR"]);
  const hfsr = hexAfter(text, ["HFSR", "SCB->HFSR"]);
  const mmfar = hexAfter(text, ["MMFAR", "MMAR"]);
  const bfar = hexAfter(text, ["BFAR"]);
  const pc = hexAfter(text, ["PC", "R15"]);
  const lr = hexAfter(text, ["EXC_RETURN", "LR", "R14"]);
  const psr = hexAfter(text, ["xPSR", "XPSR", "PSR"]);

  for (const [label, v] of [
    ["CFSR", cfsr],
    ["HFSR", hfsr],
    ["PC", pc],
    ["LR", lr],
    ["xPSR", psr],
  ] as const) {
    if (v !== null) facts.push({ label, value: hex32(v) });
  }

  if (hfsr !== null) {
    if (hfsr & 0x40000000)
      findings.push({
        id: "hfsr-forced",
        title: "HFSR.FORCED: an escalated fault",
        detail:
          "A configurable fault (MemManage, BusFault or UsageFault) was escalated because its handler is disabled or it faulted at too high a priority. The CFSR says which one.",
        lesson: DEBUG_LESSONS.faultRegisters,
      });
    if (hfsr & 0x2)
      findings.push({
        id: "hfsr-vecttbl",
        title: "HFSR.VECTTBL: vector table read failed",
        detail: "The core could not read a vector: check VTOR and that the table is in mapped, readable memory.",
        lesson: DEBUG_LESSONS.faultRegisters,
      });
  }

  if (cfsr !== null) {
    for (const [bit, name, detail, lesson] of CFSR_BITS) {
      if (cfsr & (1 << bit))
        findings.push({ id: `cfsr-${name.toLowerCase()}`, title: `CFSR.${name}`, detail, lesson: DEBUG_LESSONS[lesson] });
    }
    if (cfsr & 0x80 && mmfar !== null) facts.push({ label: "MMFAR (valid)", value: hex32(mmfar) });
    if (cfsr & 0x8000 && bfar !== null) facts.push({ label: "BFAR (valid)", value: hex32(bfar) });
    const addr = cfsr & 0x8000 && bfar !== null ? bfar : cfsr & 0x80 && mmfar !== null ? mmfar : null;
    if (addr !== null && addr < 0x400)
      findings.push({
        id: "null-pointer",
        title: `Fault address ${hex32(addr)} is near zero`,
        detail: `Almost certainly a NULL pointer dereference at offset ${addr} into a structure.`,
        lesson: DEBUG_LESSONS.stackedFrame,
      });
    if (cfsr === 0 && (hfsr ?? 0) === 0)
      findings.push({
        id: "no-status",
        title: "No fault status bits set",
        detail: "CFSR and HFSR are zero: the dump may have been taken after a reset, or the handler read the registers too late.",
        lesson: DEBUG_LESSONS.faultHandler,
      });
  }

  if (lr !== null && lr >>> 8 === 0xffffff) {
    const psp = (lr & 0x4) !== 0;
    const thread = (lr & 0x8) !== 0;
    const fp = (lr & 0x10) === 0;
    facts.push({
      label: "EXC_RETURN",
      value: `${thread ? "thread" : "handler"} mode, ${psp ? "PSP" : "MSP"} stack${fp ? ", extended (FPU) frame" : ""}`,
    });
    findings.push({
      id: "exc-return",
      title: `Stacked frame is on the ${psp ? "process (PSP)" : "main (MSP)"} stack`,
      detail: `Read R0–R3, R12, LR, PC and xPSR from the ${psp ? "PSP" : "MSP"}; the stacked PC, not the handler's, is where the fault happened.`,
      lesson: DEBUG_LESSONS.stackedFrame,
    });
  }

  if (psr !== null && (psr & (1 << 24)) === 0)
    findings.push({
      id: "thumb-bit",
      title: "xPSR.T is clear",
      detail: "The Thumb bit is 0: a branch to an even address (a function pointer without bit 0 set). Expect INVSTATE.",
      lesson: DEBUG_LESSONS.stackedFrame,
    });

  if (findings.length === 0)
    findings.push({
      id: "need-registers",
      title: "Not enough registers to decode",
      detail: "Capture CFSR, HFSR, MMFAR, BFAR and the stacked frame (PC, LR, xPSR) in the fault handler.",
      lesson: DEBUG_LESSONS.faultHandler,
    });

  return finish("cortex-m-fault", facts, findings, []);
}

// ─── Linux kernel ────────────────────────────────────────────────────────────

const POISON = /\b(?:0x)?(?:dead0000000001[02]2?|dead000000000[0-9a-f]{3}|6b6b6b6b|5a5a5a5a|a5a5a5a5)/i;
const FRAME = /^\s*(?:\[\s*[\d.]+\]\s*)?(?:\[<[0-9a-f]+>\]\s*)?(?:\?\s*)?([A-Za-z_.$][\w.$]*\+0x[0-9a-f]+\/0x[0-9a-f]+(?:\s+\[[\w-]+\])?)/i;

function decodeKernel(text: string): Decoded {
  const facts: Decoded["facts"] = [];
  const findings: Finding[] = [];
  const add = (id: string, title: string, detail: string, lesson: LessonRef | null) => findings.push({ id, title, detail, lesson });

  const nullDeref =
    /(?:NULL pointer dereference(?: at virtual address|, address:)\s*(?:0x)?([0-9a-f]+))/i.exec(text) ??
    /unable to handle kernel NULL pointer dereference/i.exec(text);
  const paging =
    /Unable to handle kernel paging request at virtual address\s*(?:0x)?([0-9a-f]+)|BUG: unable to handle page fault for address:\s*(?:0x)?([0-9a-f]+)/i.exec(
      text,
    );
  if (nullDeref) {
    const off = nullDeref[1] ? parseInt(nullDeref[1], 16) : null;
    add(
      "null-deref",
      "NULL pointer dereference",
      off !== null && Number.isFinite(off)
        ? `Faulting address 0x${off.toString(16)}: a member at offset ${off} of a structure whose pointer was NULL. Match the offset with pahole or offsetof.`
        : "A pointer was NULL when dereferenced.",
      DEBUG_LESSONS.oopsAnatomy,
    );
  } else if (paging) {
    const addr = paging[1] ?? paging[2];
    facts.push({ label: "Fault address", value: `0x${addr}` });
    if (POISON.test(addr))
      add(
        "poison",
        "Poisoned address: use after free",
        "The address matches a slab/list poison pattern, so freed memory was used. Enable KASAN to find the free and the use.",
        DEBUG_LESSONS.corruption,
      );
    else
      add(
        "bad-pointer",
        "Bad pointer dereference",
        "The kernel touched an unmapped address: a stale, uninitialised or corrupted pointer.",
        DEBUG_LESSONS.oopsAnatomy,
      );
  }

  const esr = /Internal error: Oops[^:]*:\s*(?:0x)?([0-9a-f]+)/i.exec(text);
  if (esr) facts.push({ label: "Oops code (ESR on arm64)", value: `0x${esr[1]}` });

  const pc = /(?:^|\n)\s*(?:\[[\s\d.]+\]\s*)?(?:pc\s*:|PC is at|RIP:\s*[0-9a-f]{4}:)\s*([^\s]+(?:\s+\[[\w-]+\])?)/i.exec(text);
  if (pc) {
    facts.push({ label: "Faulting function", value: pc[1] });
    add(
      "pc",
      `Crashed in ${pc[1].split("+")[0]}`,
      `Turn ${pc[1]} into a source line with faddr2line or gdb's "list *(${pc[1].split("/")[0]})" on the matching vmlinux or .ko.`,
      DEBUG_LESSONS.oopsToLine,
    );
  }

  const comm = /CPU:\s*(\d+)\s+(?:UID:\s*\d+\s+)?PID:\s*(\d+)\s+Comm:\s*(\S+)/.exec(text);
  if (comm) facts.push({ label: "Context", value: `CPU ${comm[1]}, PID ${comm[2]} (${comm[3]})` });

  const taint = /Tainted:\s*([A-Z][A-Z ]*?)\s+(?=\d|\[|$)/m.exec(text);
  const flags = (taint?.[1] ?? "").replace(/\s/g, "");
  if (flags) {
    facts.push({ label: "Taint", value: flags });
    if (flags.includes("O"))
      add(
        "taint-o",
        "Tainted O: out-of-tree module loaded",
        "Suspect the out-of-tree module first; upstream will ask for a report without it.",
        DEBUG_LESSONS.oopsAnatomy,
      );
    if (flags.includes("W"))
      add(
        "taint-w",
        "Tainted W: an earlier warning fired",
        "Scroll back: the first WARNING is often the real cause and this oops a consequence.",
        DEBUG_LESSONS.oopsAnatomy,
      );
  }

  const mods = /Modules linked in:\s*(.*)/.exec(text);
  if (mods && mods[1].trim()) facts.push({ label: "Modules", value: mods[1].trim().slice(0, 200) });

  if (/BUG: scheduling while atomic/i.test(text))
    add(
      "sched-atomic",
      "Scheduling while atomic",
      "Something slept (mutex, GFP_KERNEL allocation, msleep, copy_to_user) while holding a spinlock or in interrupt context.",
      DEBUG_LESSONS.kernelLocking,
    );
  if (/BUG: sleeping function called from invalid context/i.test(text))
    add(
      "sleep-invalid",
      "Sleeping function called from invalid context",
      "A function that may sleep was called in atomic context; the trace names it and the caller holding the lock.",
      DEBUG_LESSONS.kernelLocking,
    );
  if (/soft lockup|rcu_(?:sched|preempt) (?:self-)?detected stall|hard LOCKUP/i.test(text))
    add(
      "lockup",
      "CPU lockup or RCU stall",
      "A CPU spun without scheduling: an unbounded loop, a spinlock never released, or interrupts disabled too long.",
      DEBUG_LESSONS.kernelLocking,
    );
  const kbug = /kernel BUG at ([^\s!]+)!/.exec(text);
  if (kbug)
    add(
      "kernel-bug",
      `BUG_ON() at ${kbug[1]}`,
      "An assertion in the kernel failed. Read that line: it states the invariant that was broken.",
      DEBUG_LESSONS.oopsToLine,
    );
  const warn = /WARNING: CPU: \d+ PID: \d+ at ([^\s]+)/.exec(text);
  if (warn)
    add(
      "warning",
      `WARN() at ${warn[1]}`,
      "A warning is not fatal but says an invariant was broken; read the condition at that line.",
      DEBUG_LESSONS.oopsToLine,
    );
  if (/Kernel panic - not syncing/i.test(text))
    add(
      "panic",
      "Kernel panic",
      "The kernel stopped. Use pstore/ramoops or kdump to keep the log across the reboot.",
      DEBUG_LESSONS.oopsCapture,
    );
  if (/KASAN: ([\w-]+)/.test(text)) {
    const k = /KASAN: ([\w-]+)/.exec(text)!;
    add(
      "kasan",
      `KASAN: ${k[1]}`,
      "KASAN reports the bad access, and the allocation and free stacks below it: read all three.",
      DEBUG_LESSONS.corruption,
    );
  }

  const trace: string[] = [];
  const start = text.search(/Call [Tt]race:/);
  if (start >= 0) {
    for (const line of text.slice(start).split("\n").slice(1)) {
      if (/Code:|---\[ end/.test(line)) break;
      const m = FRAME.exec(line);
      if (m) trace.push(m[1]);
      if (trace.length >= 16) break;
    }
  }

  if (findings.length === 0)
    add(
      "kernel-generic",
      "Kernel report",
      "Start from the first line of the report, the faulting function and the first frames of the call trace.",
      DEBUG_LESSONS.oopsAnatomy,
    );

  return finish("linux-kernel", facts, findings, trace);
}

// ─── Plain logs ──────────────────────────────────────────────────────────────

function decodeLog(text: string): Decoded {
  const lines = text.split(/\r?\n/);
  const errors = lines.filter((l) => /\b(error|fail(?:ed|ure)?|fatal|panic|assert(?:ion)?|abort)\b/i.test(l));
  const warns = lines.filter((l) => /\bwarn(?:ing)?\b/i.test(l));
  const facts = [
    { label: "Lines", value: String(lines.length) },
    { label: "Error lines", value: String(errors.length) },
    { label: "Warning lines", value: String(warns.length) },
  ];
  const findings: Finding[] = [];
  if (errors[0])
    findings.push({ id: "first-error", title: "First error", detail: errors[0].trim().slice(0, 300), lesson: DEBUG_LESSONS.method });
  if (/watchdog|IWDG|WWDG|wdt/i.test(text) && /reset|reboot|timeout|expired/i.test(text))
    findings.push({
      id: "watchdog",
      title: "Watchdog reset",
      detail: "Read the reset-cause register at boot and log which task last fed the watchdog.",
      lesson: DEBUG_LESSONS.watchdogReset,
    });
  if (/brown-?out|BOR\b/i.test(text))
    findings.push({
      id: "brownout",
      title: "Brown-out reset",
      detail: "The supply dipped below the threshold: check the rail under load before blaming firmware.",
      lesson: DEBUG_LESSONS.watchdogReset,
    });
  if (/\b(boot|bootloader|u-boot|spl)\b/i.test(text) && errors.length)
    findings.push({
      id: "boot",
      title: "Failure during boot",
      detail: "Find the last stage that printed successfully; the failure is in the next one.",
      lesson: DEBUG_LESSONS.boot,
    });
  if (findings.length === 0)
    findings.push({
      id: "no-errors",
      title: "No error lines found",
      detail: "Nothing matched error, fail, fatal, panic or assert. Add timestamps and log levels, then capture again around the failure.",
      lesson: DEBUG_LESSONS.method,
    });
  return finish("log", facts, findings, []);
}

// ─── Entry point ─────────────────────────────────────────────────────────────

function finish(kind: DumpKind, facts: Decoded["facts"], findings: Finding[], trace: string[]): Decoded {
  const seen = new Set<string>();
  const lessons: LessonRef[] = [];
  for (const f of findings) {
    const key = f.lesson ? `${f.lesson.slug}#${f.lesson.anchor}` : "";
    if (f.lesson && !seen.has(key)) {
      seen.add(key);
      lessons.push(f.lesson);
    }
  }
  return { kind, facts, findings, trace, lessons };
}

export function detectKind(text: string): DumpKind {
  if (/\b(CFSR|HFSR|MMFAR|BFAR)\b|HardFault|MemManage|BusFault|UsageFault/i.test(text)) return "cortex-m-fault";
  if (/Internal error: Oops|Call [Tt]race:|BUG: |kernel BUG at|Unable to handle kernel|WARNING: CPU:|Kernel panic|KASAN:/.test(text))
    return "linux-kernel";
  return "log";
}

export function decodeDump(raw: string): Decoded {
  const text = raw.slice(0, MAX_DUMP_CHARS);
  const kind = detectKind(text);
  return kind === "cortex-m-fault" ? decodeCortexM(text) : kind === "linux-kernel" ? decodeKernel(text) : decodeLog(text);
}

/** Lessons the AI may point at, besides those the decode already found. */
export const DEBUG_ALLOWED_SLUGS = [
  "hardfault-analysis",
  "memory-corruption-debugging",
  "oops-analysis",
  "kernel-locking",
  "kernel-debugging-tracing",
  "watchdogs",
  "debugging-methodology",
  "boot-failure-debugging",
  "concurrency-bug-debugging",
  "swd-and-gdb",
  "interrupt-latency",
  "linux-interrupt-handling",
  "memory-for-drivers",
  "hw-sw-co-debugging",
];

/** Link to a lesson section (no hash for a whole-lesson reference). */
export function lessonHref(l: LessonRef): string {
  return `/lessons/${l.slug}${l.anchor ? `#${l.anchor}` : ""}`;
}

export const KIND_LABEL: Record<DumpKind, string> = {
  "cortex-m-fault": "Cortex-M fault dump",
  "linux-kernel": "Linux kernel report",
  log: "Log",
};
