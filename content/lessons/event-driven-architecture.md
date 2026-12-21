## Three ways to structure firmware

Most firmware fits one of three shapes. Choosing deliberately matters more than which one you pick.

### Super-loop

```c
int main(void) {
    init();
    for (;;) {
        if (uart_rx_ready) handle_uart();
        if (tick_10ms)     { tick_10ms = false; update_leds(); }
        read_buttons();
    }
}
```

ISRs set flags; the loop polls them. It has no RTOS, no stacks to size and no races between tasks,
and it is easy to follow. It is also the right choice for small devices. The weakness is latency:
every job waits for the slowest job in the loop, so one 50 ms display update delays everything else.
Adding features makes the timing of all the others worse.

### Shared-state RTOS tasks

Each job becomes a task with a priority, and urgent work preempts slow work. Latency is solved, but
tasks now share globals and peripherals. That means mutexes, which can cause priority inversion,
deadlock and race conditions. In many RTOS projects, most of the bugs live in the locking.

### Active objects (event-driven)

Each component is an **active object**: private state, a private event queue, and its own thread of
execution (an RTOS task or a cooperative scheduler slot). Components never call each other or share
data. They post **events** to each other's queues, and each one handles one event at a time,
**run-to-completion**.

```c
typedef struct { uint16_t sig; uint16_t len; uint8_t data[24]; } event_t;

void sensor_ao_task(void *arg)
{
    event_t ev;
    for (;;) {
        xQueueReceive(sensor_q, &ev, portMAX_DELAY);    /* the only place it blocks */
        sensor_dispatch(&ev);                           /* runs to completion, never blocks */
    }
}

/* the sensor publishes a reading; it neither knows nor cares who consumes it */
event_t out = { .sig = SIG_TEMP_READING, .len = 2 };
memcpy(out.data, &temp_centi, 2);
xQueueSend(logger_q, &out, 0);
xQueueSend(display_q, &out, 0);
```

Because an object handles one event at a time and owns its data, it needs no mutexes inside. The
dispatch function is usually a state machine (previous lesson), and the two ideas fit together:
events drive state machines, state machines emit events.

## Decoupling with events

Direct calls create a web of dependencies: the sensor module calls `display_show()`, which calls
`log_write()`, which calls back into the sensor. Changing one module ripples through the others.
Events break the web:

- **Point-to-point**: the producer posts to a known consumer queue. Simple, but the producer still
  knows who listens.
- **Publish-subscribe**: consumers subscribe to signals; a small framework delivers each published
  event to every subscriber's queue. The producer knows nothing about consumers, so adding a
  telemetry module that also wants temperature readings needs no change to the sensor code.

Practical rules:

- **Keep events small** and copy them by value. For large payloads (audio frames, radio packets),
  send a handle to a buffer from a fixed pool and pass ownership with the event.
- **Size queues for bursts** and decide what happens when one is full: drop the newest, drop the
  oldest, or count and report. Never block an ISR on a full queue.
- **Use time events.** Timeouts become events too (`SIG_TIMEOUT` posted by a software timer), so
  waiting for something never means blocking inside a handler.
- **Do not block inside a handler.** A handler that waits 100 ms for a bus transaction stalls every
  event behind it. Start the transaction, return, and handle the completion event.

## The hardware abstraction layer

Whatever the architecture, keep hardware access behind a **HAL**: a thin interface that the rest
of the firmware uses instead of touching registers.

```c
/* hal_temp.h: what the application sees */
typedef void (*temp_cb_t)(int16_t centi_celsius, void *ctx);
bool hal_temp_start_read(temp_cb_t done, void *ctx);   /* non-blocking, calls back on completion */

/* hal_temp_stm32.c: one implementation per board, the only file that knows the registers */
/* hal_temp_fake.c:  a PC implementation for unit tests and simulation */
```

A good HAL:

- **Expresses intent, not registers.** `hal_temp_start_read()`, not `i2c_write_reg(0x48, 0x01, ...)`.
- **Is asynchronous where hardware is slow**, and reports completion with a callback that posts an
  event. That fits event-driven designs without blocking.
- **Has a fake implementation**, so most of the firmware can be built and tested on a PC. That is
  usually the biggest practical payoff.
- **Stays thin.** A HAL that wraps the vendor's HAL that wraps the registers costs flash, cycles and
  debugging time without adding anything.

## Choosing

| Situation | Good fit |
|---|---|
| Small device, few jobs, relaxed timing | Super-loop with interrupt flags |
| Hard deadlines, few shared resources | RTOS tasks with queues |
| Many interacting features, long-lived product | Active objects with state machines |

They can be mixed. A common product shape is an RTOS hosting a high-priority control task that
never shares data, plus a handful of active objects for everything else, all talking through queues.
The constant is the rule from the HAL section: every module talks to hardware and to other modules
through narrow, explicit interfaces.

## References

- M. Samek, *Practical UML Statecharts in C/C++*, 2nd edition (Newnes, 2008): active objects and event-driven frameworks.
- R. G. Lavender and D. C. Schmidt, "Active Object: An Object Behavioral Pattern for Concurrent Programming" (1996).
