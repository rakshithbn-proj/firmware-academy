## Hardware needs design assurance too

DO-178C governs airborne software, but much of the logic in modern avionics isn't software. FPGAs
implement bus interfaces, motor control loops, voters and monitors; ASICs implement network switches and
signal processing. A design error in an FPGA can be as dangerous as a software bug, and just as impossible
to find by testing alone once the design is complex. **DO-254**, *Design Assurance Guidance for Airborne
Electronic Hardware* (published by RTCA in 2000, with EUROCAE as ED-80), applies the same idea as DO-178C
to hardware: a disciplined, evidenced development process whose rigour depends on how critical the hardware
is.

## When DO-254 applies

Certification authorities recognise DO-254 through advisory material: the FAA's AC 20-152A and EASA's
matching AMC 20-152A. In practice, DO-254 is applied to **custom micro-coded components**: FPGAs, PLDs and
ASICs whose function is defined by a design (HDL code, netlists, configuration) that the applicant develops.
Commercial off-the-shelf devices such as microprocessors, memories and standard interface chips are handled
differently, mainly through component selection, usage-domain analysis and service experience rather than
by reproducing their design life cycle.

The hardware's **design assurance level (DAL)** comes from the system safety assessment, exactly as for
software: DAL A for hardware whose anomalous behaviour could contribute to a catastrophic failure condition,
down to DAL E for no safety effect.

**Simple** hardware can be shown correct by a comprehensive combination of tests and analyses under all
foreseeable operating conditions; it needs less process. Anything else is **complex** and needs the full
design assurance process. Most FPGAs with state machines, arithmetic or embedded processors are complex.

## The hardware design life cycle

DO-254 describes planning, then design processes supported by integral processes that run throughout:

| Design processes | Integral (supporting) processes |
|---|---|
| Requirements capture | Validation (are the requirements right and complete?) |
| Conceptual design | Verification (does the hardware meet them?) |
| Detailed design (HDL) | Configuration management |
| Implementation (synthesis, place and route, the programmed device) | Process assurance |
| Production transition | Certification liaison |

Key documents:

- **PHAC** (Plan for Hardware Aspects of Certification): the hardware equivalent of DO-178C's PSAC,
  agreed with the authority early.
- **Hardware requirements**, design data and verification plans, procedures and results.
- **Hardware configuration index** and the **hardware accomplishment summary (HAS)**, which tells the
  authority what was done and that the plans were followed.

**Derived requirements**, those not traceable to higher-level requirements (a choice of clock domain
crossing scheme, a reset behaviour), must be fed back to the system safety process, just as derived
software requirements are.

## Requirements-based verification

DO-254 verification is driven by requirements, not by the design:

- Every hardware requirement is verified by test, analysis or review, with traceability in both
  directions.
- Testing in **simulation** (on the HDL or the post-layout netlist) is useful but not sufficient: the
  requirements must also be verified on the **actual device**, programmed and running, because synthesis,
  timing and the physical device can change behaviour.
- Tests must cover normal ranges and abnormal conditions: invalid inputs, error injection, reset during
  operation, clock and timing corners.

For DAL A and B, DO-254's Appendix B asks for **additional design assurance**, chosen and justified by the
applicant. Common choices are:

- **Elemental analysis**: showing that the requirements-based tests exercise every element of the design,
  often by measuring HDL code coverage in simulation and analysing anything not covered. This plays a role
  similar to structural coverage in DO-178C.
- **Architectural mitigation**: designing so that an error in one part is caught elsewhere, for example
  dissimilar monitors.
- **Formal methods**: proving properties of the design mathematically.
- **Safety-specific analysis**: analysing the design's behaviour for the failure modes that matter to
  safety.

## Tools

Synthesis, place-and-route and simulation tools can introduce or hide errors. DO-254 requires a **tool
assessment**: if a tool's output isn't independently verified, the tool may need qualification. A common
argument for synthesis tools is that the programmed device is tested against the requirements, so a
synthesis error would be caught; that only works if the hardware tests are thorough enough. Simulation
tools used to claim verification credit need similar care.

## Where firmware and hardware meet

Firmware engineers often work right at the DO-254/DO-178C boundary:

- **Soft-core processors** in an FPGA: the processor's HDL (often licensed IP) is hardware under DO-254;
  the software running on it is under DO-178C. Both need assurance at the DAL the function requires.
- **Third-party IP cores**: a licensed Ethernet MAC or memory controller is part of the hardware design.
  Its supplier's data, usage restrictions and verification evidence must support the hardware's DAL.
- **Hardware/software interface**: register maps, interrupt behaviour, reset values and timing must be
  specified in one controlled document that both teams verify against. Many integration bugs live here.
- **Drivers as verification**: software tests that exercise the FPGA through its registers on the real
  board can contribute to device-level hardware verification if they are planned, traced and controlled as
  such.
- **Microcode and configuration data**: lookup tables, filter coefficients and bitstreams loaded at run
  time are part of the hardware configuration and need configuration control and verification.

## Single event upsets

At cruise altitude, neutrons from cosmic rays can flip bits in memory cells. In an SRAM-based FPGA the
configuration memory is SRAM, so an upset can change the circuit itself until the device is reconfigured.
Hardware and firmware mitigations include:

- choosing flash-based or antifuse FPGAs, whose configuration is much less susceptible, for critical
  functions;
- **configuration scrubbing**: periodically reading back the configuration, checking it against stored
  ECC or CRCs, and rewriting corrupted frames;
- ECC on user memories, triple modular redundancy for critical registers, and watchdogs that detect a
  misbehaving circuit;
- including upset rates in the safety analysis instead of assuming they don't happen.

## Common mistakes

- **Verification only in simulation**, never on the programmed device under realistic timing.
- **Undocumented hardware/software interface changes**, so the driver and the FPGA disagree about a
  register bit after a revision.
- **Treating licensed IP as a black box** without the evidence needed for the hardware's DAL.
- **Derived requirements that never reach the safety assessment**, such as an unspecified output state
  during reset.
- **Ignoring single event upsets** in SRAM-based FPGAs used for safety functions.

## References

- RTCA DO-254 / EUROCAE ED-80, *Design Assurance Guidance for Airborne Electronic Hardware* (2000).
- FAA Advisory Circular AC 20-152A, *Development Assurance for Airborne Electronic Hardware* (2020), and EASA AMC 20-152A.
- JEDEC JESD89, *Measurement and Reporting of Alpha Particle and Terrestrial Cosmic Ray-Induced Soft Errors in Semiconductor Devices*, on single event upsets.
