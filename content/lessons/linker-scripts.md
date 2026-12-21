## The linker needs a map of your chip

On a PC the operating system decides where a program lives. On a microcontroller nothing does, so
the linker script tells the linker what memory exists and what goes where. It is usually a `.ld` file
passed with `-T`, and vendor projects ship one per chip. You can use a vendor script without
understanding it, until you need a bootloader, a RAM function, a no-init buffer or a second flash
bank.

## MEMORY: what exists

```ld
MEMORY
{
  FLASH (rx)  : ORIGIN = 0x08000000, LENGTH = 512K
  RAM   (rwx) : ORIGIN = 0x20000000, LENGTH = 128K
  CCMRAM (rw) : ORIGIN = 0x10000000, LENGTH = 64K
}
```

Each region has a start address, a size and attributes (`r`, `w`, `x`). The numbers come from the
reference manual's memory map. If the image does not fit, the link fails with
`region 'FLASH' overflowed`. That is much better than discovering it on the bench.

When a bootloader occupies the first 32 KB, the application's script starts at
`ORIGIN = 0x08008000, LENGTH = 480K`. Getting this wrong produces an application that links cleanly
and then crashes, because its vector table is not where the bootloader jumps.

## SECTIONS: what goes where

The compiler puts code in `.text`, constants in `.rodata`, initialized globals in `.data` and
zero-initialized globals in `.bss`. With `-ffunction-sections` the names become `.text.uart_init`
and similar. The `SECTIONS` block collects input sections into output sections and assigns each
output section to a region:

```ld
SECTIONS
{
  .isr_vector : {
    KEEP(*(.isr_vector))          /* vector table first: the core reads it at reset */
  } > FLASH

  .text : {
    *(.text*)
    *(.rodata*)
    . = ALIGN(4);
    _etext = .;
  } > FLASH

  .data : {
    _sdata = .;
    *(.data*)
    . = ALIGN(4);
    _edata = .;
  } > RAM AT > FLASH
  _sidata = LOADADDR(.data);

  .bss (NOLOAD) : {
    _sbss = .;
    *(.bss*)
    *(COMMON)
    . = ALIGN(4);
    _ebss = .;
  } > RAM

  ._stack (NOLOAD) : {
    . = ALIGN(8);
    . = . + 0x1000;               /* reserve 4 KB so an over-full RAM fails the link */
    _estack = .;
  } > RAM
}
```

A few details here prevent real bugs:

- `.` is the **location counter**: the current address in the output section.
- `KEEP()` stops `--gc-sections` from discarding sections that nothing references by name. The
  vector table is referenced only by the hardware, so without `KEEP` the linker throws it away.
- Symbols such as `_sdata` and `_ebss` are not variables. They are addresses that start-up code reads.
  In C you declare them `extern uint32_t _sdata;` and use `&_sdata`.
- The stack reservation is a plain section. If `.data + .bss + stack` exceed RAM, the link fails.

## Load address vs run address

Initialized data has a problem: its initial values must survive power-off, so they live in flash,
but the program writes the variables, so they must live in RAM. The linker handles this with two
addresses per section:

- **VMA** (virtual memory address): where the section is used at run time. For `.data`, that is RAM.
- **LMA** (load memory address): where its bytes are stored in the image. For `.data`, that is flash.

`> RAM AT > FLASH` sets both. Every reference to a `.data` variable in the code uses the RAM
address, and the bytes sit in flash at `LOADADDR(.data)`. Nothing copies them automatically: start-up
code must copy `_sidata` → `_sdata` … `_edata` before `main()` runs. If it doesn't, initialized
globals hold whatever RAM contained at power-up.

`objdump -h app.elf` shows both addresses for each section, in the VMA and LMA columns.

## Placing things deliberately

Put a function or buffer in its own named section with a GCC attribute, then place that section in
the script.

```c
__attribute__((section(".ramfunc"))) void flash_erase_page(uint32_t addr) { /* ... */ }

__attribute__((section(".noinit"))) uint32_t reset_reason_log[16];

__attribute__((section(".dma_buf"), aligned(32))) uint8_t adc_samples[1024];
```

```ld
  .ramfunc : { *(.ramfunc*) } > RAM AT > FLASH      /* copied at start-up, runs from RAM */
  .noinit (NOLOAD) : { *(.noinit*) } > RAM          /* never zeroed: survives a warm reset */
  .dma_buf (NOLOAD) : { *(.dma_buf*) } > RAM        /* RAM the DMA engine can reach */
```

Typical reasons:

- **Code that runs while flash is busy.** Erasing or writing internal flash can stall instruction
  fetches from the same bank, so the routine must execute from RAM.
- **Data that survives a reset.** A crash handler writes a fault record into `.noinit`; after the
  watchdog reset, the application finds it and reports it. `NOLOAD` plus the absence of zeroing
  keeps it intact.
- **Memory with special properties.** On many parts, tightly coupled or core-coupled RAM is faster
  but invisible to DMA, while other banks are DMA-capable or uncached. DMA buffers must go where the
  DMA controller can reach.

## Checking the result

After every linker-script change, confirm placement instead of trusting it:

```sh
arm-none-eabi-objdump -h build/app.elf     # section VMA/LMA and sizes
arm-none-eabi-nm -n build/app.elf | grep -E "_sdata|_ebss|_estack|flash_erase_page"
```

The first word of the image must be the initial stack pointer (`_estack`), and the second word must
be the address of `Reset_Handler` with bit 0 set (Thumb). Checking those two words catches most
broken scripts before the board is even powered.

## References

- GNU ld manual, chapter "Linker Scripts" (MEMORY, SECTIONS, output section LMA and `AT>`).
- Arm, *ELF for the Arm Architecture* (IHI 0044).
