## Why an RTOS

A super-loop (`while (1) { poll_a(); poll_b(); }`) is simple, but every job waits for every other
job. If `poll_b()` takes 40 ms to update a display, a motor control step due every 1 ms is late. An
RTOS lets you write each job as an independent **task** with its own stack and a **priority**, and a
**scheduler** that always runs the highest-priority task that is ready. The urgent work preempts the
slow work instead of waiting for it.

Examples here use FreeRTOS names. Zephyr, ThreadX and others work the same way with different APIs.

## Task states

```text
              create
                │
                ▼
   ┌────────► READY ◄────────────┐
   │            │ scheduler picks │ event / timeout
   │ preempted  ▼                 │
   └──────── RUNNING ──────────► BLOCKED
                │  waits on queue, semaphore, delay
                ▼
            SUSPENDED (explicitly, rarely used)
```

- **Running**: on the CPU. On a single core, exactly one task is running.
- **Ready**: able to run, waiting for the CPU.
- **Blocked**: waiting for something: a delay to expire, data in a queue, a semaphore. A blocked task
  uses no CPU time, which is the point.
- **Suspended**: removed from scheduling until resumed. Most designs never need it.

The **idle task** runs when nothing else is ready. It is the natural place to enter a low-power
sleep (`__WFI()`), which FreeRTOS's tickless idle mode builds on.

## Priorities and time slicing

FreeRTOS uses **fixed-priority preemptive** scheduling. When a higher-priority task becomes ready (an
ISR gives its semaphore, its delay expires), it preempts the running task immediately, not at the
next tick. Tasks of equal priority share the CPU by **time slicing**: at each tick, the scheduler
rotates between the ready tasks at that level.

Assign priorities by deadline, not by importance. The task with the shortest deadline gets the
highest priority. This is *rate-monotonic* assignment, and under its assumptions it is the best
fixed-priority choice. A safety-critical but slow logging task should not outrank a 1 kHz control
loop.

```c
void control_task(void *arg)
{
    TickType_t next = xTaskGetTickCount();
    for (;;) {
        run_control_step();
        vTaskDelayUntil(&next, pdMS_TO_TICKS(1));   /* fixed period, no drift */
    }
}

xTaskCreate(control_task, "ctrl", 256, NULL, 5, NULL);   /* stack in words, priority 5 */
xTaskCreate(ui_task,      "ui",   512, NULL, 1, NULL);
vTaskStartScheduler();                                    /* does not return */
```

`vTaskDelayUntil` wakes at a fixed period measured from the previous wake time. `vTaskDelay` waits
a fixed time from *now*, so the period drifts by however long the work took.

Rate-monotonic priorities tell you the order, not whether every deadline is met. That needs the
task set's worst-case execution times and a response-time calculation, which is in
[Schedulability Analysis: RMS, Response-Time Analysis and EDF](/lessons/rt-schedulability-analysis#exact-response-time-analysis).

### The tick sets your resolution

Every delay and timeout is counted in ticks, and the conversion truncates. FreeRTOS defines
`pdMS_TO_TICKS(ms)` as `ms × configTICK_RATE_HZ / 1000` in integer arithmetic:

| Call | Tick rate | Ticks | What actually happens |
|---|---|---|---|
| `vTaskDelay(pdMS_TO_TICKS(1))` | 1000 Hz | 1 | sleeps until the next tick: anywhere from almost 0 to 1 ms |
| `vTaskDelay(pdMS_TO_TICKS(5))` | 100 Hz | 0 | **no delay at all**: a zero delay just yields |
| `vTaskDelay(pdMS_TO_TICKS(15))` | 100 Hz | 1 | 0–10 ms, not 15 |
| `xQueueReceive(q, &m, pdMS_TO_TICKS(2))` | 1000 Hz | 2 | times out after 1–2 ms |

A relative delay of *n* ticks always lasts between *n − 1* and *n* tick periods, because the call
can happen just before a tick. For a guaranteed minimum, add one tick. Use `vTaskDelayUntil` for
periodic work, and a hardware timer, not the tick, for anything that needs better than tick resolution.
Raising the tick rate to get finer delays costs an interrupt per tick, all the time.

## How a context switch works on Cortex-M

Two exceptions do the work:

- **SysTick** fires every tick (often 1 ms). Its handler advances the tick count, moves tasks whose
  delays expired to Ready, and requests a switch if a higher-priority task became ready.
- **PendSV** performs the switch. It is configured at the **lowest** interrupt priority, so it runs
  only after every other interrupt has finished. A switch requested from an ISR therefore never
  interrupts another ISR, and several requests collapse into one switch.

When PendSV runs, the hardware has already pushed R0–R3, R12, LR, PC and xPSR onto the current
task's stack (the *exception frame*). The handler:

1. pushes the remaining registers R4–R11 (and S16–S31 if the task used the FPU) onto the task's stack,
2. saves the stack pointer (PSP) into the current task's control block,
3. asks the scheduler which task runs next,
4. loads that task's saved PSP, pops its R4–R11,
5. returns from the exception. The hardware pops the rest of the frame and the new task resumes
   exactly where it was interrupted.

Tasks run on the **process stack pointer (PSP)**; interrupts and the kernel use the **main stack
(MSP)**. ISR stack usage therefore does not have to be added to every task's stack.

## Sizing stacks

Each task's stack must hold its deepest call chain, its local variables, a saved context (about 64
bytes, or about 200 with FPU state) and anything a library call needs. `printf` with floating point
can need 1 KB or more on its own.

Measure rather than guess:

- `uxTaskGetStackHighWaterMark(handle)` reports the minimum free stack the task has ever had.
  FreeRTOS fills new stacks with a known pattern and scans for the first overwritten word. Run the
  worst case (all features on, error paths taken), then keep a margin of 25 % or more.
- `configCHECK_FOR_STACK_OVERFLOW 2` checks the pattern at the end of the stack on every context
  switch and calls `vApplicationStackOverflowHook`. It catches most overflows, but only after the fact
  and not all of them.
- On cores with an MPU, a guard region at the bottom of each stack turns an overflow into an
  immediate MemManage fault at the offending instruction. That is the strongest option.

A stack overflow does not crash where it happens. It silently overwrites the next object in memory:
another task's control block, a queue, a global. Then something unrelated fails later. When a
system shows "impossible" corruption, check stack high-water marks first.

## Rules that keep schedules predictable

- Never busy-wait in a task. Block on a queue, semaphore, notification or delay so lower-priority
  tasks can run.
- Keep ISRs short: acknowledge the hardware, capture data, wake a task, return. Do the processing in
  the task.
- From an ISR, call only the `...FromISR` API variants, and only from interrupts whose priority is
  numerically at or above `configMAX_SYSCALL_INTERRUPT_PRIORITY`. Higher-urgency interrupts must not
  call the RTOS at all.
- Budget CPU time per task. If the highest-priority task can consume 100 % of the CPU, everything
  below it starves.

## Seeing what the scheduler actually did

Assumptions about task timing are usually wrong somewhere. Two cheap ways to measure:

- **Run-time statistics.** FreeRTOS can charge CPU time to each task from a fast counter. On a
  Cortex-M3/M4/M7 the DWT cycle counter works:

  ```c
  /* FreeRTOSConfig.h */
  #define configGENERATE_RUN_TIME_STATS            1
  #define configUSE_TRACE_FACILITY                 1
  #define configUSE_STATS_FORMATTING_FUNCTIONS     1
  #define portCONFIGURE_TIMER_FOR_RUN_TIME_STATS() dwt_cyccnt_enable()
  #define portGET_RUN_TIME_COUNTER_VALUE()         (DWT->CYCCNT)
  ```

  `vTaskGetRunTimeStats(buf)` then prints each task's share of the CPU. A 32-bit cycle counter at
  168 MHz wraps every 25.6 s, so sample and reset the statistics more often than that, or use a
  slower timer.
- **A GPIO per task.** Set a pin in the trace hook `traceTASK_SWITCHED_IN()` and clear it in
  `traceTASK_SWITCHED_OUT()` (macros you define in `FreeRTOSConfig.h`), then watch the pins on a logic
  analyser. Preemptions, late wake-ups and long critical sections become visible to the microsecond.
  Tools such as Percepio Tracealyzer and SEGGER SystemView record the same events with less effort.

## Debug this

> A 1 kHz motor-control task at priority 5 normally runs every 1.000 ms. When the display refreshes,
> some periods stretch to 3–4 ms and the motor audibly jerks. The display task has priority 1.

1. **A lower-priority task cannot delay a higher one by preemption, so look for what blocks
   preemption.** The candidates: a long critical section (`taskENTER_CRITICAL`, `__disable_irq`), a
   suspended scheduler (`vTaskSuspendAll`), an ISR that runs too long, or a mutex the control task
   shares with the display (priority inversion; see
   [Priority Inversion and Deadlock](/lessons/priority-inversion#priority-inheritance)).
2. **Measure.** GPIO trace pins show the control task's pin staying low for 3 ms while the display
   task's pin is high, with no context switch in between. Nothing could preempt the display task, so
   the scheduler or interrupts were off.
3. **Find it.** The display driver wraps its whole 3 ms SPI transfer in `taskENTER_CRITICAL()` "to
   keep the transfer atomic". That masks the SysTick and every interrupt below
   `configMAX_SYSCALL_INTERRUPT_PRIORITY`, including the timer that wakes the control task.
4. **Fix.** Protect the SPI bus with a mutex, start the transfer with DMA, and block the display task
   on a task notification from the DMA-complete interrupt. The control task can then preempt the
   display task at any point.
5. **Prevent.** Keep a rule (and a review check) that critical sections last microseconds, and measure
   the longest one with a GPIO around each.

## Interview answer

> **"How does an RTOS decide what runs, and how do you keep it predictable?"**
>
> FreeRTOS-style kernels run the highest-priority ready task, preempting immediately when a
> higher-priority task becomes ready, and time-slice tasks of equal priority on the tick. On a
> Cortex-M the switch happens in PendSV at the lowest priority: hardware stacks half the context, the
> handler saves R4–R11 and the PSP, picks the next task and restores its context. To keep it
> predictable I assign priorities by deadline, block instead of polling, keep ISRs and critical
> sections short, size stacks from measured high-water marks, and remember that delays are counted in
> ticks and truncate. Then I check the result: response-time analysis on paper and a GPIO or trace
> recording on the real system.

## References

- C. L. Liu and J. W. Layland, "Scheduling Algorithms for Multiprogramming in a Hard-Real-Time Environment", *Journal of the ACM* 20(1), 1973.
- R. Barry, *Mastering the FreeRTOS Real Time Kernel* (FreeRTOS.org).
- Arm, *ARMv7-M Architecture Reference Manual* (DDI 0403), exception model (PendSV, SysTick, exception entry and return).
