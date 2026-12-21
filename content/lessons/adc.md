## From volts to numbers

An analog-to-digital converter (ADC) compares an input voltage against a reference and produces a
number. Most MCU ADCs are **successive-approximation (SAR)** converters. They sample the input onto
a small capacitor, then binary-search for the code whose voltage matches, one bit per clock.

Three numbers describe the result:

- **Resolution** N: the number of bits, giving 2^N codes. 12 bits gives 4096 codes, 0–4095.
- **Reference voltage** V_REF: the input voltage that corresponds to full scale. On many MCUs it is
  the analog supply VDDA, or a separate VREF+ pin.
- **LSB size**: V_REF / 2^N. At 12 bits and 3.3 V, about 0.8 mV.

## Converting counts to volts

```text
V_in ≈ raw × V_REF / 4095        (12-bit; many vendor app notes use full scale = 4095)
```

Some texts divide by 4096 instead. The difference is one LSB at full scale, far below the ADC's real
errors, so pick one convention and use it everywhere. In firmware, integer millivolts avoid floating
point:

```c
/* Raw 12-bit count to millivolts, rounded, without floating point. */
static uint32_t adc_to_mv(uint32_t raw, uint32_t vref_mv)
{
    return (raw * vref_mv + 4095u / 2u) / 4095u;
}
```

With `vref_mv = 3300`, a raw value of 1241 gives 1000 mV and 2048 gives 1650 mV.

**The reference is part of the measurement.** If V_REF is the 3.3 V supply and the supply is
actually 3.25 V, every reading is 1.5 % wrong. Many MCUs have an internal bandgap reference
(`VREFINT` on STM32) whose value was measured at the factory and stored in system memory. Measuring
VREFINT lets firmware compute the real supply:

```text
VDDA = V_cal × VREFINT_CAL / VREFINT_raw
```

where `V_cal` is the supply voltage at which the calibration was taken (3.3 V on STM32F4, 3.0 V on
many newer STM32 families; the datasheet says which). Ratiometric sensors such as potentiometers and
bridge circuits supplied from the same VDDA need no correction at all, because their output scales
with the reference.

## Sampling time and source impedance

During the sampling phase, a switch connects the input pin to the ADC's sampling capacitor (a few
picofarads). The capacitor must charge to within a fraction of an LSB of the input voltage before
the switch opens. It charges through the source's output resistance plus the ADC's internal switch
resistance, so it behaves like an RC circuit:

```text
t_sample ≥ (R_source + R_ADC) × C_ADC × ln(2^(N+2))      (settles to within 1/4 LSB)
```

Worked example, using component values of the order given in STM32F4 datasheets (C_ADC ≈ 4 pF,
R_ADC up to 6 kΩ) and a sensor behind a 20 kΩ / 20 kΩ divider (10 kΩ source resistance):

```text
t ≥ (10 kΩ + 6 kΩ) × 4 pF × ln(2^14) = 16 kΩ × 4 pF × 9.70 ≈ 0.62 µs
```

At a 21 MHz ADC clock that is 13 cycles, so you would select the next available sampling time, 15
cycles. With the shortest setting (3 cycles) the capacitor would not finish charging, and readings
would come out low and depend on the previously sampled channel.

Options when the source impedance is high:

- **Longer sampling time**, if the sample rate allows.
- **A capacitor at the ADC pin** (for example 10–100 nF to ground) that acts as a charge reservoir,
  provided the sampling rate is low enough for it to recharge between conversions.
- **An op-amp buffer** for fast, accurate sampling of high-impedance sources.

## Noise and how to reduce it

Every real ADC reading includes noise: from the supply, from digital switching nearby, from the
reference and from the converter itself. A 12-bit ADC rarely delivers 12 noise-free bits; datasheets
quote the **effective number of bits** (ENOB), which is often one or two bits lower.

Hardware comes first:

- Give VDDA and VREF+ their own decoupling (and ideally a ferrite or RC filter from the digital
  supply), and keep the analog ground return clean.
- Keep fast digital signals away from analog traces.
- Add an **anti-aliasing filter** (at least a simple RC) in front of the pin. Anything above half the
  sample rate folds back into the measurement as a false low-frequency signal.
- Trigger conversions from a timer, at a fixed rate and away from known noisy moments (for example,
  not exactly on a PWM edge).

Then software:

**Averaging** N samples reduces uncorrelated noise by a factor of √N: 16 samples give 4× less noise.

**Oversampling and decimation** turn noise into resolution. If the input noise is at least about one
LSB, summing 4^k samples and shifting right by k gives k extra bits:

```c
/* Oversample 16x and decimate: sixteen 12-bit samples -> one 14-bit result. */
static uint16_t adc_read_14bit(void)
{
    uint32_t sum = 0;
    for (int i = 0; i < 16; i++) {
        sum += adc_read_raw();
    }
    return (uint16_t)((sum + 2u) >> 2);   /* 16 = 4^2 samples buy 2 extra bits; +2 rounds */
}
```

Without noise, every sample would read the same code and averaging would gain nothing; that is why
the technique needs some noise (or deliberately added dither). Oversampling trades sample rate for
resolution: 16× oversampling at 1 MHz gives 62.5 kHz of 14-bit data. Some ADCs, including those on
STM32L4 and G4 parts, do this in hardware.

**Filtering** in the time domain: a moving average over the last N samples, or an exponential moving
average (`y += (x − y) / 2^k`), which needs only one stored value. Both trade response time for
smoothness, so choose the filter from the signal's bandwidth, not by eye.

## Putting it together

A typical continuous-sampling design:

1. A timer generates a trigger at the sample rate.
2. The trigger starts a conversion (or a scan over several channels) in hardware.
3. DMA moves each result into a circular buffer without interrupting the CPU (see the DMA lesson).
4. A half-transfer or transfer-complete interrupt hands a block of samples to processing code, which
   filters and converts them.

Calibrate where it matters. Many ADCs have a built-in self-calibration that should run after power-up
(on STM32 families that support it, before enabling the ADC). For absolute accuracy, measure known
reference voltages during production test and store offset and gain corrections.

## References

- W. Kester (ed.), *Data Conversion Handbook* (Analog Devices / Newnes, 2005).
- STMicroelectronics, *AN2834: How to get the best ADC accuracy in STM32 microcontrollers*.
