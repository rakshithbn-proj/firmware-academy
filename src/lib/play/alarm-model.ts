// When the alarm's handler starts, in hundredths of a microsecond so the sums stay exact.

export const OFF_FROM = 500;
export const OFF_TO = 2500;
export const ENTRY = 7;
export const LIMIT = 1000;

/** How long an alarm that rings at `at` waits: until interrupts are on again, plus the time the processor always needs. */
export const wait = (at: number) => (at >= OFF_FROM && at < OFF_TO ? OFF_TO - at : 0) + ENTRY;

export const us = (hundredths: number) => (hundredths / 100).toFixed(2).replace(/\.00$/, "");
