// The first profile of the report: 112.6 ms, from the written lesson's measurements.

export const TOTAL = 112.6;
export const GOAL = 30;
export const PROFILE = [
  { name: "strlen", share: 44.2 },
  { name: "checksum", share: 37.3 },
  { name: "clean", share: 8.2 },
] as const;

/** What's left, in whole ms, if this function took no time at all. */
export const without = (share: number) => Math.round(TOTAL * (1 - share / 100));
