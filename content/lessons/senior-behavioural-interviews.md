## Why behavioural rounds decide senior offers

At senior and staff level, most candidates who reach the final rounds are technically strong. What separates
them is evidence of **scope** (how big the problems they owned were), **influence** (how they changed what
others did), **judgement** (how they made decisions with incomplete information) and **ownership** (what
they did when things went wrong). Behavioural questions ask for that evidence in the form of stories from
your past. "Tell me about a time…" means exactly that: a specific time, not what you would generally do.

## The STAR structure

Structure every story so the interviewer can follow it and pull out the evidence:

- **Situation**: the context in two or three sentences. Product, team, stakes.
- **Task**: what you were responsible for, and what made it hard.
- **Action**: what **you** did, step by step. This should be most of the answer.
- **Result**: the outcome, with numbers where possible, and what you learned.

Add a short **reflection** at the end for senior roles: what you'd do differently, or how the experience
changed how you work. It shows judgement and self-awareness.

Keep stories to about two to three minutes. Interviewers will ask follow-up questions; leave room for them.

## A weak and a strong answer

*"Tell me about a time you dealt with a difficult technical problem."*

**Weak**: "We had a problem with devices resetting in the field. We looked at it for a while, found it was a
stack overflow and fixed it. It was a good learning experience."

There is no scope, no personal action and no result. "We looked at it" hides who did what.

**Strong** (an example of the shape a good answer takes; use your own real stories):

> **Situation**: About 2 % of our deployed sensor gateways were rebooting several times a week, and a large
> customer was threatening to stop a rollout of 5000 units.
> **Task**: I was the firmware lead and owned the investigation. The resets didn't happen on any bench unit.
> **Action**: I first added reset-cause logging and a crash record in no-init RAM to the next maintenance
> release, so the field units would tell us what happened. Within a week the data showed hard faults, all
> with the stacked PC in the TLS library, and all on units with long certificate chains. I reproduced it
> with that chain on the bench, measured the stack high-water mark, and found the TLS task's stack was
> 600 bytes too small for that path. I fixed the stack size, but also added stack watermark reporting to
> our health telemetry and a CI test that runs the largest certificate chain we support.
> **Result**: Resets dropped to zero on the updated units, the customer continued the rollout, and the
> watermark telemetry has since caught two other tasks running close to their limit before they failed.
> **Reflection**: The real gap was observability. I now push for crash records and reset causes in the
> first release of any product, not after the first field problem.

It shows evidence before theory, ownership of the outcome, and prevention beyond the immediate fix.

## Build a story bank

Prepare eight to ten real stories before the interview, and map each to the themes companies ask about.
One good story can serve several questions.

| Theme | Typical questions |
|---|---|
| Ownership and delivery | A project you led end to end; a time you went beyond your role |
| Technical judgement | A hard trade-off; a decision you made with incomplete data; a design you changed your mind about |
| Failure | A mistake you made; a project that failed; a bug you shipped |
| Conflict | A disagreement with a colleague, manager or another team |
| Influence | Convincing others without authority; changing a team practice |
| Ambiguity | A problem with unclear requirements; a new domain you had to learn fast |
| Mentoring and growth | Helping someone grow; raising a team's skills |
| Pressure | A deadline you couldn't meet; a production incident |

Firmware engineering gives rich material: hardware bring-up when the board was late, a field failure, a
certification audit, a supplier's silicon erratum that forced a redesign, a cross-team interface dispute
between hardware and firmware.

## Calibrate to the level

The same question has different strong answers at different levels:

- **Senior engineer**: you owned a significant component or project end to end, made sound technical
  decisions, unblocked yourself and others, and improved how your team works.
- **Staff engineer**: your scope crossed teams. You set technical direction, found problems nobody had
  assigned, aligned groups with different goals, and made other engineers more effective (standards,
  tools, mentoring, design reviews).

If your story is senior-level and you're interviewing for staff, add the wider picture: who else was
affected, how you aligned them, and what changed beyond your team.

## Conflict and failure questions

These are where candidates most often go wrong.

**Conflict**: pick a real disagreement about something that mattered, and show how you resolved it on its
merits.

- Describe the other person's position fairly. Interviewers listen for whether you understood it.
- Show how you moved from opinion to evidence: a prototype, a measurement, a written comparison of
  options, an agreed decision-maker.
- End with the working relationship intact, and with what you learned.

Avoid stories where you were simply right and the other person was foolish, or where the conflict was
trivial.

**Failure**: choose a real failure with real consequences, owned by you.

- Say plainly what went wrong and what your part was. Don't blame others or pick a disguised strength
  ("I work too hard").
- Spend most of the answer on what you did about it and what you changed afterwards, in yourself and in
  the process.

## Common mistakes

- **"We" all the way through.** Credit the team, but say what *you* did. If asked, you must be able to
  explain your own decisions in detail.
- **No result, or no numbers.** "It went well" is weaker than "boot time fell from 4 s to 900 ms".
- **Hypothetical answers.** "I would…" instead of "I did…".
- **Rambling situations.** Two minutes of context leave no time for the actions that show your level.
- **The same story for everything.** Prepare enough variety to show breadth.
- **Being negative** about past employers or colleagues.

## Your questions for them

Finish with questions that show you think like a senior engineer and help you decide: how technical
decisions are made and recorded; how firmware and hardware teams work together; what the release and
field-update process looks like; how on-call or field issues are handled; what a successful first six
months in the role would look like.
