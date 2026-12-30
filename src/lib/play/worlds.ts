import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-30-week-3-lesson-scripts.md. The addresses and the wrapping check are the written lesson's.
export const trustZone: PlayLesson = {
  slug: "exception-levels-and-trustzone",
  title: "The request it trusted",
  minutes: 6,
  thread: { name: "request", md: "`addr` and `len`: where to write, how much" },
  screens: [
    {
      kind: "context",
      where: "The main chip of a phone, an Arm processor. **Linux** runs the phone. A tiny second program in the same chip guards the phone's secret key.",
      happening:
        "Linux asks that guard for things such as a signature. It sends a **request**: \"write your answer to address `addr`, `len` bytes\". One day a request makes the guard destroy **its own secret**. You'll follow this one request through the whole lesson.",
      words: [
        { term: "Normal world", meaning: "where Linux and all the apps run." },
        { term: "Secure world", meaning: "where the guard runs, our **secure service**. Arm calls this split into two worlds **TrustZone**." },
        { term: "Monitor", meaning: "a small program that is the only door between the two worlds." },
      ],
      why: "Phones, cars and servers keep their keys this way. If somebody breaks into Linux, the secure side must still **hold**.",
      watch: "who chose the numbers in the request.",
    },
    { kind: "scene", title: "Up through the levels", scene: "worlds-levels" },
    { kind: "scene", title: "Two kinds of memory", scene: "worlds-memory" },
    { kind: "scene", title: "Asked to hurt itself", scene: "worlds-deputy" },
    {
      kind: "steps",
      title: "The check that said yes",
      md: "So the service checks each request first. Normal memory goes from `START` to `END`, and the answer must fit in there. Let's try three requests. The box shows `addr + len`, the end of the answer.",
      code: "#define START 0x80000000\n#define END   0xC0000000\n\nif (addr >= START &&\n    addr + len <= END)\n    write_answer(addr, len);",
      steps: [
        { md: "A good request: `addr` is `0x80001000`, `len` is `0x1000`. It starts after `START` and ends before `END`. **Yes**, that's fine.", line: 5, type: "end", hex: "0000000080002000" },
        { md: "The attack from before: `addr` is `0xFE000000`, where the key is. The end is far behind `END`. **No**, refused.", line: 5, type: "end", hex: "00000000FE001000" },
        {
          md: "A cleverer one. `addr` is `0x80001000` again, but `len` is **`0xFFFFFFFFFFFFF000`**, a giant number. The real sum is `0x10000000080000000`. That's one digit too long for 64 bits, so the 1 in front falls off. The sum **wraps** to a small number.",
          line: 5,
          type: "end",
          hex: "0000000080000000",
        },
        { md: "`0x80000000` is before `END`, so the check says **yes**. The service starts to write a giant answer, out of normal memory and over everything behind it.", line: 6 },
      ],
      end: "The check was right. The sum was wrong.",
    },
    {
      kind: "fix",
      title: "Pick the check",
      md: "Say the code has already made sure that `addr` is between `START` and `END`. Now catch the giant `len`:\n\n```text\nSTART 0x80000000\nEND   0xC0000000\naddr  0x80001000\nlen   0xFFFFFFFFFFFFF000\n```\n\nWhich check refuses it?",
      choices: [
        {
          md: "`addr + len >= START && addr + len <= END`",
          verdict: "Says yes",
          result: "0x80000000",
          right: false,
          why: "The sum still wraps to `0x80000000`. That's exactly `START`, so it passes both parts.",
        },
        {
          md: "`len <= END - addr`",
          verdict: "Refused",
          result: "space left: 0x3FFFF000",
          right: true,
          why: "`END - addr` is the space that's left. It can't wrap, because `addr` is before `END`. The giant `len` is much bigger than that.",
        },
        {
          md: "`addr + len < END`",
          verdict: "Says yes",
          result: "0x80000000",
          right: false,
          why: "`<` instead of `<=` makes no difference here. The sum has already wrapped before it's compared.",
        },
      ],
    },
    { kind: "scene", title: "Same request, one more trap", scene: "worlds-race" },
    {
      kind: "fix",
      title: "Hold it still",
      md: "The check itself is right now. But the request lies in normal memory, and Linux can change it **at any moment**. How does the service protect itself?",
      choices: [
        {
          md: "Check the request a second time, just before using it",
          verdict: "Still open",
          right: false,
          why: "Linux can change it after the second check too. The gap is smaller, but an attacker can try a million times.",
        },
        {
          md: "Copy the request into secure memory. Check the copy, and use the copy",
          verdict: "Closed",
          right: true,
          why: "Linux can't write to secure memory. Whatever it does now, the numbers that were checked are the numbers that are used.",
        },
        {
          md: "Ask the monitor to pass the request on faster",
          verdict: "Still open",
          right: false,
          why: "The change doesn't happen on the way. It happens while the service is working, from another core.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Explain exception levels and TrustZone.",
      answer:
        "**Exception levels** say how much code may do. Apps run at EL0, Linux at EL1, and the secure monitor at EL3. You go up by a call such as `svc` or `smc`, and you come back down with `eret`.\n\n**TrustZone** is a second split: a normal world and a secure world. Only the monitor switches between them. The hardware refuses the normal world's accesses to secure memory, whatever level they come from.\n\nLinux asks for a secure service with the `smc` instruction. The service must treat every number from Linux as hostile. It copies the request into secure memory, and checks it there. And it compares `len` with the space that's left, so that no sum can wrap.",
      left: "level 2, where one chip runs several systems, how calls are numbered, how a phone starts up in stages, and OP-TEE, a real secure system",
    },
  ],
};
