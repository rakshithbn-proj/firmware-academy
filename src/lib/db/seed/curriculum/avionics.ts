import type { SeedTrack } from "./types";

export const avionics: SeedTrack = {
  slug: "avionics",
  title: "Avionics System Design",
  description:
    "Integrated modular avionics, ARINC 653 partitioning, redundancy, DO-178C and DO-254, avionics buses and deterministic scheduling.",
  icon: "plane",
  modules: [
    {
      slug: "avionics-architecture",
      title: "Avionics Architectures",
      summary: "How aircraft systems are structured for safety and certification.",
      lessons: [
        {
          slug: "federated-vs-ima",
          title: "Federated Avionics vs Integrated Modular Avionics",
          summary: "Line-replaceable units, IMA platforms and the trade-offs between them.",
          objectives: [
            "Compare federated and IMA architectures",
            "Explain the benefits and certification costs of IMA",
            "Identify common-mode failure risks in shared platforms",
          ],
          estMinutes: 18,
        },
        {
          slug: "arinc-653-partitioning",
          title: "ARINC 653 Partitioning",
          summary: "Space and time partitioning, health monitoring and the APEX API.",
          objectives: [
            "Explain spatial and temporal partitioning",
            "Describe major frames, partition windows and health monitoring",
            "Use APEX ports for inter-partition communication",
          ],
          estMinutes: 20,
        },
        {
          slug: "redundancy-and-voting",
          title: "Redundancy and Voting Architectures",
          summary: "Dual, triple and dissimilar redundancy, voting and monitoring.",
          objectives: [
            "Compare duplex, triplex and command/monitor architectures",
            "Design a voter and handle sensor disagreement",
            "Explain dissimilar redundancy and common-cause failures",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "avionics-standards",
      title: "Certification Standards",
      summary: "The process framework for airborne software and hardware.",
      lessons: [
        {
          slug: "do-178c",
          title: "DO-178C Software Assurance",
          summary: "Design assurance levels, objectives, traceability and structural coverage.",
          objectives: [
            "Explain DAL A–E and their objectives",
            "Build traceability from requirements to code and tests",
            "Explain MC/DC and why it is required at DAL A",
          ],
          estMinutes: 22,
        },
        {
          slug: "do-254-hardware",
          title: "DO-254 and Complex Electronic Hardware",
          summary: "Assurance for FPGAs and ASICs.",
          objectives: [
            "Explain when DO-254 applies",
            "Describe hardware requirements-based verification",
            "Relate DO-254 to firmware that runs on custom logic",
          ],
          estMinutes: 20,
        },
        {
          slug: "arp4754a-arp4761",
          title: "ARP4754A and ARP4761: System Safety Process",
          summary: "Aircraft and system development, FHA, PSSA, SSA and FTA.",
          objectives: [
            "Place software and hardware assurance in the system process",
            "Explain FHA, PSSA and SSA",
            "Read a simple fault tree and compute failure probability",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "avionics-buses",
      title: "Avionics Data Buses",
      summary: "How avionics equipment communicates.",
      lessons: [
        {
          slug: "arinc-429",
          title: "ARINC 429",
          summary: "Labels, words, SSM and the unidirectional bus.",
          objectives: [
            "Decode an ARINC 429 word: label, SDI, data, SSM, parity",
            "Explain the one-transmitter, many-receivers topology",
            "Handle BNR and BCD data encodings",
          ],
          estMinutes: 18,
        },
        {
          slug: "mil-std-1553",
          title: "MIL-STD-1553",
          summary: "Command/response bus, bus controller and remote terminals.",
          objectives: ["Describe BC, RT and BM roles", "Explain command, data and status words", "Reason about redundancy with dual buses"],
          estMinutes: 20,
        },
        {
          slug: "afdx-arinc-664",
          title: "AFDX / ARINC 664 Part 7",
          summary: "Deterministic switched Ethernet with virtual links.",
          objectives: [
            "Explain virtual links, BAG and jitter limits",
            "Describe redundant networks and integrity checking",
            "Compare AFDX with TSN",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "avionics-practice",
      title: "Engineering for Certification",
      summary: "Writing software that can be certified.",
      lessons: [
        {
          slug: "deterministic-scheduling-wcet",
          title: "Deterministic Scheduling and WCET",
          summary: "Cyclic executives, rate-monotonic analysis and worst-case execution time.",
          objectives: [
            "Build a cyclic executive schedule",
            "Apply rate-monotonic schedulability analysis",
            "Explain static vs measurement-based WCET analysis and multicore interference",
          ],
          estMinutes: 20,
        },
        {
          slug: "coding-standards-static-analysis",
          title: "Coding Standards and Static Analysis",
          summary: "MISRA C, CERT C and sound static analysis for high-assurance code.",
          objectives: [
            "Apply key MISRA C rules and the deviation process",
            "Explain what sound static analysis can prove",
            "Integrate static analysis into a certification workflow",
          ],
          estMinutes: 20,
        },
      ],
    },
  ],
};
