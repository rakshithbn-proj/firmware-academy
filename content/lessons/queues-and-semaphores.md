## Two different problems

Tasks need RTOS primitives for two separate jobs, and most bugs come from using the tool for one job
to do the other:

- **Communication and signalling**: "here is data" or "something happened, wake up". Use queues,
  semaphores used as signals, task notifications and event groups.
- **Mutual exclusion**: "only one task may touch this at a time". Use a mutex.

## Queues: pass the data, not a pointer to it

A queue is a fixed-size FIFO of fixed-size items, copied in and out. Copying is what makes it safe:
the sender can reuse its buffer immediately, and no one shares memory.

```c
typedef struct { uint16_t channel; int32_t millivolts; } sample_t;
static QueueHandle_t samples;

void init(void) { samples = xQueueCreate(32, sizeof(sample_t)); }

void ADC_IRQHandler(void)                       /* producer: an ISR */
{
    BaseType_t woken = pdFALSE;
    sample_t s = { .channel = current_channel, .millivolts = adc_to_mv(ADC1->DR) };
    if (xQueueSendFromISR(samples, &s, &woken) != pdPASS) {
        overruns++;                             /* never block in an ISR: count and move on */
    }
    portYIELD_FROM_ISR(woken);                  /* switch now if a higher-priority task woke */
}

void logger_task(void *arg)                     /* consumer: blocks until data arrives */
{
    sample_t s;
    for (;;) {
        if (xQueueReceive(samples, &s, pdMS_TO_TICKS(500)) == pdPASS) {
            log_sample(&s);
        } else {
            report_sensor_timeout();            /* a timeout is information too */
        }
    }
}
```

The blocking receive is what makes the design efficient: the consumer uses no CPU until there is
work. `portYIELD_FROM_ISR` matters for latency. Without it, the woken task waits until the next tick
or context switch.

For large items (a 1 KB frame), copy a pointer or index through the queue and manage buffer ownership
explicitly, for example with a pool of buffers whose ownership passes with the message. Never send a
pointer to a stack variable.

## Semaphores: counting events

A **binary semaphore** is a flag with a wait operation. The classic use is deferring interrupt work:
the ISR gives, the task takes.

```c
void EXTI0_IRQHandler(void) {
    BaseType_t woken = pdFALSE;
    EXTI->PR = 1;                               /* acknowledge first */
    xSemaphoreGiveFromISR(button_sem, &woken);
    portYIELD_FROM_ISR(woken);
}
void button_task(void *arg) {
    for (;;) { xSemaphoreTake(button_sem, portMAX_DELAY); handle_press(); }
}
```

A binary semaphore remembers at most one event. If the ISR gives three times before the task runs,
the task wakes once. A **counting semaphore** keeps a count, so it fits events that must not be lost,
or a pool of N identical resources (take before using one, give back after).

## Mutexes: protecting shared state

A mutex looks like a binary semaphore but has two properties that matter:

- **Ownership.** Only the task that took it can give it back.
- **Priority inheritance.** If a high-priority task blocks on a mutex held by a low-priority task, the
  holder temporarily runs at the high priority so it can finish and release. This bounds priority
  inversion (see the next lesson). Semaphores do not do this, which is why a binary semaphore used as
  a lock is a latent bug.

```c
static SemaphoreHandle_t i2c_lock;              /* xSemaphoreCreateMutex() */

bool sensor_read(uint8_t reg, uint8_t *out)
{
    if (xSemaphoreTake(i2c_lock, pdMS_TO_TICKS(20)) != pdPASS) {
        return false;                           /* never wait forever on a lock */
    }
    bool ok = i2c_read(SENSOR_ADDR, reg, out, 1);
    xSemaphoreGive(i2c_lock);                   /* every path releases */
    return ok;
}
```

Rules for mutexes:

- Hold them briefly. Never block on something else (a queue, a delay) while holding one.
- **Never take a mutex in an ISR.** An ISR cannot block and has no task priority to inherit.
- Protect a short critical section touched by an ISR with an interrupt mask instead:
  `taskENTER_CRITICAL_FROM_ISR()` in the ISR, `taskENTER_CRITICAL()` in the task.
- Use a *recursive* mutex only when a function that holds the lock must call another that takes it.
  Often that indicates a design that needs splitting.

## Task notifications: the lightweight option

Every FreeRTOS task has a built-in notification value. When there is exactly one receiver, a
notification replaces a binary or counting semaphore, an event group, or a one-word mailbox. It is
faster and uses no extra RAM.

```c
/* ISR */  vTaskNotifyGiveFromISR(rx_task_handle, &woken);
/* task */ uint32_t events = ulTaskNotifyTake(pdTRUE, portMAX_DELAY);   /* count since last take */
```

The limits are what make it cheap: only one task can wait on it, and the sender needs that task's
handle.

## Choosing

| Need | Use |
|---|---|
| Move data from ISR or task to one consumer | Queue (or stream/message buffer for byte streams) |
| Wake exactly one task from an ISR | Task notification |
| Count events, or guard N identical resources | Counting semaphore |
| Wait for any or all of several flags | Event group |
| Protect shared state between tasks | Mutex, with a timeout |
| Protect state shared with an ISR | Short critical section (interrupt mask) |

When in doubt, prefer giving each resource a single owning task and sending it requests through a
queue. No lock means no inversion and no deadlock.

## References

- R. Barry, *Mastering the FreeRTOS Real Time Kernel* (queues, semaphores, mutexes and task notifications).
- Zephyr Project documentation, "Kernel Services" (message queues, semaphores, mutexes).
- E. W. Dijkstra, *Cooperating Sequential Processes* (EWD 123, 1965).
