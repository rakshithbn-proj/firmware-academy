import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-linux-drivers-lesson-scripts.md.
export const platformDrivers: PlayLesson = {
  slug: "platform-drivers",
  title: "The driver that was never called",
  minutes: 6,
  thread: { name: "fan", md: "one fan controller, at `0x40010000`" },
  screens: [
    {
      kind: "context",
      where: "A small Linux board. Inside its main chip is a controller for a fan, and you write the driver for it.",
      happening:
        "The driver loads **without any error**. But the fan doesn't turn, and not one line of your setup code has run. You'll follow this one fan through the whole lesson.",
      words: [
        { term: "Driver", meaning: "the piece of Linux that knows how to work one kind of hardware." },
        { term: "Probe", meaning: "your driver's setup function. You write it, and **Linux** calls it." },
        { term: "Device tree", meaning: "a file that comes with the board. It lists the hardware that's on it." },
      ],
      why: "\"My probe is never called\" is the first problem in nearly every driver job, and a favourite in interviews.",
      watch: "who decides that probe is called.",
    },
    { kind: "scene", title: "Who calls probe", scene: "fan-match" },
    {
      kind: "steps",
      title: "What probe asks for",
      md: "Probe is called, and `dev` is our fan. The driver asks for everything. (Ignore small extras such as `0` and `NULL`.)",
      code: "/* fan_probe(dev) */\nregs =\n    devm_platform_ioremap_resource(dev, 0);\nirq = platform_get_irq(dev, 0);\nclock =\n    devm_clk_get_enabled(&dev->dev, NULL);\n...\nwritel(1, regs + FAN_ON);\nreturn 0;",
      steps: [
        { md: "Where are the fan's registers, the addresses that control it? Linux knows that from the **device tree**.", line: 3, type: "addr", hex: "40010000" },
        { md: "Which interrupt does it use to call for attention? Also from the device tree.", line: 4 },
        { md: "The fan's hardware only runs with a clock. The device tree says which one, and this call switches it on.", line: 6 },
        { md: "Now it can write to the fan's registers, and the fan turns.", line: 8 },
        { md: "0 means: it worked. The fan and the driver now belong together.", line: 9 },
      ],
      end: "A board with the fan at another address needs another device tree, not another driver.",
    },
    { kind: "scene", title: "Loaded, and silent", scene: "fan-silent" },
    {
      kind: "fix",
      title: "Probe is never called",
      md: "The driver is loaded, there's no error, and the fan stands still. What do you check first?",
      choices: [
        {
          md: "Put a print into every line of `probe`",
          verdict: "Nothing is printed",
          right: false,
          why: "Probe never runs, so none of the prints do. One print in its first line is enough to find that out.",
        },
        {
          md: "Compare the name in the device tree with the names in the driver",
          verdict: "There it is",
          right: true,
          why: "No match, no call. Look at the tree the board is **really using**: `/proc/device-tree` shows it. Also check that the entry isn't switched off with `status = \"disabled\"`.",
        },
        {
          md: "Check whether `0x40010000` is the right address",
          verdict: "Too early",
          right: false,
          why: "The address is only used **inside** probe. Probe hasn't run, so nobody has used it yet. First find out why.",
        },
      ],
    },
    { kind: "scene", title: "Same fan, one more trap", scene: "fan-later" },
    {
      kind: "fix",
      title: "The clock isn't there yet",
      md: "Asking for the clock gives your `probe` the answer \"not yet\", `-EPROBE_DEFER`. What does it do?",
      choices: [
        {
          md: "Ask again in a loop, until the clock is there",
          verdict: "It may never come",
          right: false,
          why: "The clock's driver may be next in line, behind you. You'd be waiting for somebody who is waiting for you.",
        },
        {
          md: "Return \"not yet\" to Linux",
          verdict: "Called again later",
          right: true,
          why: "Linux keeps a list of these devices and calls their probe again when other drivers have started. The helper `dev_err_probe()` does it without filling the log.",
        },
        {
          md: "Return \"no such device\"",
          verdict: "Given up",
          right: false,
          why: "That's a real error, so Linux doesn't try again. The fan stands still, although the clock comes a moment later.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Your driver loads, but probe is never called. What do you check?",
      answer:
        "Linux calls probe only when a device and a driver **match**. Hardware inside the chip can't be discovered, so the device tree lists it. The name in its `compatible` line must be one that the driver can handle.\n\nSo I compare the two names in the tree the board is really using, and check that the entry isn't switched off.\n\nIf probe **is** called but the device still isn't set up, I look for `-EPROBE_DEFER`. It's waiting for something, such as a clock, whose driver hasn't started yet. Linux calls probe again later.",
      left: "a complete driver to copy from, with its device tree entry",
    },
  ],
};
