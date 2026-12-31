import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-linux-drivers-lesson-scripts.md. An arm64 board whose network card doesn't look into the CPU's caches.
export const linuxDma: PlayLesson = {
  slug: "linux-dma-api",
  title: "The packet with the old bytes",
  minutes: 7,
  thread: { name: "packet", md: "`buf`, shared by CPU and card" },
  screens: [
    {
      kind: "context",
      where: "A Linux board with an Arm processor and a network card. You write the card's driver.",
      happening:
        "The driver puts a packet into memory, and the card fetches it from there and sends it. On your PC that works. On the Arm board, the other side now and then receives **old bytes**. You'll follow this one packet through the whole lesson.",
      words: [
        { term: "Buffer", meaning: "a piece of memory for the packet. Ours is called `buf`." },
        { term: "DMA", meaning: "the card reads and writes memory by itself, without the CPU." },
        { term: "Cache", meaning: "small, fast memory inside the CPU. It holds copies, and new values can be there first." },
      ],
      why: "\"It works on x86 and fails on Arm\" is a classic. GPU, network and storage drivers all live on this.",
      watch: "whose turn it is to touch the buffer.",
    },
    { kind: "scene", title: "Written, but not there", scene: "packet-old" },
    { kind: "scene", title: "Hand it over", scene: "packet-map" },
    {
      kind: "steps",
      title: "Hand it over, in code",
      md: "The same thing in the driver. `buf` holds the new packet, `len` is its length, and `dev` is our card.",
      code: "dma = dma_map_single(dev, buf, len,\n                     DMA_TO_DEVICE);\nif (dma_mapping_error(dev, dma))\n    return -ENOMEM;\n\ncard_send(dma, len);\nwait_until_sent();\ndma_unmap_single(dev, dma, len,\n                 DMA_TO_DEVICE);",
      steps: [
        { md: "The CPU knows the buffer by this address. The card may know **the same memory** by another one.", line: 1, type: "buf", hex: "FFFF000008A41000" },
        { md: "**Map** hands it over. `DMA_TO_DEVICE` says which way the bytes go. You get back the address that **the card** must use.", line: 1, type: "dma", hex: "88A41000" },
        { md: "Mapping can fail, so always check. `-ENOMEM` is Linux's code for: out of memory.", line: 3 },
        { md: "The card gets its own address, and fetches the packet. The buffer is the card's now, so don't touch it.", line: 6 },
        { md: "Wait until the card has read all of it. Taking the buffer back earlier would be too early.", line: 7 },
        { md: "**Unmap** takes it back. Now the CPU may write the next packet into it.", line: 8 },
      ],
      end: "Never work out the card's address yourself. Only the kernel knows it.",
    },
    {
      kind: "scene",
      title: "Whose buffer is it?",
      md: "Send a packet the right way: write, map, send. Then unmap, and try it again, but **write after the map**.",
      scene: "packet-turns",
    },
    {
      kind: "fix",
      title: "Add a time stamp",
      md: "The packet should carry the time at which it leaves. Your driver writes it into `buf`. Where does that line go?",
      choices: [
        {
          md: "After `card_send()`, to be as exact as possible",
          verdict: "Too late",
          right: false,
          why: "The card may already have read those bytes. And the buffer isn't yours now.",
        },
        {
          md: "Before `dma_map_single()`",
          verdict: "It goes out",
          right: true,
          why: "The buffer is still the CPU's. The map then writes all of it to memory, with the time stamp.",
        },
        {
          md: "Between the map and `card_send()`",
          verdict: "Old time stamp",
          right: false,
          why: "The map has already written the cache to memory. Your time stamp comes after that and stays in the cache, just as you saw.",
        },
      ],
    },
    { kind: "scene", title: "Same buffer, one more trap", scene: "packet-sync" },
    {
      kind: "fix",
      title: "The second packet",
      md: "Packets now arrive in the same buffer, and it stays mapped. The card says: the second one is there. What do you do before you read it?",
      choices: [
        {
          md: "Nothing. The card is done, so read it",
          verdict: "Old bytes",
          right: false,
          why: "The CPU still has its copy of the first packet, and reads that one.",
        },
        {
          md: "`dma_sync_single_for_cpu()`",
          verdict: "The new packet",
          right: true,
          why: "It makes the buffer the CPU's and throws the old copy away. When you've read the packet, give it back with `dma_sync_single_for_device()`.",
        },
        {
          md: "`dma_sync_single_for_device()`",
          verdict: "The wrong way",
          right: false,
          why: "That gives the buffer to the card. You want to read it now, so it has to come to **you**.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Your driver works on a PC, but sends old data on an Arm board. Why?",
      answer:
        "On a PC, devices look into the CPU's caches. Many Arm boards don't do that. So the new bytes are still in the cache, and the device reads old ones from memory.\n\nThe DMA API solves it with **ownership**. `dma_map_single()` writes the cache to memory, hands the buffer to the device, and returns the address that the device must use. Until the unmap, the CPU doesn't touch it.\n\nIf a buffer stays mapped, I move it back and forth with `dma_sync_single_for_cpu()` and `..._for_device()`. With `CONFIG_DMA_API_DEBUG` the kernel tells me about mistakes.",
      left: "memory that both sides use all the time (coherent mappings), scattered buffers, and DMA masks",
    },
  ],
};
