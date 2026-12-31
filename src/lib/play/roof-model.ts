// The roofline model with NVIDIA's published A100 40GB figures, for y[i] = a * x[i] + y[i] over 0x4000000 numbers.

const FLOPS = 19.5e12; // per second
const BYTES = 1.555e12; // per second
const N = 0x4000000;

export const LOOP = { calculate: ((2 * N) / FLOPS) * 1000, move: ((12 * N) / BYTES) * 1000 }; // ms
/** Copying x and y to the GPU at 25 GB/s, in ms. */
export const COPY_IN = ((8 * N) / 25e9) * 1000;
/** FLOPs per byte at which both are busy. */
export const BALANCE = FLOPS / BYTES;

/** How busy the calculating part and the memory are, in percent, for a kernel with this many FLOPs per byte. */
export const busy = (flopsPerByte: number) => ({
  calculate: Math.min(1, flopsPerByte / BALANCE) * 100,
  memory: Math.min(1, BALANCE / flopsPerByte) * 100,
});
