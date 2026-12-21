## How to answer, not just what

Interviewers for firmware roles care less about whether you've memorised the answer and more about
whether you can **explain the mechanism and its edge cases**. A strong answer has three parts: state the
answer, explain *why*, and give an example or a trap. Below are the questions that come up again and
again, with answers at that standard.

## "What does volatile do?"

> It tells the compiler that every read and write of the object is an observable side effect: the object
> may change outside the program's control, so each access must actually be performed, in program order
> relative to other volatile accesses. Use it for memory-mapped registers, variables shared with an ISR,
> and memory changed by DMA.

Then the follow-ups that separate seniors:

- `volatile` is **not** atomicity: `counter++` on a shared volatile is still read-modify-write.
- It is **not** a memory barrier for other CPUs or bus masters: on Cortex-A or multicore you still need
  barriers (`dmb`) or atomics, and on caches, DMA maintenance.
- *"Can a variable be both const and volatile?"* Yes: a read-only status register,
  `const volatile uint32_t *const STATUS`. Your code can't write it, but it changes.

**Going deeper:** [volatile and Memory-Mapped I/O](/lessons/volatile-and-mmio) for registers, and [The C/C++ Memory Model and Atomics](/lessons/memory-model-and-atomics) for why `volatile` is not a synchronisation tool.

## Reading declarations

```c
const int *p;          /* pointer to const int: *p can't be written, p can move   */
int *const p;          /* const pointer to int: p can't move, *p can be written   */
const int *const p;    /* neither                                                   */
int (*fp)(int);        /* pointer to function taking int, returning int             */
int *ap[4];            /* array of 4 pointers to int                                */
int (*pa)[4];          /* pointer to an array of 4 ints                             */
```

Read from the identifier outwards: right first, then left (the "spiral rule").

## Bit manipulation, written safely

```c
reg |=  (1u << n);          /* set   */
reg &= ~(1u << n);          /* clear */
reg ^=  (1u << n);          /* toggle */
bool on = (reg >> n) & 1u;  /* test  */
```

Then mention the trap: `1 << 31` on a 32-bit `int` is **undefined behaviour** (signed overflow), so use
`1u`. Shifting by ≥ the type's width is also UB. Read-modify-write on a register that has
write-1-to-clear bits can clear flags you didn't mean to touch.

## Integer promotion traps

```c
uint8_t a = 200, b = 100;
if (a + b > 255) { /* taken: a + b is int 300 */ }

uint16_t x = 0xFFFF, y = 0xFFFF;
uint32_t p = x * y;  /* both promote to (signed) int: 4294836225 overflows int → UB! */
uint32_t q = (uint32_t)x * y;  /* correct */

unsigned int u = 1; int s = -1;
if (s < u) { /* NOT taken: s converts to UINT_MAX */ }
```

Explaining why each one happens (the usual arithmetic conversions) is the answer they're looking for.

## The three meanings of static

1. At file scope: **internal linkage**, invisible to other translation units. Use it for everything
   that isn't part of a module's API.
2. Local variable: **static storage duration**, which keeps its value between calls (and is not
   re-entrant).
3. In C99 array parameters (`void f(int a[static 4])`): a promise that the argument has at least 4
   elements. Rarely asked, but impressive.

## Struct layout and sizeof

```c
struct s { uint8_t a; uint32_t b; uint8_t c; };   /* typically 12 bytes, not 6 */
```

Members are aligned to their natural alignment, so padding goes after `a` and at the end, so that arrays
of the struct stay aligned. Reordering members largest-first gives 8 bytes. `__attribute__((packed))`
removes padding but produces unaligned accesses, which are slow or fault on some cores. **Never** use
struct layout for wire formats; serialise explicitly.

## Classic code-reading traps

```c
#define SQUARE(x) x * x
SQUARE(a + 1)            /* expands to a + 1 * a + 1 */
#define SQUARE2(x) ((x) * (x))
SQUARE2(i++)             /* i incremented twice: UB-adjacent, avoid side effects in macros */

char *get_name(void) { char buf[16]; strcpy(buf, "uart"); return buf; }   /* dangling pointer */

int i = 0; i = i++ + 1;  /* undefined behaviour: unsequenced modification */
```

## ISR questions

*"What's wrong with this ISR?"* is usually about doing too much: `printf`, `malloc` or a blocking wait
inside it, floating point without saving context (on some cores), not clearing the interrupt flag, sharing
a multi-byte variable with the main loop without a critical section, or returning a value. A good answer
also says what you'd do instead: set a flag or push to a ring buffer, and handle the rest in the main loop
or a task.

## Answering under pressure

- Think out loud. A partly right answer with clear reasoning beats a silent guess.
- If you don't know, say what you'd check (the C standard, the compiler manual, the disassembly) and
  reason from first principles.
- Turn traps into strengths: "this is undefined behaviour because…, and in production I'd catch it with
  -Wall -Wextra, UBSan in host tests, and MISRA rules."

## References

- ISO/IEC 9899:2018, *Programming languages — C* (C17): §6.3.1 (usual arithmetic conversions and integer promotions), §6.7.3 (type qualifiers, `volatile`) and §6.2.2 (linkage, `static`).
- Barr Group, *Embedded C Coding Standard* (BARR-C:2018).
- SEI CERT, *SEI CERT C Coding Standard*, rules INT30-C to INT36-C (integer conversions and overflow).
