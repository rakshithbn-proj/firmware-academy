## Firmware is mostly reacting

A battery charger, a door lock, a Bluetooth link: each spends its life waiting for something (a
button, a timeout, a voltage threshold, a packet) and reacting depending on what it is doing at the
moment. Written as nested `if`s and boolean flags (`is_charging`, `was_fault`, `retry_pending`),
that logic grows impossible combinations, such as charging and faulted at the same time, and bugs
hide in them.

A **finite state machine** makes the "what am I doing now" explicit:

- **States**: the mutually exclusive modes, such as `IDLE`, `PRECHARGE`, `CC`, `CV`, `DONE`, `FAULT`.
- **Events**: the inputs, such as `BATTERY_INSERTED`, `V_ABOVE_3V`, `I_BELOW_TAPER`, `TIMEOUT`,
  `OVER_TEMP`.
- **Transitions**: in state S, on event E, perform action A and move to state S'.

Draw it before you code it. If you cannot draw it, you do not understand the behaviour yet, and
neither will a reviewer.

```text
          BATTERY_INSERTED            V_ABOVE_3V              V_AT_4V2
   IDLE ─────────────────► PRECHARGE ──────────► CC ──────────────────► CV
    ▲                          │                  │                      │ I_BELOW_TAPER
    │ BATTERY_REMOVED          │ TIMEOUT          │ OVER_TEMP            ▼
    └──────────────────────── FAULT ◄─────────────┴──────────────────── DONE
```

## Style 1: switch on state

The simplest implementation, and often the right one for small machines:

```c
typedef enum { ST_IDLE, ST_PRECHARGE, ST_CC, ST_CV, ST_DONE, ST_FAULT } state_t;
typedef enum { EV_INSERTED, EV_REMOVED, EV_V_ABOVE_3V, EV_V_AT_4V2,
               EV_I_BELOW_TAPER, EV_TIMEOUT, EV_OVER_TEMP } event_t;

static state_t state = ST_IDLE;

void charger_dispatch(event_t ev)
{
    if (ev == EV_OVER_TEMP && state != ST_IDLE) {        /* applies in every active state */
        charger_off();
        state = ST_FAULT;
        return;
    }
    switch (state) {
    case ST_IDLE:
        if (ev == EV_INSERTED) { start_precharge(); timer_start(30 * 60); state = ST_PRECHARGE; }
        break;
    case ST_PRECHARGE:
        if (ev == EV_V_ABOVE_3V)   { set_current(CC_LIMIT); state = ST_CC; }
        else if (ev == EV_TIMEOUT) { charger_off(); state = ST_FAULT; }   /* dead cell */
        break;
    case ST_CC:
        if (ev == EV_V_AT_4V2)     { hold_voltage(4200); state = ST_CV; }
        break;
    case ST_CV:
        if (ev == EV_I_BELOW_TAPER) { charger_off(); state = ST_DONE; }
        break;
    case ST_DONE:
    case ST_FAULT:
        if (ev == EV_REMOVED)      { state = ST_IDLE; }
        break;
    }
}
```

Good habits, whatever the style:

- **One dispatch function, one state variable.** No other code writes `state`.
- **Ignore events that do not apply**, but decide that deliberately. An unexpected event in a
  safety state may deserve a log entry.
- **Actions happen on transitions** (or on entry to a state), not continuously in a polling loop.
- **Events come from one place**: a queue fed by ISRs and timers. The machine itself never polls
  hardware, so you can test it by feeding it events on a PC.

## Style 2: table-driven

When the machine is larger, put transitions in data:

```c
typedef struct {
    state_t from;
    event_t on;
    bool  (*guard)(void);        /* optional extra condition, NULL = always */
    void  (*action)(void);       /* optional, NULL = none */
    state_t to;
} transition_t;

static const transition_t table[] = {
    { ST_IDLE,      EV_INSERTED,      NULL,           start_precharge, ST_PRECHARGE },
    { ST_PRECHARGE, EV_V_ABOVE_3V,    NULL,           enter_cc,        ST_CC },
    { ST_PRECHARGE, EV_TIMEOUT,       NULL,           charger_off,     ST_FAULT },
    { ST_CC,        EV_V_AT_4V2,      NULL,           enter_cv,        ST_CV },
    { ST_CV,        EV_I_BELOW_TAPER, NULL,           charger_off,     ST_DONE },
    { ST_DONE,      EV_REMOVED,       NULL,           NULL,            ST_IDLE },
    { ST_FAULT,     EV_REMOVED,       temp_is_normal, NULL,            ST_IDLE },
};

void fsm_dispatch(event_t ev)
{
    for (size_t i = 0; i < sizeof table / sizeof table[0]; i++) {
        const transition_t *t = &table[i];
        if (t->from == state && t->on == ev && (!t->guard || t->guard())) {
            if (t->action) t->action();
            state = t->to;
            return;
        }
    }
    /* no matching row: event ignored in this state */
}
```

The table *is* the diagram. It reviews line by line against the drawing, lives in flash as `const`
data, and can be generated from a model or checked by a script (are there unreachable states, or
events never handled?). Guards add conditions without adding states. Use them sparingly: a guard that
reads many globals brings back the flag soup you were avoiding.

## Style 3: hierarchical state machines

Flat machines repeat themselves. In the charger, `OVER_TEMP` must be handled in PRECHARGE, CC and CV
alike. The switch version needed a special case above the switch; the table needs one row per state.
A **hierarchical state machine** (UML statecharts, also called HSMs) groups those states under a
parent state `CHARGING`. The parent handles `OVER_TEMP` once; substates handle only what differs.

HSMs also give **entry and exit actions**. Entering `CHARGING` enables the charger hardware and
starts a safety timer; leaving it, by any transition, disables both. You cannot forget to turn the
charger off on one exit path, because there is only one place that does it.

Use an HSM when several states share behaviour or the flat machine exceeds about a dozen states.
Frameworks such as QP/C implement the semantics (event propagation to parents, entry/exit order)
correctly. Writing your own is a project of its own.

## Testing

Because the machine only reacts to events, it is the easiest firmware to unit-test on a PC. For each
row of the table, set the state, inject the event and check both the new state and the action called
(recorded by a stub). Then test the events that must be ignored in each state. Those tests find the
"what if the battery is removed during precharge?" bugs long before a customer does.

## References

- D. Harel, "Statecharts: A Visual Formalism for Complex Systems", *Science of Computer Programming* 8(3), 1987.
- M. Samek, *Practical UML Statecharts in C/C++*, 2nd edition (Newnes, 2008).
