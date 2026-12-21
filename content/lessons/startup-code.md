## main() is not the first thing that runs

When a Cortex-M comes out of reset, the C environment that `main()` relies on does not exist yet.
There is no stack pointer set to a sensible place, initialized globals don't hold their values, and
zero-initialized globals aren't zero. Start-up code builds that environment. Vendors ship it as
`startup_<chip>.s` or `.c`; it is short, and you should be able to write it yourself.

## Reset, step by step

On reset the core does two things in hardware, before any instruction runs:

1. It reads word 0 of the vector table (at address 0, which the chip maps to the start of flash)
   and loads it into **MSP**, the main stack pointer.
2. It reads word 1, the address of **`Reset_Handler`**, and jumps there in Thumb state.

The vector table is just an array that the linker script places first in flash:

```c
extern uint32_t _estack;
void Reset_Handler(void);
void NMI_Handler(void)       __attribute__((weak, alias("Default_Handler")));
void HardFault_Handler(void) __attribute__((weak, alias("Default_Handler")));
void SysTick_Handler(void)   __attribute__((weak, alias("Default_Handler")));
/* ... one entry per exception and per peripheral interrupt ... */

__attribute__((section(".isr_vector"), used))
void (*const vector_table[])(void) = {
    (void (*)(void))&_estack,   /* 0: initial MSP */
    Reset_Handler,              /* 1: reset */
    NMI_Handler,                /* 2 */
    HardFault_Handler,          /* 3 */
    /* ... */
};

void Default_Handler(void) { for (;;) { } }
```

**Weak aliases** are why you can write `void USART1_IRQHandler(void) { ... }` anywhere in your code
and it ends up in the table. Your strong definition replaces the weak default at link time. A
misspelled handler name links without complaint and leaves the interrupt pointing at
`Default_Handler`, which looks like a hang the first time that interrupt fires.

## What Reset_Handler must do

```c
extern uint32_t _sidata, _sdata, _edata, _sbss, _ebss;
extern void SystemInit(void);
extern void __libc_init_array(void);
extern int main(void);

void Reset_Handler(void)
{
    SystemInit();                                /* clocks, FPU access, flash wait states */

    uint32_t *src = &_sidata;                    /* .data: copy initial values flash -> RAM */
    for (uint32_t *dst = &_sdata; dst < &_edata; ) {
        *dst++ = *src++;
    }
    for (uint32_t *dst = &_sbss; dst < &_ebss; ) {   /* .bss: zero */
        *dst++ = 0;
    }

    __libc_init_array();                         /* C++ static constructors, constructor attrs */
    main();
    for (;;) { }                                 /* main must not return on bare metal */
}
```

The order matters:

- **`SystemInit` runs first** in most vendor code because it sets up clocks and flash wait states.
  Copying and zeroing are faster at full speed, and some chips need wait states configured before
  running fast. It also enables the FPU (`SCB->CPACR`) on Cortex-M4F/M7. Any floating-point
  instruction before that is a UsageFault. `SystemInit` must therefore not use initialized globals:
  they have not been copied yet.
- **`.data` copy and `.bss` zeroing** use the linker-script symbols. Writing this loop in C is safe
  only because it uses nothing but locals in registers and the linker symbols. With optimization on,
  GCC may turn the loops into `memcpy`/`memset` calls. That is fine as long as those library
  functions do not themselves depend on initialized data.
- **`__libc_init_array`** runs everything in `.preinit_array` and `.init_array`. In C++ that means
  constructors of global objects. In C it means functions marked `__attribute__((constructor))`.
  A global C++ object whose constructor touches a peripheral runs here, before `main()`, often before
  the clock tree your application configures. The fix is to keep constructors trivial and call
  `init()` explicitly.

## Why the stack works before any of this

The hardware loaded MSP from the vector table, so C code can run from the first instruction of
`Reset_Handler`. That is why Cortex-M start-up code can be written entirely in C, unlike older cores
that needed assembly to set the stack pointer.

## Variations you will meet

- **Bootloader + application.** The application's vector table is not at the start of flash.
  Before jumping, the bootloader sets `SCB->VTOR` to the application's table, loads MSP from its
  word 0 and jumps to its word 1. Many application start-ups also write VTOR themselves, so they work
  regardless of how they were started.
- **Running from RAM.** Code placed in a `.ramfunc` section is copied by the same kind of loop,
  with its own `_siramfunc`/`_sramfunc`/`_eramfunc` symbols.
- **Stack painting.** Some start-ups fill the stack region with a pattern such as `0xDEADBEEF` before
  calling `main()`. Later, scanning for the first overwritten word tells you the worst-case stack
  depth reached.
- **Reset cause.** The first thing many products do in `main()` is read and clear the reset-cause
  register (power-on, watchdog, software, brown-out) and log it. A sudden rise in watchdog resets in
  the field is often the first sign of a bug.

## Debugging start-up

If the board never reaches `main()`, break on `Reset_Handler` and single-step. Three checks find
most problems:

1. Word 0 of the image is a valid RAM address and word 1 is odd (Thumb bit set).
2. `_sidata`, `_sdata` and `_edata` match the `objdump -h` addresses for `.data`.
3. Nothing before the copy loop reads an initialized global or uses floating point.

## References

- Arm, *ARMv7-M Architecture Reference Manual* (DDI 0403), sections on reset behaviour and the vector table.
- Arm, *CMSIS-Core* documentation, "Startup File" and "System Configuration Files" (`SystemInit`).
- GNU ld manual, chapter "Linker Scripts" (symbols for `.data` load and run addresses and `.bss`).
