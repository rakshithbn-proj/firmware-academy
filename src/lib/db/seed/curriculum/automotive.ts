import type { SeedTrack } from "./types";

export const automotive: SeedTrack = {
  slug: "automotive",
  title: "Automotive System Design",
  description: "Vehicle E/E architecture, AUTOSAR, in-vehicle networks, ISO 26262 functional safety, cybersecurity, OTA and diagnostics.",
  icon: "car",
  modules: [
    {
      slug: "automotive-architecture",
      title: "Vehicle E/E Architecture",
      summary: "How modern vehicles are organised electrically and in software.",
      lessons: [
        {
          slug: "vehicle-ee-architecture",
          title: "Vehicle E/E Architecture: From ECUs to Zonal",
          summary: "Distributed ECUs, domain controllers, zonal architectures and the software-defined vehicle.",
          objectives: [
            "Compare distributed, domain and zonal E/E architectures",
            "Explain the drivers behind central compute and zonal gateways",
            "Reason about wiring, latency and failure isolation trade-offs",
          ],
          estMinutes: 20,
        },
        {
          slug: "autosar-classic",
          title: "AUTOSAR Classic",
          summary: "Layered architecture, the RTE, BSW modules and configuration.",
          objectives: [
            "Describe the AUTOSAR Classic layers and the RTE",
            "Explain the role of COM, PduR, CanIf and the MCAL",
            "Understand configuration-driven code generation",
          ],
          estMinutes: 20,
        },
        {
          slug: "autosar-adaptive",
          title: "AUTOSAR Adaptive and Service-Oriented Architecture",
          summary: "POSIX-based platforms, ara::com and SOME/IP services.",
          objectives: [
            "Contrast Adaptive with Classic AUTOSAR",
            "Explain service discovery and ara::com communication",
            "Decide which functions belong on Classic vs Adaptive",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "automotive-networks",
      title: "In-Vehicle Networks",
      summary: "The buses that connect a vehicle.",
      lessons: [
        {
          slug: "can-fd-and-xl",
          title: "CAN FD and CAN XL",
          summary: "Higher data rates, larger payloads and what changes for firmware.",
          objectives: [
            "Explain the CAN FD bit-rate switch and 64-byte payloads",
            "Compute bus load for a message set",
            "Describe CAN XL and where it fits",
          ],
          estMinutes: 18,
        },
        {
          slug: "automotive-ethernet",
          title: "Automotive Ethernet, SOME/IP and TSN",
          summary: "100BASE-T1, service-oriented communication and time-sensitive networking.",
          objectives: [
            "Explain why single-pair Ethernet suits vehicles",
            "Describe SOME/IP serialization and service discovery",
            "Explain TSN features such as gPTP and scheduled traffic",
          ],
          estMinutes: 20,
        },
        {
          slug: "lin-and-flexray",
          title: "LIN and FlexRay",
          summary: "Low-cost sub-buses and deterministic time-triggered communication.",
          objectives: [
            "Describe LIN master/slave scheduling",
            "Explain FlexRay's static and dynamic segments",
            "Choose between LIN, CAN and FlexRay for a function",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "functional-safety",
      title: "Functional Safety",
      summary: "Designing systems whose failures don't hurt people.",
      lessons: [
        {
          slug: "iso-26262-fundamentals",
          title: "ISO 26262 Fundamentals",
          summary: "Hazard analysis, ASILs, safety goals and the safety lifecycle.",
          objectives: [
            "Perform a simple HARA and assign an ASIL",
            "Trace safety goals to technical safety requirements",
            "Explain ASIL decomposition and freedom from interference",
          ],
          estMinutes: 22,
        },
        {
          slug: "firmware-safety-mechanisms",
          title: "Safety Mechanisms in Firmware",
          summary: "Watchdogs, memory protection, end-to-end protection, lockstep and self-tests.",
          objectives: [
            "Select safety mechanisms for common fault models",
            "Implement end-to-end (E2E) protection for messages",
            "Explain lockstep cores, MPU partitioning and startup self-tests",
          ],
          estMinutes: 20,
        },
        {
          slug: "sotif-iso-21448",
          title: "SOTIF (ISO 21448)",
          summary: "Safety of the intended functionality for sensing and automation.",
          objectives: [
            "Distinguish SOTIF hazards from malfunctions",
            "Describe triggering conditions and known/unknown scenarios",
            "Explain verification strategies for perception systems",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "automotive-security-updates",
      title: "Cybersecurity and Updates",
      summary: "Protecting vehicles and updating them safely.",
      lessons: [
        {
          slug: "iso-21434-cybersecurity",
          title: "ISO/SAE 21434 Cybersecurity Engineering",
          summary: "TARA, cybersecurity goals and the regulatory context (UN R155).",
          objectives: [
            "Perform a simple threat analysis and risk assessment",
            "Derive cybersecurity goals and controls",
            "Explain the role of UN R155 and a CSMS",
          ],
          estMinutes: 20,
        },
        {
          slug: "ecu-secure-boot-hsm",
          title: "Secure Boot and HSMs in ECUs",
          summary: "Hardware security modules, key storage and SecOC.",
          objectives: [
            "Describe an HSM's role in secure boot and key storage",
            "Explain SecOC message authentication on CAN",
            "Plan key provisioning in production",
          ],
          estMinutes: 20,
        },
        {
          slug: "vehicle-ota-updates",
          title: "Over-the-Air Updates in Vehicles",
          summary: "Update orchestration, A/B partitions, Uptane and UN R156.",
          objectives: [
            "Design an OTA flow across multiple ECUs",
            "Explain Uptane's director and image repositories",
            "Handle failed updates and rollback safely",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "automotive-diagnostics",
      title: "Diagnostics and Flashing",
      summary: "Talking to ECUs in the workshop and on the line.",
      lessons: [
        {
          slug: "uds-diagnostics",
          title: "UDS Diagnostics (ISO 14229)",
          summary: "Services, sessions, security access and DTCs.",
          objectives: [
            "Explain UDS services such as 0x10, 0x22, 0x27 and 0x31",
            "Describe diagnostic sessions and security access",
            "Store and report DTCs with freeze frames",
          ],
          estMinutes: 20,
        },
        {
          slug: "can-bootloader-flashing",
          title: "Bootloaders and Flashing over CAN",
          summary: "ISO-TP, the flash sequence and memory layout for reprogrammable ECUs.",
          objectives: [
            "Explain ISO-TP segmentation and flow control",
            "Trace a standard UDS reprogramming sequence",
            "Design the bootloader/application split and validity checks",
          ],
          estMinutes: 20,
        },
      ],
    },
  ],
};
