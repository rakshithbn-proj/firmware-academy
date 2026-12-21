## Moving data without the CPU

Copying every byte from a UART, every ADC sample or every SPI word with CPU instructions wastes
cycles and, worse, ties data movement to interrupt latency. A **DMA controller** is a second bus
master that copies data between peripherals and memory on its own. The CPU sets up a transfer,
gets on with other work, and is interrupted only when a block is done.

Three transfer directions exist:

- **Peripheral to memory**: ADC samples, UART or SPI reception.
- **Memory to peripheral**: UART or SPI transmission, DAC waveforms, LED strips.
- **Memory to memory**: large copies (on an STM32F4, only DMA2 can do this).

## Channels, streams and requests

Each DMA controller has a number of independent transfer engines, called **streams** or **channels**
depending on the vendor. Peripherals raise **DMA requests** ("I have data" or "I have room"), and each
request is wired to specific streams. On an STM32F4, the reference manual has a request mapping
table: ADC1, for example, is channel 0 on DMA2 stream 0 or stream 4, and USART2_RX is channel 4 on
DMA1 stream 5. Newer STM32 families add a DMAMUX that lets any request go to any stream.

A stream is configured with:

| Setting | Meaning |
|---|---|
| Source and destination addresses | `PAR` (peripheral) and `M0AR` (memory) on STM32F4 |
| Count | Number of *transfers* (`NDTR`), not bytes |
| Data sizes | 8, 16 or 32 bits on each side |
| Increment | Usually the memory address increments and the peripheral address stays fixed |
| Mode | Normal (stop after the count) or circular (reload and continue forever) |
| Priority | Arbitration between streams of the same controller |
| Interrupts | Half-transfer, transfer-complete, error |

## Continuous sampling with a circular buffer

The most useful DMA pattern for streaming data is a **circular buffer split into two halves**. DMA
fills the first half, raises a half-transfer interrupt and continues into the second half. While it
does, the CPU processes the first half. At transfer-complete, DMA wraps around and the roles swap.

```c
#define N_SAMPLES 256u                                  /* per half */
static volatile uint16_t adc_buf[2u * N_SAMPLES];       /* two halves, filled alternately */

void adc_dma_start(void)
{
    RCC->AHB1ENR |= RCC_AHB1ENR_DMA2EN;
    (void)RCC->AHB1ENR;

    DMA2_Stream0->CR &= ~DMA_SxCR_EN;                   /* a stream must be off to configure it */
    while (DMA2_Stream0->CR & DMA_SxCR_EN) { }
    DMA2->LIFCR = DMA_LIFCR_CTCIF0 | DMA_LIFCR_CHTIF0 | DMA_LIFCR_CTEIF0
                | DMA_LIFCR_CDMEIF0 | DMA_LIFCR_CFEIF0; /* clear stale flags */

    DMA2_Stream0->PAR  = (uint32_t)&ADC1->DR;           /* source: the ADC data register */
    DMA2_Stream0->M0AR = (uint32_t)adc_buf;             /* destination: our buffer */
    DMA2_Stream0->NDTR = 2u * N_SAMPLES;                /* number of transfers, not bytes */
    DMA2_Stream0->CR   = (0u << DMA_SxCR_CHSEL_Pos)     /* request channel 0 = ADC1 */
                       | DMA_SxCR_PSIZE_0               /* peripheral side: 16-bit */
                       | DMA_SxCR_MSIZE_0               /* memory side: 16-bit */
                       | DMA_SxCR_MINC                  /* memory address increments; ADC1->DR stays fixed */
                       | DMA_SxCR_CIRC                  /* wrap to the start forever */
                       | DMA_SxCR_HTIE | DMA_SxCR_TCIE | DMA_SxCR_TEIE;
    DMA2_Stream0->CR  |= DMA_SxCR_EN;
    NVIC_EnableIRQ(DMA2_Stream0_IRQn);

    /* Finally let the ADC issue DMA requests, continuing after the first buffer:
       ADC1->CR2 |= ADC_CR2_DMA | ADC_CR2_DDS;  then start timer-triggered conversions. */
}

void DMA2_Stream0_IRQHandler(void)
{
    uint32_t isr = DMA2->LISR;
    if (isr & DMA_LISR_HTIF0) {                         /* first half full; DMA now fills the second */
        DMA2->LIFCR = DMA_LIFCR_CHTIF0;
        process(&adc_buf[0], N_SAMPLES);
    }
    if (isr & DMA_LISR_TCIF0) {                         /* second half full; DMA wrapped to the first */
        DMA2->LIFCR = DMA_LIFCR_CTCIF0;
        process(&adc_buf[N_SAMPLES], N_SAMPLES);
    }
    if (isr & DMA_LISR_TEIF0) {                         /* bus error: bad address, stream disabled */
        DMA2->LIFCR = DMA_LIFCR_CTEIF0;
        dma_error();
    }
}
```

Things to notice:

- Configuring the DMA is only half the job. The **peripheral** must also be told to raise DMA
  requests (`ADC_CR2_DMA` here, `USART_CR3_DMAR` for UART reception). Missing that bit is the most
  common reason "the DMA never runs".
- There is a hard **deadline**. `process()` must finish with one half before DMA comes back to it:
  N / f_sample. At 10 kHz, 256 samples give 25.6 ms. If processing can take longer, hand the half to
  a task and make the buffer bigger, or detect the overrun.
- In a real design, `process()` often just posts a message to a task, so the heavy work runs outside
  the interrupt.
- STM32F4 streams also have a **double-buffer mode** with two memory pointers (`M0AR`, `M1AR`). It
  lets software swap in a fresh buffer each time instead of reusing the two halves of one.

## Variable-length reception: UART with DMA

For a UART, you rarely know how many bytes will arrive. A common pattern: run the receive DMA in
circular mode into a ring buffer, and work out how far DMA has written from the remaining count:

```c
size_t uart_rx_dma_head(void)
{
    return RX_BUF_SIZE - DMA1_Stream5->NDTR;            /* index the DMA will write next */
}
```

Software keeps its own tail index and consumes everything between tail and head. Check for new data
on the half-transfer and transfer-complete interrupts, and on the UART's **idle-line** interrupt,
which fires when the line has been quiet for one character time: the natural end of a message.

## DMA and caches on Cortex-M7

On a Cortex-M7 with the data cache enabled, the CPU and DMA can disagree about memory contents.
DMA reads and writes RAM directly, while the CPU may be working from cached copies (see the caches
and coherency lesson for the full picture):

- **Receive (DMA writes RAM).** The CPU may still have old data for that address in its cache.
  **Invalidate** the buffer's cache lines after the transfer completes, before reading it. Many
  drivers also invalidate before starting the transfer, so no dirty line is later written back over
  the new data.
- **Transmit (DMA reads RAM).** The CPU's latest writes may still be only in the cache. **Clean**
  (write back) the buffer's lines before starting the DMA.

```c
SCB_CleanDCache_by_Addr(tx_buf, sizeof tx_buf);       /* before DMA reads tx_buf */
start_tx_dma(tx_buf, sizeof tx_buf);

/* ... on receive completion ... */
SCB_InvalidateDCache_by_Addr(rx_buf, sizeof rx_buf);  /* before the CPU reads rx_buf */
```

Cache maintenance works on whole **32-byte lines**. A DMA buffer that shares a line with an unrelated
variable can be corrupted when you invalidate the line. Align DMA buffers to 32 bytes and round
their size up to a multiple of 32. Alternatives are an MPU region that makes DMA buffers
non-cacheable, or memory the cache does not cover. Check the reference manual for which bus masters
can reach which memories: on some parts the TCMs are not accessible to the general-purpose DMA.

## When things go wrong

| Symptom | Likely cause |
|---|---|
| Transfer never starts | Peripheral DMA request not enabled, wrong stream or request channel, stream not enabled, DMA clock off |
| Transfer error flag, stream disables itself | An address the DMA master cannot reach (on STM32F4, the CCM RAM at `0x1000_0000` is CPU-only) or a misaligned address |
| Data arrives but values look stale | Cache not invalidated (Cortex-M7), or the CPU reads the half DMA is currently writing |
| Every other block missing or doubled | Processing too slow for the half-buffer deadline |
| Works once, then stops | Normal mode used where circular mode was intended, or flags not cleared before re-enabling |

DMA is also a shared resource. Streams on the same controller arbitrate for its bus port, and the DMA
competes with the CPU in the bus matrix. High-rate streams belong on high DMA priority, with their
buffers in a RAM bank the CPU is not hammering.

## References

- STMicroelectronics, *AN4031: Using the STM32F2, STM32F4 and STM32F7 Series DMA controller*.
- STMicroelectronics, *AN4839: Level 1 cache on STM32F7 Series and STM32H7 Series*.
- STMicroelectronics, *RM0090: STM32F405/415, STM32F407/417, STM32F427/437 and STM32F429/439 reference manual*, chapter "DMA controller (DMA)".
