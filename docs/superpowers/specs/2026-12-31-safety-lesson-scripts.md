# Lesson scripts: Safety

Status: **not reviewed by the owner before building** (one PR per plan block, as they asked on 2026-12-30). Player and screen kinds:
`2026-12-29-lesson-player-design.md`. The rules at the top of `2026-12-29-week-1-lesson-scripts.md` and "Write it so it passes" in
`.claude/skills/cold-read/SKILL.md` apply to every lesson.

These are outlines. The scripts in `src/lib/play/` are the current wording. The incidents are invented for teaching, except the 2008 flight in lesson 5.

| # | Lesson | Story | The one example | Second trap, same example |
|---|---|---|---|---|
| 1 | Safety analysis | The brake that braked by itself | One brake that must not brake alone | The same calculation twice on one core |
| 2 | ISO 26262 | The wheel that turned by itself | One wrong steering command | A harmless function in the same chip |
| 3 | DO-178C | The warning that passed every test | One warning with three conditions | A line that no test has run |
| 4 | ARP4754B and ARP4761A | The check that came too rarely | One comparator | The sentence that never reached the software |
| 5 | Redundancy and voting | The sensor that shouted | One angle, three sensors | Two spikes, 1.2 seconds apart |

## 1. The brake that braked by itself (`safety-analysis`)

1. Context. Words: hazard, driver chip, watchdog.
2. Film, "From two sides": part by part (FMEA), then from the hazard down (fault tree).
3. Activity, "What is enough?": four failures, and whether the car brakes.
4. Steps, "What slips through?": the table of missed failures, worst row last.
5. Question: what do you improve first? Needs: the driver chip is enough alone (3) and has the most missed failures (4).
6. Film, "Same brake, one more trap": calculated twice, on the same core.
7. Question: what does a real second opinion need? Needs: what both copies shared (6).
8. Say it aloud: "How do FMEA and a fault tree fit together, and why don't two copies always help?"

## 2. The wheel that turned by itself (`iso-26262-fundamentals`)

1. Context. Words: ASIL, safe state, fault.
2. Film, "Three questions": how bad, how often, can the driver save it. The sum gives the letter.
3. Activity, "Which letter?": three events in the same car.
4. Film, "50 milliseconds": from the fault to the motor being off.
5. Activity, "How many bad checks?": 1, 3 and 8.
6. Question: a slower switch. Needs: the parts add up and must stay below 50 (4, 5).
7. Film, "Same wheel, one more trap": the wheel heater writes into the steering's memory, then takes all the processor's time.
8. Question: what do you do about the time? Needs: the wall protects memory only (7).
9. Say it aloud: "How does ISO 26262 turn a danger into requirements for your code?"

## 3. The warning that passed every test (`do-178c`)

1. Context. Words: requirement, coverage, level A.
2. Film, "From a sentence to a test": requirement, code, test, and back.
3. Steps, "Three tests, all passed": the typed code lacks one condition.
4. Activity, "Try a fourth test": which one finds it?
5. Question: why did that one find it? Needs: only one input differs from test 1 (4).
6. Film, "Each one by itself": four tests, three pairs (MC/DC).
7. Film, "Same warning, one more trap": a line that no test has run.
8. Question: what do you do with it? Needs: every line needs a requirement (2, 7).
9. Say it aloud: "What does DO-178C ask of you at level A?"

## 4. The check that came too rarely (`arp4754a-arp4761`)

1. Context. Words: comparator, hidden fault, flight hour.
2. Film, "Where the letter comes from": from "what if it goes wrong?" to level A.
3. Activity, "How bad is it?": three functions.
4. Film, "The fault nobody sees": the comparator breaks first, the computer later.
5. Activity, "How often do you check?": 10, 20, 100 and 500 hours.
6. Question: which check? Needs: at most 20 hours (5).
7. Film, "Same comparator, one more trap": the analysis assumed a check that was never built.
8. Question: what do you do? Needs: the number only holds with the check (5, 7).
9. Say it aloud: "Where does the level of your software come from?"

## 5. The sensor that shouted (`redundancy-and-voting`)

1. Context. Words: angle, spike, vote.
2. Film, "Two aren't enough": two that disagree, then three and the middle one.
3. Activity, "Average or middle?": four cases, the last with two wrong ones.
4. Film, "When is it broken?": one spike doesn't count, five in a row do.
5. Question: two are left, and they disagree. Needs: two can't tell who's right (2).
6. Film, "Same angle, one more trap": the filter of 2008, and the second spike.
7. Question: how do you repair it? Needs: the value after the wait wasn't checked (6).
8. Say it aloud: "You have three sensors. How do you combine them?"
