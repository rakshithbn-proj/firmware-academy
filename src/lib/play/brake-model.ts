// The brake's fault tree and failure rates, from the written lesson. Rates in FIT: failures in a billion hours.

export type Broken = { driver?: boolean; computer?: boolean; watchdog?: boolean };
/** The car brakes by itself if the driver chip is stuck, or the computer is wrong and the watchdog doesn't stop it. */
export const brakes = (b: Broken) => Boolean(b.driver || (b.computer && b.watchdog));

/** Per part: all failures, the harmless share, and the share of the dangerous ones that is caught. */
export const PARTS = [
  { name: "Memory", fit: 150, harmless: 0.5, caught: 0.99 },
  { name: "Computer", fit: 200, harmless: 0.4, caught: 0.99 },
  { name: "Sensor", fit: 30, harmless: 0.2, caught: 0.9 },
  { name: "Driver chip", fit: 60, harmless: 0.3, caught: 0.6 },
];
const WATCHDOG_FIT = 10; // can't make the car brake alone, but counts in the total
export const dangerous = (p: (typeof PARTS)[number]) => p.fit * (1 - p.harmless);
export const missed = (p: (typeof PARTS)[number]) => dangerous(p) * (1 - p.caught);
/** The share of all failures that doesn't slip through (ISO 26262 calls it SPFM). */
export const share = (parts: typeof PARTS) => 1 - parts.reduce((s, p) => s + missed(p), 0) / parts.reduce((s, p) => s + p.fit, WATCHDOG_FIT);
