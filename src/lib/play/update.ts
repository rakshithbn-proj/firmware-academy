import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-system-design-lesson-scripts.md. Addresses are the written lesson's flash layout.
export const bootloaders: PlayLesson = {
  slug: "bootloaders-and-ota",
  title: "The update that went silent",
  minutes: 7,
  thread: { name: "update", md: "a new program, sent by radio" },
  screens: [
    {
      kind: "context",
      where: "10,000 small devices on the roofs of houses. They measure the weather and send it by radio.",
      happening:
        "You send all of them a **new program**, by radio. The next morning, not one device answers. Somebody would have to climb onto 10,000 roofs. You'll follow this one update through the whole lesson, and make sure that it can't happen again.",
      words: [
        { term: "Flash", meaning: "memory that keeps its contents without power. The program is stored there." },
        { term: "Bootloader", meaning: "a small program that runs first, and then starts the real one. It's never updated." },
      ],
      why: "Nearly every device gets updates today. \"How do you make sure that none of them dies?\" is a standard question.",
      watch: "whether there's always a way back.",
    },
    { kind: "scene", title: "Two places", scene: "update-places" },
    {
      kind: "scene",
      title: "Pull the plug",
      md: "The power can fail at any moment, and a program can be bad. Choose, and compare **one place** for the program with **two**.",
      scene: "update-plug",
    },
    {
      kind: "steps",
      title: "Look before you start",
      md: "Before the bootloader starts the new program in B, it checks three things. If one of them is wrong, it starts the old one in A.",
      code: "if (!undamaged(B))        start(A);\nif (!signed_by_us(B))     start(A);\nif (version(B) < oldest)  start(A);\nstart(B);",
      steps: [
        { md: "Did every byte arrive? A **checksum** over the whole program (a hash) tells you that.", line: 1 },
        { md: "Does it come from us? Only we can make our **signature**. The bootloader can check it. Otherwise anybody could send a program.", line: 2 },
        { md: "Is it too old? An old program may have a known **security hole**. The device remembers the oldest version it may still start.", line: 3 },
        { md: "Only when all three are fine does B start.", line: 4 },
      ],
      end: "Undamaged, genuine, and not too old.",
    },
    {
      kind: "fix",
      title: "Which check catches it?",
      md: "An attacker sends your devices version 3, **your own** program from two years ago. It has a security hole that you closed long ago. Which check stops it?",
      choices: [
        {
          md: "The checksum",
          verdict: "Every byte is right",
          right: false,
          why: "The program isn't damaged. The checksum only finds mistakes on the way.",
        },
        {
          md: "The signature",
          verdict: "It's really yours",
          right: false,
          why: "You signed it yourself, two years ago. Genuine doesn't mean safe.",
        },
        {
          md: "The version",
          verdict: "Too old",
          right: true,
          why: "That's why the third check is there. When you close a hole, you also raise the **oldest version** that may start.",
        },
      ],
    },
    { kind: "scene", title: "Same update, one more trap", scene: "update-silent" },
    {
      kind: "fix",
      title: "When is it fine?",
      md: "The new program has to say \"I'm fine\", otherwise the old one comes back. **When** does it say that?",
      choices: [
        {
          md: "In its very first line",
          verdict: "Too early",
          right: false,
          why: "The silent program would have got that far too. Then there's no way back.",
        },
        {
          md: "When it has reached the server by radio",
          verdict: "The way back is open",
          right: true,
          why: "If the radio works, you can always send a repair. So check **exactly that** which the next update needs.",
        },
        {
          md: "Never, just to be on the safe side",
          verdict: "The old one always comes back",
          right: false,
          why: "After each restart the device would run the old program again, and the update would never be finished.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How do you update devices that nobody can get to?",
      answer:
        "One rule: at **every moment** the power may fail, and the device must still start something that can be updated again.\n\nSo there are **two places** for the program. The new one goes into the free place while the old one is running. Only when it's complete does the bootloader switch over.\n\nBefore that it checks: is it undamaged, is it **signed** by us, and is it not too old?\n\nThen the new program starts **on trial**. Only when it has reached the server does it confirm that it's fine. If it doesn't, the device restarts, and the bootloader takes the old one.\n\nAnd I test it by cutting the power, thousands of times, at random moments.",
      left: "swapping the two places, how the bootloader jumps into the program, and how the first program is protected",
    },
  ],
};
