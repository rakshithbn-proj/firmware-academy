// A clock that adds 0.1 to a float ten times a second.

/** What the clock shows after so many ticks. Only for the unit test: 100 hours are 3.6 million rounds. */
export function floatClock(ticks: number): number {
  let clock = Math.fround(0);
  const tick = Math.fround(0.1);
  for (let i = 0; i < ticks; i++) clock = Math.fround(clock + tick);
  return clock;
}
/** 0.1 cut off after 23 bits, as in the 1991 system: how many seconds are missing after `ticks`? */
export const cutError = (ticks: number) => ticks * (0.1 - Math.floor(0.1 * 2 ** 23) / 2 ** 23);
