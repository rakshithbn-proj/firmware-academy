// The packet buffer: what the CPU's cache holds, what memory holds, what the card sent, and whose turn it is.

export type Packet = { cache: number; memory: number; sent: number | null; mapped: boolean };

export const FIRST: Packet = { cache: 1, memory: 1, sent: null, mapped: false };

/** The CPU writes the next packet. It goes into the cache, and stays there. */
export const write = (p: Packet): Packet => ({ ...p, cache: p.cache + 1, sent: null });
/** Mapping writes the cache to memory and hands the buffer to the card. */
export const map = (p: Packet): Packet => ({ ...p, memory: p.cache, mapped: true, sent: null });
export const unmap = (p: Packet): Packet => ({ ...p, mapped: false, sent: null });
/** The card reads memory. It never looks into the cache. */
export const send = (p: Packet): Packet => ({ ...p, sent: p.memory });
