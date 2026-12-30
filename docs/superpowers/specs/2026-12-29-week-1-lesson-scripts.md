# Week 1 lesson scripts: GPU firmware and Linux kernel drivers

Status: **approved by the owner on 2026-12-29.** All four are built (`src/lib/play/`), and the built
scripts are the current wording. Player: `2026-12-29-lesson-player-design.md`.

These are the words, movement and taps for the four week 1 lessons, in plan order. The full written lessons stay one
tap away. The incidents are invented for teaching, except the 2009 Linux bug in lesson 2, which is real.

| # | Lesson | Story | Opens with | You do |
|---|---|---|---|---|
| 1 | Integer types and promotion | The address that jumped | Something breaking | Slide a buffer through GPU memory |
| 2 | Undefined behaviour | The check that arrived too late | The interview question | Be the compiler, for two builds |
| 3 | Volatile and MMIO | The engine that was always busy | You, already in control | Choose when to look, on a timeline |
| 4 | Pointers and memory layout | Same message, two readers | A puzzle in raw bytes | Drag one layout over another |

**Every lesson:** about 5 minutes, taps and drags only, no typing. A wrong choice shows what would happen and lets you
try again. You can leave and come back to the same screen.

**Every lesson starts with context.** Screen 0 comes before any story, film or question. It takes about 30 seconds and always
answers the same four things: where you are, what's happening, the words you need, and why it matters for the job. One tap
moves you on, and a "Context" button brings it back at any time.

**Rules from the owner's first trial (2026-12-29), for every lesson:**

- **One example from start to finish.** Don't switch to a new story near the end. "The same mistake elsewhere" must happen to
  the same thing the lesson has followed all along. Lessons 2 to 4 were reworked to do this; see the outlines below.
- **Numbers in hex,** as an engineer reads them. No huge decimals.
- **Key terms in green.**
- **Nothing moves on by itself.** Films stop after each picture and wait for Next.

### Changed by the cold read (2026-12-29, ADR-061)

Every question now comes after a screen that shows its idea working. The scripts in `src/lib/play/` have the current order:

- Lesson 1: "A middle that can't be negative" before "Pick the fix".
- Lesson 2: "Be the compiler" is gone. "Another check that vanishes" shows the case, then "Pick the check that stays" asks about it.
- Lesson 3: "Tell it to look every time" before the `volatile` question. The trap also shows a stuck engine that still answers.
- Lesson 4: the learner places only `len` in the firmware's map, the struct is fixed one change at a time, and "Why not squeeze the gaps
  out?" comes before the last question.

### Reworked outlines for lessons 2 to 4

These replace the screen order in the original scripts further down. The facts there still apply.

**Lesson 2 follows one job.** An app asks the GPU for something, and the driver describes it in a record called a job.

1. Context.
2. Film, "It passed review": `start(job)` reads `job->ring` and works. Then a NULL job arrives. The code checks for NULL, and the
   machine still crashes. Why?
3. Activity, "Be the compiler": three lines about the same job, keep or delete, for a firmware build and a kernel build.
4. Steps, "Where the check went": the same function line by line. The kernel's flag keeps the check, but the read still runs first.
   CVE-2009-1897 is the real case.
5. Pick the fix: move the check above the read, or two choices that don't work.
6. Film, "Same job, one more trap": the driver keeps the job on its stack, gives up after 100 ms, and the firmware writes its
   answer into that memory at 130 ms.
7. Pick the fix for the late reply.
8. Say it aloud.

**Lesson 3 follows one copy engine** and its status register. It is moving our image.

1. Context.
2. Activity, "Tap to look": you check the busy light yourself, then watch the compiled code look only once.
3. Steps, "Why it stopped looking": the compiled RISC-V loop, line by line, with the register's value.
4. Pick the fix: where `volatile` goes.
5. Steps, "Same engine, one more trap": the GPU drops off the link, the status reads `0xFFFFFFFF`, and the busy bit is still 1.
6. Pick the loop you'd ship: a timeout, then a check for all ones.
7. Film, "Resetting the engine": ON is still in the link when the wait starts, so the reset is too short. A read-back fixes it.
8. Say it aloud.

**Lesson 4 follows one message:** "copy our image", 24 bytes. The driver means `0x1000` bytes; the firmware tries `0x23456000`.

1. Context.
2. Film, "Two readers": the same bytes, two different lengths.
3. Activity, "The driver's map": tap a field and its bytes light up; tap a gap to see padding.
4. Activity, "The firmware's map": put each field where the 32-bit firmware looks for it.
5. Steps or activity, "One map": `u64`, named padding, a size check, and both sides line up.
6. Pick the fix: why `packed` alone doesn't work.
7. Steps, "Same message, one more trap": the driver hands the message back to the app, and the gaps carry kernel data.
8. Say it aloud.

---

## 1. Integer types: the address that jumped

> **Changed after the first trial.** The built script is `src/lib/play/integer-types.ts`. Screen 5 below (pages and job
> numbers) was replaced: an app now asks to read the same image, and `start + len` in `u32` wraps past the bounds check.

**You'll be able to answer:** "What is integer promotion, and how has it caused a real driver bug?"

### Screen 0: context

- **Where you are:** a computer with a graphics card (GPU). Two programs work together. The **driver** is part of Linux and
  runs on the main processor. The **firmware** runs on a small controller inside the GPU. The driver asks, and the firmware
  does the work.
- **What's happening:** the GPU has finished drawing an image and stored it in its own memory. The firmware must tell the
  driver where it is.
- **Words you need:** an **address** is a number that says where something is in memory. A **byte** holds 0 to 255. Numbers
  starting with `0x` are **hex**, a short way to write bytes: two hex digits are one byte.
- **Why it matters:** drivers build addresses and sizes from small pieces all day. One wrong type sends the GPU to the wrong
  place.
- **Watch for:** the moment a correct address turns into a wrong one.

### Screen 1: it breaks (film, 30 s)

- **Shows:** the driver on the left, the GPU on the right, and a tall column of GPU memory from 0 to 4 GB. A small green
  buffer sits near the bottom.
- **Words:** "The firmware tells the driver where a finished image is. The address arrives as four separate bytes. The
  driver joins them back together."
- **Moves:** four bytes slide across and join: `00 10 00 40` becomes `0x40001000`. The image appears.
- **Words:** "This worked in every test. Then a customer opened a bigger scene."
- **Moves:** the buffer rises past the 2 GB line. The bytes are now `00 10 00 80`. The driver's pointer shoots off the top
  of the screen to `0xFFFFFFFF80001000`.
- **Words:** "Same code. The address should be `0x80001000`. Where did all those Fs come from?"

### Screen 2: find the edge (slide)

- **You do:** drag the buffer up and down. The four bytes and the driver's answer update as you move.
- **Below 2 GB:** the answer is green and correct.
- **At 2 GB and above:** the top byte reaches `80`, and the answer turns red and jumps.
- **After you cross the line twice:** "It breaks exactly when the top byte reaches `0x80`. That's when its highest bit
  becomes 1."

### Screen 3: slow motion

```c
u64 addr = b[0] | b[1] << 8 | b[2] << 16 | b[3] << 24;
```

Each tap plays one step:

1. "`b[3]` is one byte: `0x80`. Before C does any maths on it, it widens it to an `int`. This is **integer promotion**."
2. "An `int` can be negative. Its highest bit is the minus sign."
3. "Shift `0x80` up by 24, and its 1 lands on the minus sign. The number is now negative."
4. "Then it's copied into 64 bits. To keep a negative number negative, C fills the new space with 1s. Those are the Fs."

The final beat: "The byte was unsigned. The result was unsigned. The step in the middle wasn't."

### Screen 4: pick the fix

| Choice | What happens |
|---|---|
| `(u64)(b[0] \| … \| b[3] << 24)` | **Still jumps.** "Too late. The number was already negative when you widened it." |
| `(b[3] & 0xFF) << 24` | **Still jumps.** "`b[3]` was already 0 to 255. It still becomes an `int`." |
| `(u32)b[3] << 24` | **Fixed.** "Now the shift happens in an unsigned type, so there's no minus sign to land on." |

### Screen 5: the same mistake in other disguises

- **The 4 GB buffer that became 4 KB.** An app asks for 1,048,577 pages of 4,096 bytes. `u64 size = pages * 4096u`, with a
  `u32` page count, gives **4,096 bytes**: the multiplication ran in 32 bits and wrapped before it was stored in 64. The
  driver reserves one page, and the GPU writes 4 GB. Widen first: `(u64)pages * 4096u`. In the kernel, use
  `check_mul_overflow()` for sizes that come from an app.
- **The healthy GPU that got reset.** Jobs are numbered with a `u32`. After job 4,294,967,295 comes job 0. The driver waits
  for job 4,294,967,294; the GPU reports job 2, which is later. `done >= want` says "not finished", so the driver decides
  the GPU has hung. `(s32)(done - want) >= 0` gets it right, as long as the two are less than about 2 billion jobs apart.

**The one line to keep:** "What matters is the type *during* the maths, not the type you store the answer in."

### Screen 6: say it aloud

Shows the question, then a "Show an answer" button:

> "C widens anything smaller than an `int` to an `int` before doing maths on it. So an unsigned byte can turn into a signed
> value halfway through. The bug I look for is building a 64-bit address from bytes: shifting the top byte by 24 can set the
> sign bit, and widening to 64 bits then fills the top half with ones. I cast to `u32` before the shift. I use the same
> rule for sizes: widen before multiplying, and use `check_mul_overflow()` on anything that comes from user space."

**Left to the full lesson:** `stdint.h` types, comparing signed with unsigned, shift limits.

---

## 2. Undefined behaviour: the check that arrived too late

**You'll be able to answer:** "What is undefined behaviour, and why does it matter in a driver?"

### Screen 0: context

- **Where you are:** in the code of a Linux driver, the program that hands work to the GPU.
- **What's happening:** an app wants something drawn. The driver describes that work in a small record called a **job**, then
  puts it in one of the GPU's queues.
- **Words you need:** a **pointer** holds the address of something, here the job. **NULL** means it points at nothing. The
  **compiler** turns your C into the instructions the chip runs, and it rewrites your code to make it faster.
- **Why it matters:** the compiler may remove a safety check you wrote. In a driver, that can crash the whole computer or
  let an attacker in.
- **Watch for:** the order of the lines.

### Screen 1: the question first

- **Words:** "An interviewer shows you this and asks: is it safe if `job` is NULL?"

```c
int start(struct job *job)
{
    int ring = job->ring;
    if (!job)
        return -EINVAL;
    return ring;
}
```

- **Small print:** "`ring` says which GPU queue the job goes to."
- **You do:** tap **Safe**, **Not safe** or **Not sure yet**.
- **Every choice leads on:** "Hold that answer. First, be the compiler."

### Screen 2: be the compiler (three rounds, two builds)

- **Words:** "Your job is to make the code fast. You have one rule: **assume the programmer never breaks the rules of C.**"
- **Shows:** two trays. **Firmware**, built with plain `-O2`. **Linux kernel**, built with extra safety flags.
- **You do:** in each round, choose **keep** or **delete** for each tray. Then the real compiled result drops in.

| Round | The line | Firmware, plain `-O2` | Linux kernel |
|---|---|---|---|
| A | `if (!job)` after reading `job->ring` | **Deleted.** "You already read from `job`, so it can't be NULL." | **Kept.** But the read still happens first. |
| B | `if (used + 1 < used)` on an `int` | **Deleted.** "Signed numbers aren't allowed to overflow, so this can't be true." | **Kept**, and it works. |
| C | Read `*status` again after writing through a `float *` | **Skipped.** "A float can't live in the same place as an integer." It returns the old value. | **Read again.** |

- **Name it:** "Breaking one of these rules is called **undefined behaviour**. C makes no promise about what happens. The
  compiler doesn't look for your mistake. It assumes you didn't make one, and builds on that."
- **The flags, one tap away:** `-fno-delete-null-pointer-checks` (A), `-fno-strict-overflow` (B) and
  `-fno-strict-aliasing` (C). "The kernel uses all three. Your firmware may not, so check its build file."

### Screen 3: back to the question

- **Words:** "In the kernel, the check survives. So is the function safe there?"
- **You do:** tap the line that runs first.
- **Right (`job->ring`):** "Yes. With NULL, it crashes here, before reaching the check. The flag saved the check, not you."
- **Wrong (`if (!job)`):** "Look one line higher. `job` has already been used."
- **Moves:** the check slides above the read, and both trays turn green.
- **It really happened:** "In 2009, Linux's `tun` network driver had this pattern. The compiler removed the check, and a
  local user could gain full control of the machine (CVE-2009-1897). The kernel has been built with the NULL-check flag
  since."

### Screen 4: the reply that came too late (film, 25 s)

- **Words:** "One more rule: don't use memory after its life has ended. In a driver, the hardware can break this for you."
- **Moves:**
  1. The driver puts a "done?" note on its **stack**, the scratch space a function gets while it runs.
  2. It sends the firmware a request and waits 100 ms.
  3. No reply. The function gives up and returns, so its scratch space is handed to another function.
  4. The firmware finishes at 130 ms. The driver's interrupt handler ticks the old note. That space now holds someone
     else's data.
- **Words:** "The crash appears somewhere else, minutes later, in code that did nothing wrong."

### Screen 5: pick the fix

| Choice | What happens |
|---|---|
| Wait 10 seconds instead | **Rarer, not fixed.** "One slow reply and it's back." |
| Make the note `static` | **New bug.** "Now every request shares one note. A late reply marks the wrong request as done." |
| Before returning, remove the request so a late reply finds nothing | **Fixed.** "The removal and the interrupt handler must use the same lock." |

### Screen 6: say it aloud

> "Undefined behaviour is code the C standard makes no promises about, like signed overflow, using an object after its
> lifetime, or reading memory through the wrong type. The danger is that the compiler assumes it never happens, so it can
> delete a NULL check that comes after the pointer was used. The kernel turns some of that off with flags such as
> `-fno-delete-null-pointer-checks`, but the early read can still crash. In drivers I also watch lifetimes: a completion on
> the stack, with a timeout, must be unhooked before the function returns, or a late interrupt writes into freed stack."

**Left to the full lesson:** undefined versus implementation-defined, sanitizers, MISRA, `memcpy` for reading types.

---

## 3. Volatile and MMIO: the engine that was always busy

**You'll be able to answer:** "What does `volatile` do, and why do kernel drivers use `readl()` instead?"

### Screen 0: context

- **Where you are:** inside the GPU this time. You're the firmware, running on its small controller.
- **What's happening:** the GPU has a **copy engine**, a piece of hardware that only moves data. It does one copy at a time.
  You have a second image waiting, so you need to know when the first copy ends.
- **Words you need:** a **register** is a small slot that hardware uses to show its state. Code reads it like memory. One bit
  in it, the **busy bit**, is 1 while the engine works and 0 when it's free.
- **Why it matters:** waiting for hardware is one of the most common things firmware and drivers do. Done wrong, the GPU
  freezes.
- **Watch for:** how many times you check, compared with the compiled code.

### Screen 1: you're already in control (timeline)

- **Shows:** a 10-second timeline. Above it, a light on the GPU's copy engine: red for busy, green for idle. The light is
  covered.
- **Words:** "You're the firmware. The copy engine is moving an image. Send the next one as soon as it's free. Tap to look."
- **You do:** tap whenever you want to look. Each look briefly uncovers the light. It turns green at a random moment
  between 4 and 7 seconds.
- **When you catch it:** "You looked *n* times. Of course you did. The light can change without you."
- **Words:** "Now watch the compiled code do the same job."
- **Moves:** it looks once, sees red, writes "busy" on a note, and stares at the **note**. The light turns green. It never
  looks up.

### Screen 2: why it stopped looking

```c
while (*status & BUSY) { }
```

- **Words:** "`status` is a **register**: an address wired to hardware instead of memory. Reaching hardware through an
  address like this is called **MMIO**. But the compiler sees an ordinary variable. Nothing in this loop changes it, so why
  read it twice?"
- **Shows:** the real output for a 32-bit RISC-V controller at `-O2`. Tap a line to see what it does.

```text
    lw    a5,0(a0)      look once
    andi  a5,a5,1       keep the busy bit
    beq   a5,zero,done  idle? leave
stuck:
    j     stuck         otherwise, loop here forever, never looking again
```

- **You do:** drag `volatile` onto the declaration: `volatile u32 *status`. The `lw` moves inside the loop.
- **If you drop it after the star (`u32 *volatile status`):** "Now the *pointer* is volatile, not the register. Works by luck."
  (Corrected while building: GCC reloads the pointer and so the register too. Copied to a plain `u32 *`, it is stuck again.)
- **Name it:** "**`volatile` means: do every read and write I wrote, because something outside this code can see or change
  it.**"

### Screen 3: now you're the Linux driver

- **Words:** "The main processor talks to the GPU over a cable-like link called PCIe. The kernel gives you `readl()` and
  `writel()` for this. They always do the access, and they also handle ordering, which `volatile` alone doesn't."
- **Shows:** the same timeline. Halfway through, the GPU drops off the link.
- **You do:** tap to look. Every look now returns `0xFFFFFFFF`.
- **Words:** "When a PCIe device is gone, reads commonly come back as all 1s. The busy bit is a 1 too. So a dead GPU looks
  busy forever."
- **You do:** pick the loop you'd ship.

| Choice | What happens |
|---|---|
| `while (readl(status) & BUSY) cpu_relax();` | **Hangs.** "It looks every time, and gets the same wrong answer every time." |
| `readl_poll_timeout(status, val, !(val & BUSY), 10, 100000)` | **Gives up after about 100 ms** and returns `-ETIMEDOUT`. "Then check for `0xFFFFFFFF` to tell a dead device from a slow one." |

### Screen 4: the reset that was too short (timeline)

- **Words:** "To reset the engine, hold reset on for at least 10 µs. The driver writes ON, waits 10 µs, and writes OFF."
- **Shows:** two tracks, "Driver sends" and "GPU receives". ON sits in the link for 9 µs, so the GPU sees only a 1 µs reset.
- **Words:** "`writel()` can return before the write arrives. This is a **posted write**, like posting a letter."
- **You do:** drag one `readl()` card into the sequence.
- **Between ON and the wait:** "**Fixed.** A read has to come back with an answer, and it can't overtake the write. When it
  returns, ON has arrived. Now start the 10 µs."
- **Anywhere else:** "The wait still starts before ON arrives." The short reset plays again.
- **Small print:** "Read a register that still answers during reset. If none does, read the device's PCI config space."

### Screen 5: the same mistake in other disguises

- **The interrupt that vanished.** Some status registers clear themselves when read. `if (*irq & 1) … if (*irq & 2) …`
  reads twice, and the first read wipes the second event. `volatile` keeps both reads, bug included. Read once into a
  local variable, then test that.
- **The half-written job.** Firmware fills in a job in ordinary memory, then sets a `volatile` "ready" flag. The compiler
  may still move the ordinary writes after the flag. `volatile` isn't a **barrier**, an instruction that keeps things in
  order. Week 2 covers this.

### Screen 6: say it aloud

> "`volatile` makes the compiler perform every access as written, so a polling loop really re-reads the register. It isn't
> atomic and it isn't a memory barrier. In bare-metal firmware I use it for registers. In the Linux kernel I use `readl()`
> and `writel()` on `__iomem` pointers, because they add the ordering drivers need. I never poll without a timeout, since a
> PCIe device that's gone usually reads as all ones. And because PCIe writes are posted, I read back before starting a
> delay that depends on the write having arrived."

**Left to the full lesson:** register structs, `volatile` with interrupt handlers, access width.

---

## 4. Pointers and memory layout: same message, two readers

**You'll be able to answer:** "How do you design a struct shared by a driver and firmware?"

### Screen 0: context

- **Where you are:** between the two programs again: the driver on the main processor, and the firmware inside the GPU.
- **What's happening:** they talk by leaving messages in memory both can reach. The driver writes "copy this much data, from
  here", and the firmware reads it.
- **Words you need:** a **struct** is a C description of a record: which fields it has, and in what order. Memory is a row of
  numbered boxes, one **byte** each. A field's **offset** is the number of the box it starts at.
- **Why it matters:** the two programs are compiled separately, for different chips. If they disagree about which box a field
  starts at, the firmware acts on the wrong numbers.
- **Watch for:** two readers looking in different boxes for the same field.

### Screen 1: a puzzle in raw bytes

- **Shows:** 24 boxes in rows of 4, no labels. Each box is one byte.

```text
 0:  07 00 00 00
 4:  ?? ?? ?? ??
 8:  00 60 45 23
12:  01 00 00 00
16:  00 10 00 00
20:  ?? ?? ?? ??
```

- **Words:** "The driver left this message for the firmware. It says: *copy 4,096 bytes.* The firmware read it and tried to
  copy **591,749,120**. Nobody changed a byte. Let's find out why."

### Screen 2: the driver's view

```c
struct msg {
    u32           cmd;    /* 7 = copy */
    unsigned long addr;   /* where from */
    u32           len;    /* how many bytes */
};
```

- **You do:** tap each field and its boxes light up: `cmd` at 0, `addr` at 8, `len` at 16.
- **Tap a `??` box:** "**Padding.** On this 64-bit machine `addr` takes 8 bytes and must start at a multiple of 8: 0, 8, 16.
  So the compiler skipped 4 bytes. They hold whatever was there before."
- **Tap `len`:** "`00 10 00 00` is 4,096. The smallest part is stored first. That's **little-endian**."

### Screen 3: the firmware's view (drag)

- **Words:** "This GPU controller is 32-bit. It compiled the very same struct. But here, `unsigned long` is only 4 bytes."
- **You do:** drag the three blocks, each now 4 bytes, to where the firmware will look for them.
- **Right (0, 4, 8):** the blocks lock and read what's beneath them.
- **Wrong:** "Nothing here needs a multiple of 8 any more, so there are no gaps. Put it straight after the last one."

| Field | Firmware reads | Which is really |
|---|---|---|
| `cmd` | 7 | correct, which makes the bug harder to spot |
| `addr` | `??` | the driver's padding |
| `len` | `0x23456000` = 591,749,120 | the lower half of the driver's address |

- **Words:** "Same source file. Same bytes. Two different maps."

### Screen 4: build one map

- **You do:** fix the struct by tapping. Each tap redraws both views.
  1. Tap `unsigned long` and it becomes `u64`: 8 bytes on both sides.
  2. Tap each gap and it becomes a named field, `u32 pad`, set to zero.
  3. Tap the lock to add the size check.

```c
struct msg {
    u32 cmd;
    u32 pad;     /* must be 0 */
    u64 addr;
    u32 len;
    u32 pad2;    /* must be 0 */
};
static_assert(sizeof(struct msg) == 24);
```

- **When both views line up:** "Now `len` is at 16 on both sides. If someone changes the size on either side, the build
  fails instead of the GPU."
- **Ask "Why not `packed`?":** "It removes the gaps, but `unsigned long` would still be two different sizes. And `addr` would
  start at 4, which some processors can't read in one go."

### Screen 5: the same mistake in other disguises

- **The leak in the gaps.** Copy a struct with padding out to an app, and those `??` bytes go too. They can hold kernel
  secrets. Name the padding and zero it, or `memset` the whole struct first.
- **The key that wasn't wiped.** `void wipe(u8 key[32]) { memset(key, 0, sizeof key); }` clears **8 bytes** in the driver
  and **4** in the 32-bit firmware. An array passed to a function becomes a pointer, so `sizeof` measures the pointer. Pass
  the length. For secrets in the kernel, use `memzero_explicit()`, which the compiler can't remove.

### Screen 6: say it aloud

> "I treat a shared struct as a wire format, not as ordinary C. I use fixed-width types, never `long` or a raw pointer,
> because the host may be 64-bit and the controller 32-bit. I put 64-bit fields on 8-byte boundaries, name all the padding
> and require it to be zero, and lock the size and offsets with `static_assert` in a header both sides build from. I agree
> the byte order too, using `__le32` and `__le64` on the Linux side. That also stops padding from leaking kernel memory."

**Left to the full lesson:** where variables live (`.data`, `.bss`, stack), big-endian formats, stack overflow.

---

## What was checked

Compiled on 2026-12-29 with GCC 13.3 at `-O2` for x86-64 (plain, and with the kernel's three flags) and 32-bit RISC-V.
**Compiled and read, not run on a GPU or in a kernel.**

| Claim | Result |
|---|---|
| Address bytes are sign-extended; the `u32` cast fixes it | Confirmed on both |
| 1,048,577 × 4,096 in 32 bits = 4,096 | Confirmed |
| NULL check, `used + 1 < used` and the re-read: gone in plain builds, kept with the kernel's flags | Confirmed. In the kernel-flags build of `start()`, the load from `job` still runs when `job` is NULL |
| Without `volatile`, the loop reads once and then jumps to itself | Confirmed on both |
| Struct offsets 0/8/16 (size 24) and 0/4/8 (size 12); the fixed struct is 24 on both | Confirmed |
| `sizeof key` is 8 and 4 bytes | Confirmed |

**Linux v6.17 sources:** `Makefile` (the three flags); `Documentation/memory-barriers.txt` (`readX`/`writeX` ordering);
`Documentation/driver-api/device-io.rst` (posted writes, read-back, config space);
`Documentation/PCI/pci-error-recovery.rst` (reads of all ones from an isolated device);
`Documentation/scheduler/completion.rst` (completions on the stack with timeouts);
`Documentation/process/botching-up-ioctls.rst` (padding and 64-bit alignment); `include/linux/dma-fence.h` (wrap-safe job
numbers); `include/linux/iopoll.h`; `include/linux/overflow.h`. **CVE-2009-1897:** the CVE record.

## Not covered by these scripts

Week 1 also has two coding exercises (`field-insert-extract`, `endian-serialization`) and two timed drills
(`register-field-macros`, `integer-promotion-review`). Those need real typing and stay as they are.
