// One line of the receive buffer, as the cache and the memory hold it.

/** `cache` is null when there's no copy. */
export type Line = { cache: number | null; memory: number };

export const START: Line = { cache: null, memory: 0x0200 };

/** The CPU reads: from its copy if there is one, else the line is fetched from memory first. */
export const read = (line: Line): Line => (line.cache === null ? { ...line, cache: line.memory } : line);

/** The DMA engine writes the next message into memory. The cache isn't told. 0x1000 to 0xF000, then round again. */
export const arrive = (line: Line): Line => ({ ...line, memory: (((line.memory >> 12) % 15) + 1) << 12 });

export const invalidate = (line: Line): Line => ({ ...line, cache: null });
