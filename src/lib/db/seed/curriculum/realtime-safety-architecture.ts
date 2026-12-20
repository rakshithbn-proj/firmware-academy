import type { SeedTrack } from "./types";

export const realtimeSafetyArchitecture: SeedTrack = {
  slug: "realtime-safety-architecture",
  title: "Real-Time, Safety and System Architecture",
  description:
    "Schedulability and timing analysis, safety analysis methods, and the architecture method behind aircraft, automotive, robotics and semiconductor systems.",
  icon: "layers",
  modules: [
    {
      slug: "realtime-analysis",
      title: "Real-Time Analysis",
      summary: "Proving deadlines are met, not hoping.",
      lessons: [
        {
          slug: "rt-schedulability-analysis",
          title: "Schedulability Analysis: RMS, Response-Time Analysis and EDF",
          summary: "Utilisation bounds, exact response-time analysis with blocking and jitter, and earliest-deadline-first.",
          objectives: [
            "Apply the Liu and Layland utilisation bound and know its limits",
            "Compute worst-case response times including blocking and release jitter",
            "Compare fixed-priority and EDF scheduling and their overload behaviour",
            "Assign priorities with rate- and deadline-monotonic rules",
          ],
          estMinutes: 26,
        },
        {
          slug: "deterministic-scheduling-wcet",
          title: "Deterministic Scheduling and WCET",
          summary: "Cyclic executives, worst-case execution time analysis and multicore interference.",
          objectives: [
            "Build a cyclic executive schedule with major and minor frames",
            "Explain static vs measurement-based WCET analysis and their assumptions",
            "Explain multicore interference and the mitigations CAST-32A/AMC 20-193 expect",
          ],
          estMinutes: 24,
        },
      ],
    },
    {
      slug: "safety-engineering",
      title: "Safety Engineering",
      summary: "The analysis methods behind every safety case.",
      lessons: [
        {
          slug: "safety-analysis",
          title: "Safety Analysis: FMEA, FTA, FMEDA and Diagnostic Coverage",
          summary: "Bottom-up and top-down failure analysis, hardware metrics, common-cause failures and independence.",
          objectives: [
            "Perform a firmware-level FMEA and rank failure modes",
            "Build a fault tree and compute the top-event probability",
            "Compute diagnostic coverage, SPFM and LFM from an FMEDA",
            "Identify common-cause failures and argue independence",
          ],
          estMinutes: 26,
        },
      ],
    },
    {
      slug: "architecture-method",
      title: "Architecture Method",
      summary: "From requirements to a defensible architecture.",
      lessons: [
        {
          slug: "system-architecture-method",
          title: "System Architecture: From Requirements to a Defensible Design",
          summary: "Requirements decomposition, functional and logical architecture, HW/SW partitioning, interfaces, budgets and traceability.",
          objectives: [
            "Decompose stakeholder needs into verifiable system and software requirements",
            "Derive functional, logical and physical architectures and keep them traceable",
            "Partition functions between hardware and software with explicit criteria",
            "Define interfaces and resource budgets, and record trade-offs as decisions",
          ],
          estMinutes: 26,
        },
        {
          slug: "autoland-architecture",
          title: "Worked Architecture: Emergency Autoland",
          summary: "A complete architecture walk-through for an emergency autoland function, from hazards to redundancy to verification.",
          objectives: [
            "Derive safety requirements for an autoland function from its hazards",
            "Design a redundant sensing, computing and actuation architecture",
            "Allocate timing and resource budgets across partitions",
            "Define the verification strategy and the evidence a certifier expects",
          ],
          estMinutes: 30,
        },
        {
          slug: "gpu-subsystem-architecture",
          title: "Worked Architecture: A GPU Firmware and Driver Subsystem",
          summary: "Partitioning responsibilities between GPU firmware, kernel driver and user-space runtime for scheduling, power and recovery.",
          objectives: [
            "Partition GPU responsibilities between firmware, kernel driver and runtime",
            "Design the host–firmware interface and its versioning",
            "Design for recovery and isolation between contexts",
          ],
          estMinutes: 26,
        },
      ],
    },
  ],
};
