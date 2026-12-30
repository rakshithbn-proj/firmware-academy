// How often the computers that land the plane are gone, per hour of flight. From the written lesson.

const P = 1e-5; // one computer fails once in 100,000 hours
export const LIMIT = 1e-9;
/** A pair switches itself off as soon as either of its two computers fails. */
const pair = 1 - (1 - P) ** 2;
export const GONE = { one: P, pair, twoPairs: pair ** 2 };
/** With a share of failures that hit all computers at once. */
export const withShared = (share: number) => 1 - (1 - GONE.twoPairs * (1 - share) ** 2) * (1 - P * share);
