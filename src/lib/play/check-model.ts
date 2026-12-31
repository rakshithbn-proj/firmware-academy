// How often a wrong elevator command gets through, if the comparator is checked every so many hours. From the written lesson.

const RATE = 1e-5; // failures per hour, for the computer and for the comparator
export const TARGET = 1e-9;
/** Average per flight hour: the computer fails while the comparator has been broken for half a check interval on average. */
export const perHour = (hours: number) => (RATE * RATE * hours) / 2;
