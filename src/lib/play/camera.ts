import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-linux-drivers-lesson-scripts.md. The log line is an SMMUv3 event, as arm-smmu-v3.c prints it.
export const iommu: PlayLesson = {
  slug: "iommu-and-dma-remapping",
  title: "The camera that stopped after one picture",
  minutes: 6,
  thread: { name: "camera", md: "writes its picture to `0xFFF00000`" },
  screens: [
    {
      kind: "context",
      where: "A Linux board with a camera. The camera's hardware writes each picture into memory by itself. You write its driver.",
      happening:
        "The first picture is perfect. Then the camera **stops**, and there's a strange line in the log. You'll follow this one camera and its picture buffer through the whole lesson.",
      words: [
        { term: "DMA", meaning: "a device writes into memory by itself, without the processor." },
        { term: "IOMMU", meaning: "a **gate** between the devices and memory. It checks every address that a device uses." },
        { term: "Page", meaning: "memory is handled in pieces of `0x1000` bytes. One piece is a page." },
      ],
      why: "Every phone, server and GPU has such a gate.",
      watch: "what's in the gate's table, and when.",
    },
    { kind: "scene", title: "The gate", scene: "camera-gate" },
    {
      kind: "scene",
      title: "Ask the gate",
      md: "The picture has `0x2000` bytes, so the table has two pages. Let the camera write to different addresses.",
      scene: "camera-ask",
    },
    {
      kind: "steps",
      title: "Read the complaint",
      md: "When the gate refuses, the kernel writes a line. This one came after the first picture:",
      code: "arm-smmu-v3 2b400000.iommu: event:\n    F_TRANSLATION\n    client: 50000000.camera\n    sid: 0x100\n    iova: 0xfff00000",
      steps: [
        { md: "The gate speaks. On Arm it's called an **SMMU**.", line: 1 },
        { md: "The reason: there's **no entry in the table** for this address.", line: 2 },
        { md: "Who asked? Our camera. The `sid` below is its number at the gate.", line: 3 },
        { md: "And the address the camera used. That's the **start of our buffer**. A moment ago it was in the table!", line: 5, type: "iova", hex: "FFF00000" },
      ],
      end: "Right device, right address, but no entry. So the entry must have gone.",
    },
    { kind: "scene", title: "The second picture", scene: "camera-second" },
    {
      kind: "fix",
      title: "Fix the driver",
      md: "The driver takes the buffer out of the table while the camera is still writing. How do you fix it?",
      choices: [
        {
          md: "Switch the gate off, so that nothing is refused",
          verdict: "Much worse",
          right: false,
          why: "Now the camera really writes there. But the memory may belong to somebody else by then, and gets a picture written over it.",
        },
        {
          md: "Stop the camera first, and unmap after that",
          verdict: "All pictures arrive",
          right: true,
          why: "The entry has to stay as long as the camera may use the address. For a film, map the buffers **once** at the start, and unmap them when the camera has stopped.",
        },
        {
          md: "Give the camera the real address, `0x8A410000`",
          verdict: "Refused",
          right: false,
          why: "The gate looks that one up as well, and it isn't in the table. A device must only use the address that the map call returned.",
        },
      ],
    },
    { kind: "scene", title: "Same camera, one more trap", scene: "camera-end" },
    {
      kind: "fix",
      title: "Another line in the log",
      md: "Weeks later. The table has `0xFFF00000` up to `0xFFF01FFF`, and the camera is running. The log says **no entry**, `iova: 0xfff02040`. What happened?",
      choices: [
        {
          md: "The driver has unmapped too early again",
          verdict: "Not this time",
          right: false,
          why: "Then the first refused address would be **inside** the buffer, as it was before. This one is behind its end.",
        },
        {
          md: "The camera writes past the end of its buffer",
          verdict: "Yes, 0x40 too far",
          right: true,
          why: "The buffer ends at `0xFFF02000`. So either the picture is bigger than the driver thinks, or the hardware writes a bit more than it needs. Map **everything** it may touch.",
        },
        {
          md: "Another device has used the camera's table",
          verdict: "It has its own",
          right: false,
          why: "Each device has its own number at the gate, and its own table. The line names the camera.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Why do you put an IOMMU, a gate, in front of a device?",
      answer:
        "First, **protection**. A device that does DMA could write anywhere. With the IOMMU, it only reaches what the kernel has put into its table. A bug in the camera or its driver can't destroy other memory.\n\nSecond, it **translates**. Pages that are scattered in memory look like one piece to the device.\n\nMy driver doesn't program it. It uses the DMA API: a map adds the entry, an unmap removes it. If the log shows a fault, I compare the address with the buffer: **inside** it means unmapped too early, **behind** it means it wrote too far.",
      left: "how a device is handed to a virtual machine, how a GPU can share a program's addresses, and what the gate costs",
    },
  ],
};
