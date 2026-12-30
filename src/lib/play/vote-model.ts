// Three sensors, one angle: two ways to make one number of them.

export const middle = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
export const average = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
