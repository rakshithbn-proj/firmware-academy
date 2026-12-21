## Most firmware logic does not need the hardware

A typical firmware bug is not "the UART is broken". It is a state machine taking the wrong
transition, a protocol parser mishandling a split packet, a filter overflowing on a negative input,
or a retry counter never resetting. None of that needs a microcontroller to reproduce. On a PC, a
unit test runs in milliseconds, in CI on every push, under sanitizers and a debugger. On target,
the same test needs a flashed board and a person.

The goal is to arrange the code so that most of it can be tested on the host, and only a thin layer
needs the real chip.

## Structure: a thin hardware layer

```text
┌─────────────────────────────┐
│ Application logic            │  state machines, protocols, control, filters
│ (pure C, no registers)       │  ← unit-tested on the PC
├─────────────────────────────┤
│ HAL interface (.h)           │  hal_uart_write(), hal_gpio_set(), hal_time_ms()
├──────────────┬──────────────┤
│ Target impl  │ Fake impl    │  registers on the chip  |  records calls on the PC
└──────────────┴──────────────┘
```

Rules that make code testable:

- **Logic never touches registers directly.** It calls functions declared in a HAL header.
- **Pass dependencies in** (a struct of function pointers, or link-time selection) instead of calling
  global singletons that cannot be replaced.
- **Make time an input.** A function that calls `HAL_GetTick()` internally is hard to test; one that
  takes `now_ms` as a parameter is trivial to test across a wraparound.
- **Keep ISRs thin.** An ISR that only captures data and posts an event leaves the processing in
  ordinary functions that tests can call.

## Replacing the hardware in tests

Three common techniques, from simplest to most flexible:

**Link-time substitution.** Build tests against `hal_fake.c` instead of `hal_stm32.c`. Both implement
the same header. No code changes, no indirection on the target.

```c
/* hal_fake.c */
static uint8_t tx_log[256]; static size_t tx_len;
void hal_uart_write(const uint8_t *d, size_t n) { memcpy(tx_log + tx_len, d, n); tx_len += n; }
const uint8_t *fake_uart_tx(size_t *n) { *n = tx_len; return tx_log; }
```

**Generated mocks.** Tools such as CMock (used with Unity and Ceedling) generate a mock from a header.
The test sets expectations and the mock fails the test if calls differ:

```c
void test_sensor_read_retries_once_on_nack(void)
{
    i2c_read_ExpectAndReturn(SENSOR_ADDR, REG_TEMP, NULL, 2, I2C_NACK);
    i2c_read_IgnoreArg_buf();
    i2c_read_ExpectAndReturn(SENSOR_ADDR, REG_TEMP, NULL, 2, I2C_OK);
    i2c_read_IgnoreArg_buf();

    TEST_ASSERT_EQUAL(SENSOR_OK, sensor_read_temp(&value));
}
```

**Fake registers.** For testing a driver itself, point the peripheral struct at RAM instead of the
real address. Vendor headers define `#define USART1 ((USART_TypeDef *)USART1_BASE)`; in the test
build, redefine it to a static `USART_TypeDef` instance, run the driver, and assert on the register
values it wrote. Status bits that hardware would set can be pre-loaded in the fake struct. This tests
"did we configure 115200 baud, 8N1" without a scope.

Mocks check interactions and fakes check outcomes. Prefer fakes for most logic: tests that assert on
results survive refactoring better than tests that assert on the exact sequence of calls.

## What to test first

The highest value per test, roughly:

1. **Parsers and protocol handling**: split, merged, truncated and corrupted frames, maximum lengths,
   bad checksums. Fuzzing (libFuzzer, AFL) on the host finds what you did not think of.
2. **State machines**: every transition, and the events that must be ignored in each state.
3. **Arithmetic**: fixed-point scaling, filters, unit conversions, around overflow and sign
   boundaries.
4. **Timing logic**: timeouts and periods across tick-counter wraparound (a 32-bit millisecond
   counter wraps after about 49.7 days).
5. **Error paths**: what happens when the flash write fails or the sensor never answers.

## Running in CI

Host tests are ordinary programs built with the PC compiler (`gcc`, `clang`), so CI can run them on
every push in seconds:

```yaml
- name: Firmware unit tests
  run: |
    cmake -S test -B build-test -DCMAKE_BUILD_TYPE=Debug \
      -DCMAKE_C_FLAGS="-fsanitize=address,undefined -fno-omit-frame-pointer"
    cmake --build build-test
    ctest --test-dir build-test --output-on-failure
- name: Cross-compile the firmware
  run: cmake -S . -B build-arm -DCMAKE_TOOLCHAIN_FILE=cmake/arm-gcc.cmake && cmake --build build-arm
```

Run tests with **AddressSanitizer and UndefinedBehaviorSanitizer**. They catch buffer overruns, use
after free and signed overflow that would silently corrupt memory on the target. Build the real
firmware in the same pipeline, with warnings as errors, so a change that breaks the cross build
fails immediately. Fail the build if the image no longer fits in flash, too.

One caveat: the host is not the target. `int` may be a different size, the host is little-endian
like most MCUs but not all, and alignment rules differ. Use `stdint.h` types everywhere and keep a
small set of on-target tests for anything that depends on the real CPU.

## On-target and hardware-in-the-loop tests

Host tests do not replace target tests; they shrink them. Keep a smaller suite that runs on real
hardware, ideally automatically in CI on a board farm:

- **On-target unit tests**: the same Unity tests built for the MCU, results reported over UART or
  semihosting.
- **Hardware-in-the-loop (HIL)**: a test rig drives the device's inputs (signals, simulated sensors,
  CAN traffic, power cuts) and checks its outputs. This is where timing, interrupts, DMA and real
  peripherals are tested.

A healthy ratio: hundreds of host tests that run in seconds on every push, tens of target tests on
every merge, and HIL runs nightly and before each release.

## References

- J. W. Grenning, *Test-Driven Development for Embedded C* (Pragmatic Bookshelf, 2011).
- ThrowTheSwitch.org, *Unity* and *CMock* documentation.
- M. Feathers, *Working Effectively with Legacy Code* (Prentice Hall, 2004): seams for breaking hardware dependencies.
