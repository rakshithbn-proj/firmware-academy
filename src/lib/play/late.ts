import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-maths-lesson-scripts.md. Calls checked against the written lesson's module (kernel 6.17).
export const kernelTimers: PlayLesson = {
  slug: "kernel-timers-and-workqueues",
  title: "The alarm that wasn't allowed to wait",
  minutes: 8,
  thread: { name: "answer", md: "must come within 500 ms" },
  screens: [
    {
      kind: "context",
      where: "Linux, and your driver for a small sensor chip. It sends commands to the chip, and the chip answers.",
      happening:
        "Sometimes the chip gets stuck and **doesn't answer**. Then the driver should reset it after 500 ms. You write that. The first time it's needed, the whole computer **stops**. You'll follow this one missing answer through the whole lesson.",
      words: [
        { term: "Driver", meaning: "the part of Linux that knows how to talk to one device." },
        { term: "Sleep", meaning: "code waits, and the processor does something else in the meantime." },
        { term: "Callback", meaning: "a function that you hand over, and that somebody else calls later." },
      ],
      why: "Every driver has to do something \"later\". Interviewers ask which tool you take, and why.",
      watch: "where the code runs.",
    },
    { kind: "scene", title: "An alarm for 500 ms", scene: "late-alarm" },
    { kind: "scene", title: "Where does it run?", scene: "late-where" },
    {
      kind: "steps",
      title: "Pass it on",
      md: "So the timer doesn't do the reset itself. It passes the job on to a **worker**, a kernel thread that may sleep.",
      code: "void no_answer(struct timer_list *t)\n{\n    queue_work(wq, &reset_work);\n}\n\nvoid reset_chip(struct work_struct *w)\n{\n    write_over_slow_bus(RESET);\n    msleep(10);\n}",
      steps: [
        { md: "After 500 ms without an answer, the kernel calls this function. It still may not sleep. (What's in the brackets doesn't matter here.)", line: 1 },
        { md: "So it only leaves a note, `reset_work`: \"please call `reset_chip`\". That takes no time.", line: 3 },
        { md: "`wq` is where the notes lie, a list of jobs. It's called a **workqueue**.", line: 3 },
        { md: "A moment later, a worker takes the job from the list, and calls this one.", line: 6 },
        { md: "The worker is a thread like any other. It **may sleep** while the slow bus is working. Then `msleep(10)`: 10 ms of sleep, until the chip is ready again.", line: 8 },
      ],
      end: "The timer says when. The worker does the job.",
    },
    {
      kind: "scene",
      title: "Four tools",
      md: "Four ways to do something later. Two questions decide: how exact must it be, and may it sleep?",
      scene: "late-tools",
    },
    {
      kind: "fix",
      title: "The temperature",
      md: "**Once a second**, the driver should read the chip's temperature, over the slow bus. That takes 3 ms, and it has to sleep. Which tool do you take?",
      choices: [
        {
          md: "An `hrtimer`, it's the most exact",
          verdict: "May not sleep",
          right: false,
          why: "Reading over the slow bus would stop the computer, just like the reset did. And nobody needs a temperature exact to the microsecond.",
        },
        {
          md: "A delayed work, which queues itself again each time",
          verdict: "Later, and may sleep",
          right: true,
          why: "It waits for a second, runs in a **worker**, and sets itself up again at the end. That's the normal way for everything slow and regular.",
        },
        {
          md: "A `timer`, a second is long enough",
          verdict: "May not sleep either",
          right: false,
          why: "How long you wait before isn't the question. What counts is **where** the function runs then.",
        },
      ],
    },
    { kind: "scene", title: "Same driver, one more trap", scene: "late-removed" },
    {
      kind: "fix",
      title: "In which order?",
      md: "The driver is being removed. The timer can queue the work, and the work uses the memory. In which order do you stop them?",
      choices: [
        {
          md: "The work, then the timer, then the memory",
          verdict: "The timer rings once more",
          right: false,
          why: "Between the first two steps the timer can go off, and **queue the work again**. Then it runs after the memory is gone.",
        },
        {
          md: "The memory first, then nothing can use it any more",
          verdict: "That's exactly the crash",
          right: false,
          why: "The callbacks don't know that it's gone. They use it anyway.",
        },
        {
          md: "The timer, then the work, then the memory",
          verdict: "From the start of the chain",
          right: true,
          why: "First the one that **starts** the others. And each time you wait until it's really finished: `timer_shutdown_sync()`, then `cancel_work_sync()`.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How do you do something later in a Linux driver? Which tool do you take?",
      answer:
        "I ask two questions: how **exact** must it be, and may the code **sleep**?\n\nFor a rough limit, like \"no answer after 500 ms\", I take a `timer`. For exact, regular moments an `hrtimer`. Both callbacks run in between, so they have to be short, and **may not sleep**.\n\nIf the job needs a slow bus or a pause, it belongs in a **work item**. A worker thread runs it, and that may sleep. Often it's both: the timer rings, and only queues the work.\n\nWhen the driver goes, I stop everything before I free the memory. First the one that starts the others, and with the `_sync` functions, which wait until a callback has finished.",
      left: "kernel threads, your own workqueues, how a precise timer keeps its rhythm, and the older names of these functions",
    },
  ],
};
