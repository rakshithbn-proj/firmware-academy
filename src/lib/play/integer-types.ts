import type { PlayLesson } from "./types";

// Script approved in docs/superpowers/specs/2026-12-29-week-1-lesson-scripts.md; claims compiled with GCC 13.3.
export const integerTypes: PlayLesson = {
  slug: "integer-types-and-promotion",
  title: "The address that jumped",
  minutes: 5,
  thread: { name: "image", md: "at `0x80001000`, sent as `00 10 00 80`" },
  screens: [
    {
      kind: "context",
      where:
        "A computer with a graphics card, the **GPU**. The **driver** is the part of Linux that gives the GPU work. The **firmware** is the program running inside the GPU that does it.",
      happening:
        "The GPU has just drawn an **image** and stored it in its own memory. The firmware must tell the driver **where it is**. You'll follow this one image through the whole lesson.",
      words: [
        { term: "Address", meaning: "where something is in memory. Our image starts at `0x40001000`." },
        { term: "Hex", meaning: "how we write addresses. It starts with `0x`, and every two digits are one byte." },
        { term: "Byte", meaning: "the piece that gets sent. Our address is four of them: `40` `00` `10` `00`." },
      ],
      why: "Drivers build **addresses** and **sizes** from small pieces all day. One **wrong type** sends the GPU to the wrong place.",
      watch: "the moment our image's address goes wrong.",
    },
    { kind: "scene", title: "It worked in every test", scene: "address-jump" },
    {
      kind: "scene",
      title: "Find where it breaks",
      md: "Here's our image again, back at `0x40001000`, where it worked. Slide it up through the GPU's memory until the driver loses it. Then slide it back.",
      scene: "address-slider",
    },
    {
      kind: "steps",
      title: "Where the Fs come from",
      md: "This is the line in the driver that joins the bytes. The top byte, `b[3]`, is the one that broke it, so follow that.",
      code: "u64 addr = b[0] | b[1] << 8 | b[2] << 16\n         | b[3] << 24;",
      steps: [
        { md: "`b[3]` is `0x80`, which is `1000 0000` in ones and zeros. It's a `u8`: one byte that can't be negative.", type: "u8", hex: "80" },
        {
          md: "Before C does maths on a byte, it turns it into an `int`. This is **integer promotion**. An `int` can be negative: its **highest bit**, the first of its 32 ones and zeros, is the minus sign.",
          type: "int",
          hex: "00000080",
        },
        {
          md: "`<< 24` moves `80` to the top. The 1 at its front lands on the **minus sign**, so the number is now negative.",
          type: "int",
          hex: "80000000",
          hot: 1,
        },
        {
          md: "The other three bytes join in. The digits are right: that's our image. But it's still a negative `int`.",
          type: "int",
          hex: "80001000",
          hot: 1,
        },
        {
          md: "`addr` is a `u64`, twice as wide. To keep a negative number negative, C fills the new space with 1s. In hex, that's **all Fs**.",
          type: "u64",
          hex: "FFFFFFFF80001000",
          hot: 8,
        },
      ],
      end: "The byte couldn't be negative. Neither can the u64. The int in the middle could.",
    },
    {
      kind: "steps",
      title: "A middle that can't be negative",
      md: "The `int` in the middle caused the Fs. Here's the same line again with one change: `(u32)` in front of `b[3]`.",
      code: "u64 addr = b[0] | b[1] << 8 | b[2] << 16\n         | (u32)b[3] << 24;",
      steps: [
        {
          md: "A type in brackets **converts** the value. A `u32` is as wide as an `int`, but it can't be negative: its highest bit is a normal digit.",
          line: 2,
          type: "u32",
          hex: "00000080",
        },
        { md: "`<< 24` moves `80` to the top, as before. This time there's **no minus sign** to land on.", line: 2, type: "u32", hex: "80000000" },
        { md: "The other three bytes join in, and the result stays a `u32`.", line: 1, type: "u32", hex: "80001000" },
        { md: "The number isn't negative, so C fills the new space in `addr` with **zeros**. The driver finds our image.", line: 1, type: "u64", hex: "0000000080001000" },
      ],
      end: "Convert the byte before it moves, and no step in the middle can go negative.",
    },
    {
      kind: "fix",
      title: "Pick the fix",
      md: "Colleagues suggest three changes to that line. Which one gets the driver back to our image?",
      choices: [
        {
          md: "`(u64)(b[0] | … | b[3] << 24)`",
          result: "0xFFFFFFFF80001000",
          right: false,
          why: "Too late. The number was already negative when you widened it.",
        },
        {
          md: "`(int)b[3] << 24`",
          result: "0xFFFFFFFF80001000",
          right: false,
          why: "C already turned `b[3]` into an `int` by itself. This only writes it down.",
        },
        {
          md: "`(u32)b[3] << 24`",
          result: "0x0000000080001000",
          right: true,
          why: "The byte becomes a `u32` before it moves, so there's no minus sign to land on.",
        },
      ],
    },
    {
      kind: "steps",
      title: "Same image, one more trap",
      md: "The driver can find our image now. Next, an app asks to read it. The driver must first check that the read **ends inside the GPU's memory**. The last address there is `0xFFFFFFFF`, so a read may end at `0x100000000`, just after it.",
      code: "u32 start, len;  /* from the app */\n\nu64 end = start + len;\nif (end > 0x100000000)\n    return -EINVAL;  /* refuse */",
      steps: [
        { md: "The read **starts** at our image. That's the address you just fixed.", type: "u32", hex: "80001000" },
        { md: "The app asks for far too much: `0x80000000` bytes, which is half of the GPU's memory.", type: "u32", hex: "80000000" },
        {
          md: "Add them by hand and you get **nine** digits. That's past the end of memory, so the driver should refuse.",
          type: "true",
          hex: "100001000",
          hot: 1,
        },
        {
          md: "But `start` and `len` are both `u32`, so C adds them as a `u32`. That holds only **eight** digits. The 1 in front falls off.",
          type: "u32",
          hex: "00001000",
        },
        {
          md: "Only now is it stored in the `u64`. Too late: the 1 is gone. `0x1000` looks safe, so the driver **allows** a read that runs off the end of memory.",
          type: "u64",
          hex: "0000000000001000",
        },
      ],
      end: "Same mistake: a wide answer, but a narrow step in the middle. The fix is to widen before adding: (u64)start + len.",
    },
    {
      kind: "aloud",
      question: "What is integer promotion, and how has it caused a real driver bug?",
      answer:
        "C turns anything smaller than an `int` into an `int` before doing maths on it. So an **unsigned byte** can become a **signed value** halfway through.\n\nSay a driver joins four bytes into a 64-bit address. An image at `0x80001000` has `80` as its top byte. Shifting that by 24 sets the **sign bit**, and widening to 64 bits fills the top half with Fs. I cast to `u32` before the shift.\n\nSizes have a similar trap. `start + len` in `u32` can **wrap round** and pass a bounds check. I widen before adding, or use the kernel's `check_add_overflow()`.",
      left: "`stdint.h` types, comparing signed with unsigned, and shift limits",
    },
  ],
};
