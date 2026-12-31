import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-maths-lesson-scripts.md. Formulas from the written lesson, computed in link-model.ts.
export const performanceMath: PlayLesson = {
  slug: "performance-math",
  title: "The link that wasn't even full",
  minutes: 8,
  thread: { name: "link", md: "950 messages a second" },
  screens: [
    {
      kind: "context",
      where: "A small box in a factory. It collects messages from sensors, and sends them on over a radio link.",
      happening:
        "With 600 messages a second, everything was fine. Now a new machine brings it to **950**. The link could do 1000. But the messages come late, and some get lost. You'll follow this one link through the whole lesson.",
      words: [
        { term: "Link", meaning: "the connection that sends the messages, one after the other." },
        { term: "Buffer", meaning: "memory where messages wait until it's their turn." },
      ],
      why: "\"How big must the buffer be?\" is asked on the whiteboard. A few small sums are enough.",
      watch: "how long a message waits.",
    },
    { kind: "scene", title: "How full is it?", scene: "link-full" },
    { kind: "scene", title: "Why a queue forms", scene: "link-queue" },
    {
      kind: "scene",
      title: "Fill it up",
      md: "On average, a message takes 1 ms to send. How long is it in the box, with the waiting? Make the link fuller. (This is for messages of mixed sizes. If all were equally long, they'd wait about half as long.)",
      scene: "link-fill",
    },
    {
      kind: "steps",
      title: "How many are inside?",
      md: "How many messages are in the box at the same time? Multiply **how many come** by **how long each one stays**. This is called **Little's law**.",
      code: "come per second   stay     inside\n600               2.5 ms   1.5\n950               20 ms    19",
      steps: [
        { md: "Before, the link was 60 % full, and a message stayed 2.5 ms. 600 a second × 0.0025 seconds = **1.5**. There was hardly ever anybody waiting.", line: 2 },
        { md: "Now: 950 a second × 0.020 seconds = **19**. And that's only the average.", line: 3 },
        { md: "But the buffer has room for only **16**. When it's full, the next message finds no place, and is **lost**.", line: 3 },
      ],
      end: "Not even twice as many messages, but 13 times as many inside.",
    },
    {
      kind: "fix",
      title: "Messages get lost",
      md: "The buffer has room for 16, and 19 want to be inside. So some messages get lost, and the rest are 20 ms late. What helps against **both**?",
      choices: [
        {
          md: "Make room for 1000 messages",
          verdict: "Not lost, but late",
          right: false,
          why: "The messages still need 20 ms on average, and often much longer. A buffer doesn't make the link faster.",
        },
        {
          md: "Take a faster processor for the box",
          verdict: "The link is the narrow part",
          right: false,
          why: "The box isn't too slow. Sending takes 1 ms per message, whatever the processor does.",
        },
        {
          md: "Shorten the header from 45 bytes to 5. Then the link is only 65 % full",
          verdict: "2 ms inside, not 20",
          right: true,
          why: "Below about **70 %**, the queue stays short. The full address isn't needed in each message: a small number says which sensor it is.",
        },
      ],
    },
    { kind: "scene", title: "Same link, one more trap", scene: "link-eight" },
    {
      kind: "fix",
      title: "How many at a time?",
      md: "950 messages a second, and each answer takes **20 ms**. How many messages must be allowed to be on the way at the same time? Multiply how many come by how long each one takes, as you did for the box.",
      choices: [
        {
          md: "8 are enough, if the link gets even faster",
          verdict: "Still 400 a second",
          right: false,
          why: "The link is idle most of the time already. It's waiting for answers.",
        },
        {
          md: "At least 19, so take 32",
          verdict: "950 × 0.020 = 19",
          right: true,
          why: "It's the same sum as for the buffer. And you take a bit more, because an answer sometimes needs longer than 20 ms.",
        },
        {
          md: "As many as possible, 10,000",
          verdict: "A new queue somewhere else",
          right: false,
          why: "It isn't too slow then. But when the server gets stuck, 10,000 messages are on the way, and nobody knows which have arrived.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Your link is 95 % full, and everything is late. Why, and what do you do?",
      answer:
        "First I calculate how full it really is: messages per second, times bytes, **times 8**, against the bits per second of the link.\n\nMessages don't come evenly. When several come at once, they wait. The fuller the link, the less free time there is to catch up. At 50 % full, a message needs twice its sending time. At 95 %, **20 times**.\n\nThe number inside is **rate times time**. With that I choose the buffer, and also how many messages may be on the way.\n\nThen I make the link less full, below about 70 %: a faster link, or shorter messages. A bigger buffer only hides the problem.",
      left: "bandwidth sums for memory and cameras, when a slow search beats a fast one, and the formulas behind the waiting",
    },
  ],
};
