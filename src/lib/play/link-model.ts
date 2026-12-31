// One link that sends a message per millisecond. Average time inside with random arrivals (M/M/1), from the written lesson.

const SEND_MS = 1;
export const timeInside = (full: number) => SEND_MS / (1 - full);
/** Little's law: how many are inside = how many come per second x how long each stays. */
export const inside = (perSecond: number, ms: number) => (perSecond * ms) / 1000;
/** With a header of 5 bytes instead of 45, a message has 85 bytes, not 125: how full is the link, and how long is a message inside? */
export const shortHeader = (full: number) => {
  const now = (full * 85) / 125;
  return { full: now, ms: (SEND_MS * 85) / 125 / (1 - now) };
};
