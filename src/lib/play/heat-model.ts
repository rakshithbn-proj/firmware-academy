// One control register: bit 0 heater, bit 1 lamp, bits 6 to 4 level.

export const START = 0x31; // heater on, lamp off, level 3
export const heater = (r: number) => r & 1;
export const lamp = (r: number) => (r >> 1) & 1;
export const level = (r: number) => (r >> 4) & 7;
export const hex = (r: number) => `0x${r.toString(16).padStart(2, "0")}`;
