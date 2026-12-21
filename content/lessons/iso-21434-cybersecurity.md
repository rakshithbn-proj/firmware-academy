## Why a cybersecurity engineering standard

Vehicles are networked computers with brakes. Published research has shown remote attacks through
telematics and infotainment units reaching safety-relevant buses, and thieves now steal cars by injecting
CAN frames through wiring that can be reached from outside the vehicle. Security can't be added at the
end of development; it has to be engineered into each item from the concept phase and maintained for the
vehicle's whole life.

**ISO/SAE 21434** (published in 2021) defines that engineering process for road vehicles. Like ISO 26262
for safety, it describes processes and work products, not specific technologies: it tells you to analyse
threats and justify your controls, not which cipher to use. **UN Regulation No. 155** makes a certified
**cybersecurity management system (CSMS)** a condition of type approval in the markets that apply it, and
ISO/SAE 21434 is the usual way to show such a system exists.

## What the standard covers

- **Organisational cybersecurity management**: policy, responsibilities, competence, a security culture,
  and tool management.
- **Project-dependent management**: a cybersecurity plan per item, the **cybersecurity case** (the
  argument that the item is secure enough), and assessments.
- **Distributed development**: a **cybersecurity interface agreement** with each supplier saying who does
  which activity and work product.
- **Continual activities**: cybersecurity monitoring (collecting information about new threats and
  vulnerabilities), event assessment, vulnerability analysis and management.
- **Concept, development and validation**: item definition, TARA, cybersecurity goals and concept,
  requirements, design, verification and testing (including penetration testing).
- **Production, operations, maintenance and decommissioning**: secure manufacturing and key provisioning,
  incident response, updates, and end of support.

## TARA: threat analysis and risk assessment

The **TARA** is the central analysis, playing a role similar to the HARA in ISO 26262. It runs through
these steps for an item:

1. **Asset identification**: what is worth protecting, and which **cybersecurity property** matters:
   confidentiality, integrity or availability. An asset might be "the integrity of the immobiliser
   authorisation message" or "the confidentiality of the SecOC keys".
2. **Threat scenario identification**: how each property could be violated, often guided by a
   catalogue such as STRIDE (spoofing, tampering, repudiation, information disclosure, denial of service,
   elevation of privilege).
3. **Impact rating**: the damage to road users if the threat succeeds, in four categories (safety,
   financial, operational, privacy), each rated severe, major, moderate or negligible.
4. **Attack path analysis**: the steps an attacker would take, from an entry point (OBD port, telematics,
   Bluetooth, an exposed wire) to the asset.
5. **Attack feasibility rating**: how hard each attack path is.
6. **Risk value determination**: combining impact and feasibility into a risk value from 1 to 5.
7. **Risk treatment decision**: avoid the risk (remove the feature), reduce it (add controls), share it
   (for example through contracts or insurance), or retain it, with a justification.

## Rating attack feasibility

The standard offers several ways to rate feasibility. The **attack potential** method, adapted from
ISO/IEC 18045, adds up values for five factors; the more potential an attacker needs, the less feasible the
attack:

```c
/* Attack potential factor values (ISO/SAE 21434 annex, based on ISO/IEC 18045) */
enum elapsed   { ET_1_DAY = 0, ET_1_WEEK = 1, ET_1_MONTH = 4, ET_6_MONTHS = 17, ET_MORE = 19 };
enum expertise { EX_LAYMAN = 0, EX_PROFICIENT = 3, EX_EXPERT = 6, EX_MULTIPLE_EXPERTS = 8 };
enum knowledge { KN_PUBLIC = 0, KN_RESTRICTED = 3, KN_CONFIDENTIAL = 7, KN_STRICTLY_CONF = 11 };
enum window    { WO_UNLIMITED = 0, WO_EASY = 1, WO_MODERATE = 4, WO_DIFFICULT = 10 };
enum equipment { EQ_STANDARD = 0, EQ_SPECIALIZED = 4, EQ_BESPOKE = 7, EQ_MULTI_BESPOKE = 9 };

struct attack_path {
    enum elapsed time; enum expertise expertise; enum knowledge knowledge;
    enum window window; enum equipment equipment;
};

enum feasibility { FEAS_VERY_LOW, FEAS_LOW, FEAS_MEDIUM, FEAS_HIGH };
enum impact { IMP_NEGLIGIBLE, IMP_MODERATE, IMP_MAJOR, IMP_SEVERE };

/* The lower the attack potential needed, the more feasible the attack. */
enum feasibility attack_feasibility(const struct attack_path *a)
{
    unsigned potential = a->time + a->expertise + a->knowledge + a->window + a->equipment;

    if (potential <= 9)  return FEAS_HIGH;
    if (potential <= 13) return FEAS_MEDIUM;
    if (potential <= 19) return FEAS_LOW;
    return FEAS_VERY_LOW;
}
```

The factors mean: **elapsed time** to find and carry out the attack; attacker **expertise** (layman,
proficient, expert, several experts); **knowledge of the item** needed (public, restricted, confidential,
strictly confidential); **window of opportunity** (how much and how long access to the vehicle is needed);
and **equipment** (standard, specialised, bespoke). Alternatives in the standard rate feasibility from
CVSS exploitability metrics or simply from the attack vector (network, adjacent, local, physical), which
suits early concept work when details are unknown.

The standard leaves the **risk matrix**, which turns impact and feasibility into a risk value, to each
organisation. An example matrix, not taken from the standard:

```c
/* EXAMPLE risk matrix: the standard leaves the matrix to the organisation.
 * Risk value 1 (lowest) .. 5 (highest). */
static const uint8_t risk_matrix[4][4] = {
    /*               very low  low  medium  high */
    /* negligible */ { 1,       1,   1,      1 },
    /* moderate   */ { 1,       2,   2,      3 },
    /* major      */ { 1,       2,   3,      4 },
    /* severe     */ { 2,       3,   4,      5 },
};

uint8_t risk_value(enum impact impact, enum feasibility feasibility)
{
    return risk_matrix[impact][feasibility];
}
```

What matters is that the matrix and the treatment rules (for example "risk 4 and 5 must be reduced") are
defined once, before analysis, and applied consistently across projects.

## A worked example

Take an immobiliser and door-unlock function whose "key authorised" message travels on a CAN bus that also
reaches the headlamps.

- **Asset**: integrity of the "key authorised" message.
- **Threat scenario**: an attacker injects a forged message so the vehicle unlocks and starts without the
  key, and steals it.
- **Impact**: financial impact on the owner, rated **severe** in this analysis.
- **Attack path**: remove a headlamp from outside the car, connect to the CAN wires behind it, send the
  forged frame with a ready-made injection device.

| Factor | Before controls | After controls |
|---|---|---|
| Elapsed time | ≤ 1 day (0): the device exists | ≤ 6 months (17): a key must be extracted from the HSM |
| Expertise | Layman (0) | Expert (6) |
| Knowledge of the item | Public (0) | Confidential (7) |
| Window of opportunity | Easy (1): parked car in a street | Easy (1) |
| Equipment | Specialised (4) | Bespoke (7) |
| **Attack potential** | **5 → high feasibility** | **38 → very low feasibility** |
| Risk value (example matrix, severe impact) | 5 | 2 |

The treatment decision is **reduce**, through a **cybersecurity goal**: "The authenticity and integrity of
vehicle access authorisation messages shall be protected against injection." The cybersecurity concept
then allocates controls to achieve it: SecOC authentication of the message with keys held in the HSM, so a
forged frame without a valid MAC is rejected (see the secure boot and HSM lesson), and a network design
where buses reachable from outside the vehicle don't carry access messages at all. The TARA is repeated
with the controls in place to show the residual risk is acceptable.

When a risk is retained or shared, the standard asks for a **cybersecurity claim** instead of a goal: a
statement, with justification, of why that is acceptable (for example, an attack needs the vehicle to be
dismantled in a workshop, and the impact is negligible).

## From goals to requirements and tests

Cybersecurity goals are refined like safety goals: into a cybersecurity concept, then requirements on
hardware and software, then design and implementation. Verification includes requirement-based tests,
fuzz testing of interfaces such as diagnostic services and Ethernet stacks, vulnerability scanning of
third-party software, and **penetration testing**, where testers attack the real item with the knowledge
of a determined adversary. The standard also defines informative **cybersecurity assurance levels
(CAL 1–4)**, which scale how rigorously these activities are done, based on the potential threat.

## After release

A vehicle stays on the road for fifteen years or more, while new attack techniques appear every month.
ISO/SAE 21434 and UN R155 therefore require activities after production:

- **Cybersecurity monitoring**: watching vulnerability databases, research publications, supplier
  notifications and field data for anything that affects your items.
- **Vulnerability management**: assessing each finding against the TARA and deciding on treatment.
- **Incident response**: a defined process with roles, communication and remediation, usually ending in
  a software update (see the OTA lesson).
- **End of support**: deciding and communicating when an item stops receiving security updates.

UN R155 also lists threats and mitigations in an annex that a manufacturer's analysis is expected to
consider, and requires reporting on monitoring activities to the approval authority.

## Common mistakes

- **Doing the TARA after the design is fixed**, so it documents the design instead of shaping it.
- **Rating feasibility from the developer's knowledge**, forgetting that tools and knowledge leak: an
  attack that needed experts once may now need a device bought online.
- **Changing the risk matrix per project** to make risks come out acceptable.
- **Controls without traceability**: a MAC on a message that no cybersecurity goal requires, while the
  message that needed it is unprotected.
- **No plan for after production**: no monitoring, no incident response, and no way to update the
  vulnerable ECU.

## References

- ISO/SAE 21434:2021, *Road vehicles — Cybersecurity engineering*; Clause 15 (TARA methods) and Annex G (attack feasibility rating).
- UNECE, *UN Regulation No. 155 — Cyber security and cyber security management system*.
- ISO/PAS 5112:2022, *Road vehicles — Guidelines for auditing cybersecurity engineering*.
