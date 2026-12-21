## One command, four programs

`arm-none-eabi-gcc main.c -o app.elf` looks like one step, but the driver runs four programs in
sequence. Knowing the stages tells you where an error comes from and which file to inspect.

| Stage | Program | Input → output | Stop here with |
|---|---|---|---|
| Preprocess | `cc1 -E` (cpp) | `.c` → `.i` (macros expanded, headers pasted in) | `-E` |
| Compile | `cc1` | `.i` → `.s` (assembly for the target) | `-S` |
| Assemble | `as` | `.s` → `.o` (relocatable object, ELF) | `-c` |
| Link | `ld` (via `collect2`) | `.o` + `.a` + linker script → `.elf` | (default) |

Add `-v` to see the exact commands, or `-save-temps` to keep every intermediate file.

```sh
arm-none-eabi-gcc -mcpu=cortex-m4 -mthumb -mfloat-abi=hard -mfpu=fpv4-sp-d16 \
  -Os -g3 -ffunction-sections -fdata-sections -Wall -Wextra \
  -c src/uart.c -o build/uart.o
```

"Cross" means the compiler runs on your PC (the *host*) but emits code for the *target*. The triple
`arm-none-eabi` says: ARM architecture, no vendor/OS (`none`), embedded ABI. The CPU flags must match
the chip: compiling for a Cortex-M4 with hardware FPU and linking against a soft-float library fails
at link time with "uses VFP register arguments" errors.

## What each stage catches

- **Preprocessor errors** are about files and macros: a missing header, a macro used before its
  `#define`. When a macro misbehaves, look at the `.i` file; it shows exactly what the compiler saw.
- **Compiler errors and warnings** are about the language: types, undeclared identifiers, implicit
  conversions. This is also where optimization happens (`-O0`, `-Og`, `-Os`, `-O2`).
- **Assembler errors** are rare in C projects. They usually come from inline assembly or `.S` files
  written for a different instruction set (Thumb vs ARM).
- **Linker errors** are about symbols and memory: `undefined reference to 'foo'` (a missing object or
  library), `multiple definition of 'bar'` (a variable defined in a header), or
  `region 'FLASH' overflowed by 1234 bytes` (the image does not fit).

## Object files are not programs yet

A `.o` file contains machine code whose addresses are not final. Every call to a function in
another file is left as a **relocation**: a note saying "patch this instruction with the address of
`uart_init` once you know it". `arm-none-eabi-objdump -dr build/uart.o` shows them.

The linker reads all objects, decides where every section goes (using the linker script), resolves
each symbol, applies the relocations and writes one ELF file with final addresses.

`-ffunction-sections -fdata-sections` put each function and variable in its own section. Linking
with `-Wl,--gc-sections` then discards any section nothing references, which often saves 10–30 %
of flash in projects that pull in large vendor drivers.

## Reading a map file

Ask the linker for a map with `-Wl,-Map=build/app.map`. It records, for every input section, the
address and size it received and which object it came from:

```text
 .text.uart_write
                0x08000f2c       0x5c build/uart.o
                0x08000f2c                uart_write
 .text.printf   0x08001a40      0x7d0 /usr/lib/arm-none-eabi/newlib/libc_nano.a(lib_a-printf.o)
```

That second entry is the classic surprise: `printf` costs about 2 KB with newlib-nano and much more
with full newlib. Two quicker views:

```sh
arm-none-eabi-size build/app.elf          # text / data / bss totals
arm-none-eabi-nm --size-sort -S -C build/app.elf | tail -20   # 20 largest symbols
```

In `size` output, flash use is `text + data` (initialized data is stored in flash and copied to
RAM at start-up), and static RAM use is `data + bss`.

## ELF, bin and hex

The linker's output is **ELF**: code and data plus section headers, symbols and (with `-g`) DWARF
debug information. Debuggers and most flashing tools (OpenOCD, pyOCD, J-Link) load ELF directly,
and you need the ELF to debug.

`objcopy` converts it to formats that bootloaders and production programmers expect:

```sh
arm-none-eabi-objcopy -O binary build/app.elf build/app.bin   # raw bytes, no addresses
arm-none-eabi-objcopy -O ihex   build/app.elf build/app.hex   # text records with addresses
```

- **`.bin`** is a raw memory image starting at the lowest loaded address. It is the smallest format
  and what most OTA and bootloader schemes ship, but it carries no addresses: the flashing tool must
  be told where it goes. If the image has sections far apart (flash at `0x08000000` and something
  placed at `0x20000000`), objcopy fills the gap and produces a file of hundreds of megabytes.
- **`.hex`** (Intel HEX) is ASCII with an address and checksum on every record. It handles sparse
  images and is common in production programming. Motorola S-record (`-O srec`) is the equivalent
  used in automotive tools.

Keep the ELF for every release you ship, together with the exact compiler version. Without it you
cannot symbolize a crash address reported from the field.

## Reproducible builds

Two builds of the same commit should give the same binary. Pin the toolchain version (a container
image or a checked-in version file), avoid `__DATE__`/`__TIME__` in code, and pass
`-ffile-prefix-map=$(PWD)=.` so absolute paths do not leak into debug information. Then a binary
hash tells you exactly which source produced a device's firmware.

## References

- GCC manual, "Overall Options" (the preprocess, compile, assemble and link stages).
- GNU ld manual, "Command-line Options" (`-Map`, `--gc-sections`).
- Arm, *ELF for the Arm Architecture* (IHI 0044).
- Reproducible Builds project, documentation at reproducible-builds.org (`SOURCE_DATE_EPOCH`, path prefix maps).
