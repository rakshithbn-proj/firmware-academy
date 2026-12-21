## Why AUTOSAR exists

A car maker buys ECUs from many suppliers, and each supplier builds on microcontrollers from several
silicon vendors. Before AUTOSAR, every supplier had its own operating system, communication stack and
diagnostic code, so moving a function to another ECU or another chip meant rewriting it. AUTOSAR (AUTomotive
Open System ARchitecture), a partnership of car makers, suppliers and tool vendors, standardises the
software architecture of an ECU, the interfaces between its layers, and the exchange formats for its
configuration. The **Classic Platform** targets deeply embedded ECUs: microcontrollers, static
configuration, hard real-time deadlines and safety requirements up to ASIL D.

## The layers

```
+--------------------------------------------------+
|   Application layer: software components (SWCs)  |
+--------------------------------------------------+
|            RTE (runtime environment)             |
+---------------------------------------+----------+
| Services: OS, COM, PduR, Dcm, Dem,    |          |
|   NvM, EcuM, BswM, ComM, WdgM, Csm    | Complex  |
+---------------------------------------+ device   |
| ECU abstraction: CanIf, LinIf, EthIf, | drivers  |
|   IoHwAb, MemIf                       |          |
+---------------------------------------+          |
| MCAL: Can, Lin, Eth, Dio, Adc, Pwm,   |          |
|   Spi, Fls, Mcu, Port, Gpt, Wdg       |          |
+---------------------------------------+----------+
|                 Microcontroller                  |
+--------------------------------------------------+
```

- **MCAL** (microcontroller abstraction layer): drivers for the chip's peripherals, usually supplied by
  the silicon vendor. Everything above it is independent of the microcontroller.
- **ECU abstraction layer**: hides how the ECU board is built. `CanIf` gives a common interface to any
  CAN controller, internal or external over SPI; `IoHwAb` maps ECU signals such as "brake pedal switch" to
  MCAL channels.
- **Services layer**: the operating system (OSEK-based AUTOSAR OS), communication (COM, PduR, ComM),
  diagnostics (Dcm for UDS, Dem for DTCs), memory (NvM), mode and state management (EcuM, BswM),
  watchdog management (WdgM) and crypto (Csm).
- **Complex device drivers**: a sanctioned escape hatch for hardware with tight timing or no standard
  module, for example an injection controller or a sensor with a custom protocol. They may reach the
  hardware directly.
- **RTE**: connects software components to each other and to the basic software (BSW).

## Software components and the virtual function bus

Application functions are written as **software components (SWCs)** with typed **ports**. A sender-receiver
port carries data elements (a vehicle speed, a torque request); a client-server port offers or calls
operations (read a calibration value, request a reset). Designers first connect components on a **virtual
function bus (VFB)**, without saying which ECU each one runs on. Only later are components mapped to
ECUs; if two connected components end up on different ECUs, the RTE and COM carry the data over the bus
instead of through memory, and the component code does not change.

Each SWC contains **runnables**, functions the RTE calls when an event occurs: a timing event (every 10
ms), data received, an operation invoked by a client, or initialisation. The configuration maps runnables to
OS tasks, which sets their priority and timing.

## The RTE API

The RTE is generated for each ECU from its configuration. A component reads and writes its ports only
through generated functions whose names follow a fixed pattern: `Rte_Read_<port>_<dataElement>`,
`Rte_Write_<port>_<dataElement>`, `Rte_Call_<port>_<operation>`. A runnable for a simple speed limiter:

```c
#define SPEED_LIMIT_RAW  13000u  /* 130.00 km/h at 0.01 km/h per bit */

/* Runnable mapped by configuration to a 10 ms timing event. It knows nothing
 * about CAN IDs, byte positions or which ECU sends the speed. */
void SpeedLimiter_Run10ms(void)
{
    uint16 speed;
    sint16 torque = 0;

    if (Rte_Read_VehicleSpeed_Value(&speed) == RTE_E_OK && speed > SPEED_LIMIT_RAW)
        torque = (sint16)(-(sint32)(speed - SPEED_LIMIT_RAW) / 10);

    (void)Rte_Write_TorqueRequest_Value(torque);
}
```

`uint16` and `sint16` are AUTOSAR's platform types. The return value matters. Depending on configuration,
`Rte_Read` can report that the speed has never been received (`RTE_E_NEVER_RECEIVED`) or that COM's
reception timeout expired (`RTE_E_MAX_AGE_EXCEEDED`), and the component must then choose a safe default,
here no intervention. The generated `Rte_Read_VehicleSpeed_Value` may copy from a buffer that COM
fills from a CAN frame, or from a variable written by another component on the same ECU: the component
can't tell, which is the point.

These are **explicit** accesses: each call reads or writes at that moment. With **implicit** access
(`Rte_IRead_<runnable>_<port>_<dataElement>`), the RTE copies the inputs once before the runnable starts and
the outputs once after it ends, so a runnable sees consistent values even if it is preempted. The cost is
extra copies and RAM.

## The communication stack

When the brake controller's speed reaches the speed limiter on another ECU, it passes through several
modules on each side:

```
Sender ECU:   SWC -> RTE -> COM -> PduR -> CanIf -> Can driver -> bus
Receiver ECU: bus -> Can driver -> CanIf -> PduR -> COM -> RTE -> SWC
Diagnostics:  Dcm <-> PduR <-> CanTp <-> CanIf     (segmented messages, ISO-TP)
```

- **COM** packs signals into I-PDUs (the payload of a frame), handles transmission modes (periodic, on
  change, mixed), timeouts for received signals, and update bits.
- **PduR** (PDU router) routes PDUs between modules. In a gateway ECU it can forward a PDU from one bus to
  another without COM unpacking it.
- **CanIf** maps PDUs to CAN identifiers and hardware buffers; **CanTp** segments messages longer than one
  frame.

The packing that COM does is configured, not hand-coded, but understanding it helps when you debug a
signal that arrives scaled or shifted wrongly. For a little-endian (Intel) signal:

```c
/* Write a little-endian (Intel) signal of up to 32 bits into a PDU.
 * start_bit is the signal's least significant bit, counted from bit 0 of byte 0. */
void com_pack_le(uint8 *pdu, uint16 start_bit, uint8 length, uint32 value)
{
    for (uint8 i = 0; i < length; i++) {
        uint16 bit = (uint16)(start_bit + i);
        uint8 mask = (uint8)(1u << (bit % 8u));
        if (value & (1ul << i))
            pdu[bit / 8u] |= mask;
        else
            pdu[bit / 8u] &= (uint8)~mask;
    }
}

uint32 com_unpack_le(const uint8 *pdu, uint16 start_bit, uint8 length)
{
    uint32 value = 0;
    for (uint8 i = 0; i < length; i++) {
        uint16 bit = (uint16)(start_bit + i);
        if (pdu[bit / 8u] & (1u << (bit % 8u)))
            value |= 1ul << i;
    }
    return value;
}

/* A signed signal arrives as raw bits: copy the sign bit upwards. */
sint32 com_sign_extend(uint32 raw, uint8 length)
{
    uint32 sign = 1ul << (length - 1u);
    return (sint32)((raw ^ sign) - sign);
}
```

Packing a 16-bit speed of 12345 at bit 0, a 12-bit signed temperature of −40 at bit 16, a flag at bit 28
and a 19-bit odometer value of 300000 at bit 29 gives the payload `39 30 d8 1f 7c 92 00 00`, the same bytes a
DBC-based tool produces for that layout. Big-endian (Motorola) signals are laid out differently, and tools
disagree about which bit they call the start bit (DBC files give the most significant bit), so a signal
converted from a DBC file to ARXML is a classic source of errors. Scaling (physical = raw × factor +
offset) is part of the signal's description too.

## Configuration and code generation

Classic AUTOSAR is configured, not programmed, below the application layer. The methodology:

1. **System description**: the network, all components, their connections and their mapping to ECUs,
   written in ARXML (AUTOSAR XML), usually by the car maker.
2. **ECU extract**: the part of the system description relevant to one ECU, handed to its supplier.
3. **ECU configuration**: the supplier configures each BSW module with a configuration tool (which COM
   signals exist, OS tasks and their priorities, NvM blocks, DTCs and their debounce settings).
4. **Generation**: generators produce the RTE and the configuration code (`*_Cfg.c`, `*_PBcfg.c`) for each
   module, which is compiled with the static BSW code and the application components.

Because almost everything is static, memory use and timing are known at build time, which makes Classic
suitable for safety analysis and certification. The price is long tool chains and slow iteration: adding
a signal means changing ARXML, regenerating and rebuilding.

## Other services you will meet

- **NvM** stores data blocks in non-volatile memory through MemIf and Fee (flash EEPROM emulation) or Ea
  (external EEPROM), with redundancy and CRCs configured per block.
- **Dem** records diagnostic events and DTCs; **Dcm** implements UDS and reads Dem's data (see the UDS
  lesson).
- **EcuM** and **BswM** handle start-up, shutdown and mode changes; **ComM** decides when buses may sleep.
- **WdgM** supervises that runnables run often enough and in the right order, and stops triggering the
  watchdog if they don't (see the safety mechanisms lesson).
- **OS** features include scalability classes, memory protection between OS-applications (for freedom
  from interference between ASIL levels) and timing protection.

## Common mistakes

- **Using a signal before it was received**: ignoring `Rte_Read`'s return value and acting on an
  initial value of zero.
- **Bypassing the RTE** with a global variable shared between components, which breaks remapping to
  another ECU and hides the dependency from timing and safety analysis.
- **Editing generated code** instead of the configuration; the next generation overwrites the change.
- **Mismatched signal layouts** between sender and receiver ECUs (byte order, start bit, scaling), often
  from converting between DBC and ARXML.
- **Runnables mapped to the wrong task**, so a 10 ms function runs at the priority of a background task
  and misses its deadline under load.

## References

- AUTOSAR, *Layered Software Architecture* (AUTOSAR_EXP_LayeredSoftwareArchitecture), Classic Platform.
- AUTOSAR, *Virtual Functional Bus* (AUTOSAR_EXP_VFB) and *Specification of RTE Software* (AUTOSAR_SWS_RTE).
- AUTOSAR, *Specification of Communication* (AUTOSAR_SWS_COM) and *Specification of PDU Router* (AUTOSAR_SWS_PDURouter).
- AUTOSAR, *Specification of Operating System* (AUTOSAR_SWS_OS), on mapping runnables to tasks.
