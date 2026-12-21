## The question

> "Design a battery-powered environmental data logger. It measures temperature and humidity, stores the
> readings, and makes them available to a phone app. Walk me through it."

This lesson works through the question the way a strong senior candidate would, following the structure
from the system design interview lesson: requirements, constraints, architecture, the numbers, failure
modes, and trade-offs. The figures below are typical datasheet-style values used for illustration. In an
interview, say that you'd replace them with the chosen parts' datasheet numbers and with measurements.

## 1. Clarify requirements

Ask before drawing anything. Suppose the interviewer answers:

| Question | Answer |
|---|---|
| Sampling rate? | Once a minute |
| Accuracy? | ±0.3 °C, ±3 % RH is fine (a common digital sensor) |
| Battery life? | At least 2 years, no battery change |
| Battery? | Small device: a CR2032 coin cell |
| Data retention? | Keep a year of readings on the device |
| How does data leave the device? | Bluetooth Low Energy (BLE) to a phone app, roughly daily |
| Environment? | Indoor and cold storage, −20 °C to +50 °C |
| Updates? | Firmware updates over BLE |
| Volume? | Tens of thousands of units: cost matters |

Also ask what happens if the phone doesn't connect for a week (keep logging; upload when it does) and
whether timestamps must be accurate (yes, to within a minute).

## 2. Architecture

```
  [Temp/RH sensor] --I2C--+
                          |
  [32.768 kHz crystal]--[ BLE SoC: MCU + radio + RTC ]--SPI--[ 8 MB NOR flash ]
                          |
                     [CR2032 + bulk capacitor]
```

- A **BLE system-on-chip** (MCU, radio and RTC in one) keeps cost and board area down.
- A **32.768 kHz crystal** drives the RTC in sleep, for timekeeping and the one-minute wake-up.
- **External SPI NOR flash** for a year of data, because the SoC's internal flash is needed for firmware
  and two update slots.
- A **digital temperature and humidity sensor** on I²C, powered only while measuring if its sleep current
  isn't negligible.
- A **bulk capacitor** across the coin cell, explained in the power section.

## 3. Power budget

Average current decides the battery life, so list every load with its current, how long it lasts and how
often it happens:

```c
struct load {
    const char *name;
    double current_ua;     /* current while active, microamps */
    double active_s;       /* active time per occurrence, seconds */
    double period_s;       /* time between occurrences; 0 = always on */
};

/* Average current of one load in microamps: charge per occurrence / period. */
double load_average_ua(const struct load *l)
{
    if (l->period_s == 0.0)
        return l->current_ua;
    return l->current_ua * l->active_s / l->period_s;
}

/* Battery life in years, after derating the capacity for temperature,
 * self-discharge and end-of-life voltage. */
double battery_life_years(double capacity_mah, double derate, double average_ua)
{
    double hours = capacity_mah * derate * 1000.0 / average_ua;
    return hours / (24.0 * 365.0);
}
```

| Load | Current | Active time | Every | Average |
|---|---|---|---|---|
| MCU sleep with RTC running | 2 µA | always | — | 2.000 µA |
| Sensor measurement | 0.5 mA | 10 ms | 60 s | 0.083 µA |
| MCU awake per sample | 3 mA | 5 ms | 60 s | 0.250 µA |
| Flash page program (32 records per 256-byte page) | 15 mA | 3 ms | 32 min | 0.023 µA |
| Flash sector erase (4 KB = 512 records) | 15 mA | 50 ms | 512 min | 0.024 µA |
| BLE advertising, every 2 s | 7 mA | 2 ms | 2 s | 7.000 µA |
| Daily upload connection | 3 mA | 10 s | 1 day | 0.347 µA |
| **Total** | | | | **9.73 µA** |

A CR2032 is rated around 225 mAh. Derating to 80 % for cold, self-discharge and the cut-off voltage gives
180 mAh, so a 2-year life allows at most 10.3 µA on average. The design above lasts about **2.1 years**:
it barely passes, and advertising is three quarters of the budget.

That is the insight the interviewer is looking for. Options: advertise every 10 s instead of 2 s (total
4.13 µA, about **5.0 years**), advertise only during a daily window or after a button press, or let the phone
reconnect at a scheduled time. Each trades connection latency in the app against battery life; with 10 s
advertising, the app may take a few seconds to find the device, which is acceptable here.

Two things not in the table matter just as much:

- **Standby currents of other parts.** A NOR flash left in standby can draw tens of microamps, more than
  everything else combined; it must be put in deep power-down between writes. The same goes for the
  sensor and any regulator.
- **Peak current.** A coin cell has high internal resistance, which rises in the cold. A 15 mA flash erase
  or radio burst can pull its voltage below the brown-out threshold even when the average is tiny. A bulk
  capacitor (hundreds of microfarads, low leakage) supplies the peaks; firmware should avoid overlapping
  radio and flash activity, and check the battery voltage under load before starting an erase.

## 4. Storage

One record per minute is 525 600 records a year. A compact record, 4 bytes of timestamp, 2 bytes of
temperature in hundredths of a degree, 1 byte of humidity and a 1-byte CRC, is 8 bytes, so a year is about
4.2 MB and an 8 MB flash holds nearly two years.

- **Log structure**: a circular log, appended sequentially. When the write pointer reaches a new 4 KB
  sector, erase it first; the oldest data is lost only after the flash is full.
- **Finding the end after a reset**: don't keep the write pointer only in RAM. Scan for the first erased
  record (binary search per sector, since writes are sequential), or include a sequence number in each
  sector header.
- **Power-fail safety**: the CRC lets the reader detect a record that was half-written when the battery
  sagged; the reader skips it rather than reporting garbage.
- **Wear**: with sequential writes, each sector is erased about once every two years, far below NOR
  endurance (typically 100 000 cycles). Wear only becomes a concern if you write small metadata
  repeatedly to the same place, so don't.
- **Buffering**: collect 32 records in RAM and write a whole page, which saves energy, but decide what a
  reset may lose (up to 32 minutes). Writing each record immediately is safer and, from the table, cheap.

## 5. Communication

- Expose a **BLE GATT service**: one characteristic for "records since sequence number N", read in chunks,
  and one for device status (battery voltage, record count, firmware version, last reset cause).
- The phone asks for records after the last sequence number it has, so interrupted transfers resume and
  nothing is sent twice. A day's data is 11.5 KB, which takes a few seconds even at modest BLE throughput.
- **Security**: use BLE pairing with bonding, or application-level authentication, so a passer-by can't
  read the data or start a firmware update.

## 6. Time

A 32.768 kHz crystal with ±20 ppm tolerance can drift up to 1.7 s per day, plus more at temperature
extremes. Store time as seconds since a reference and **set the clock from the phone at every connection**.
Record the correction, so data recorded during a long gap can be adjusted if needed. If the device resets
without a phone nearby, keep counting from the last known time and mark later records as "time uncertain"
until the next sync.

## 7. Firmware updates

Use the SoC vendor's BLE bootloader or an equivalent design: download the new image into a second slot in
internal flash while logging continues, verify its signature, switch on the next reset, and fall back to
the old image if the new one doesn't confirm itself (see the bootloader lessons). Don't start an update
on a low battery: check the voltage under load first.

## 8. Failure modes and testing

| Failure | Detection and handling |
|---|---|
| Sensor doesn't respond | Retry with timeout and I²C bus recovery; log an error record, not a fake value |
| Battery low | Measure under load; warn in the app; stop updates; keep logging until brown-out |
| Brown-out during flash write | CRC on each record; resume at the first valid erased slot |
| Watchdog reset or crash | Record the reset cause and crash data; report it in the status characteristic |
| Flash full | Overwrite oldest data (documented behaviour), or stop, by product decision |
| Phone never connects | Log continuously; data available when it does |

Test with a current profiler on real hardware, temperature chamber runs at −20 °C (where the coin cell is
weakest), accelerated tests of the log wrap-around and power interruption at random points during writes,
and host unit tests of the record format and log scanning.

## Follow-up questions to expect

- *"How would you get to 5 years?"* Reduce advertising, check every standby current, and possibly a larger
  battery; show the table again with the change.
- *"What if the customer wants one-second sampling?"* Sixty times more samples changes the budget and the
  storage: compute it again, and consider buffering in RAM and averaging.
- *"How do you know the battery estimate is right?"* Measure the real current profile of each state, and
  run units in the field with battery voltage reported in their status.
- *"Where is your single point of failure?"* The coin cell under cold, high-current pulses; that's why the
  capacitor and the voltage check exist.

## References

- SD Association, *SD Specifications Part 1: Physical Layer Simplified Specification* (power, write timing and wear behaviour of SD cards).
- littlefs project, *DESIGN.md* (github.com/littlefs-project/littlefs): power-loss resilience and wear levelling on raw flash.
- E. White, *Making Embedded Systems*, 2nd edition (O'Reilly, 2024), chapters on power and updating code.
