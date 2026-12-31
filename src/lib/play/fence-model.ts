/** Wrap-safe: has the GPU finished this job? Both are 32-bit job numbers. The same idea as the kernel's __dma_fence_is_later(). */
export const finished = (done: number, job: number) => ((done - job) | 0) >= 0;
