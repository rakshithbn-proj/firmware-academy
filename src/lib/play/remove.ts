import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-linux-drivers-lesson-scripts.md.
export const managedResources: PlayLesson = {
  slug: "devm-managed-resources",
  title: "The handler that outlived its clock",
  minutes: 6,
  thread: { name: "driver", md: "takes things, and gives them back" },
  screens: [
    {
      kind: "context",
      where: "A Linux board with a fan. You've written its driver, the part of Linux that controls it.",
      happening:
        "It works, until somebody **removes the driver** for an update. Then the board sometimes freezes. The bug is in how the driver **leaves**. You'll follow this one driver through the whole lesson.",
      words: [
        { term: "Probe", meaning: "the driver's setup function. Here it takes what it needs: memory, a clock, an interrupt." },
        { term: "Clock", meaning: "the fan's hardware only works while its clock runs. Reading from it without one can freeze the board." },
        { term: "Interrupt handler", meaning: "a small function of the driver. Linux calls it when the fan's hardware asks for attention." },
      ],
      why: "Cleaning up is where reviewers find most bugs in drivers, because nobody tests it.",
      watch: "the order in which things are given back.",
    },
    { kind: "scene", title: "Take, and give back", scene: "remove-pile" },
    {
      kind: "steps",
      title: "A probe without cleanup",
      md: "Say the clock can't be found today. What does probe have to give back? Look only at the green lines.",
      code: "fan = devm_kzalloc(dev, sizeof(*fan),\n                   GFP_KERNEL);\nif (!fan)\n    return -ENOMEM;\n\nfan->clock = devm_clk_get_enabled(dev, NULL);\nif (IS_ERR(fan->clock))\n    return PTR_ERR(fan->clock);\n\nreturn devm_request_irq(dev, irq,\n        fan_handler, 0, \"fan\", fan);",
      steps: [
        { md: "It takes memory for its own data. That works. (`devm_` stands for \"device-managed\".)", line: 1 },
        { md: "It asks for the clock, and that **fails**.", line: 6 },
        { md: "So it returns the error. No line here frees the memory, and none has to: Linux sees the error and gives back **everything taken so far**.", line: 8 },
        { md: "On a good day it goes on, and takes the interrupt last.", line: 10 },
      ],
      end: "Without devm_, every one of these exits needs its own cleanup, in the right order.",
    },
    {
      kind: "scene",
      title: "Remove the driver",
      md: "The fan still sends interrupts while the driver leaves. Give things back one by one, and see what the next interrupt does. **Try both orders.**",
      scene: "remove-order",
    },
    {
      kind: "fix",
      title: "One more thing to take",
      md: "The handler now also writes into a **buffer**. So probe takes four things. When does it ask for the interrupt?",
      choices: [
        {
          md: "First, so that no interrupt is missed",
          verdict: "Far too early",
          right: false,
          why: "Then it's given back last. The handler could still run when the buffer and the clock are gone. It could even run before they're there.",
        },
        {
          md: "Last, after the clock and the buffer",
          verdict: "First to go",
          right: true,
          why: "Taken last means given back **first**. From then on no handler runs, and the rest can go safely.",
        },
        {
          md: "After the clock, but before the buffer",
          verdict: "One is missing",
          right: false,
          why: "The clock is safe now. But the buffer is given back before the interrupt, and the handler still writes into it.",
        },
      ],
    },
    { kind: "scene", title: "Same driver, one more trap", scene: "remove-open" },
    {
      kind: "fix",
      title: "What must not be devm?",
      md: "`devm_` gives a thing back when the driver leaves. For which of these is that **too early**?",
      choices: [
        {
          md: "The clock",
          verdict: "Just right",
          right: false,
          why: "Only the driver uses the clock. When it leaves, nobody needs the clock any more.",
        },
        {
          md: "The memory that programs reach through the open file",
          verdict: "Yes, that one",
          right: true,
          why: "The file can stay open after the driver has left. So this memory needs a **count of its users**, and goes when the last one is done. Linux has `kref` for that.",
        },
        {
          md: "The interrupt",
          verdict: "Just right",
          right: false,
          why: "The handler belongs to the driver, and must go with it. As the very first thing, even.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "What does devm do for a driver, and when is it wrong?",
      answer:
        "A `devm_` function takes something and tells Linux to give it back **by itself**: when probe fails, or when the driver leaves. Always in reverse order, the last one first. So probe can simply return on every error.\n\nThat makes the order in probe important. I ask for the interrupt **last**. Then it goes first, and no handler runs without its clock or its memory.\n\nIt's wrong for anything that lives longer than the driver, such as memory behind a file that a program still has open. That needs a count of its users.",
      left: "how to add your own cleanup steps with `devm_add_action_or_reset()`, and how to test that cleaning up works",
    },
  ],
};
