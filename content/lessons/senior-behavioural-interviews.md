## The idea

At senior and staff level, behavioural interviews carry as much weight as technical ones, and are where
strong engineers are most often under-levelled. The interviewer is trying to predict how you will
operate. What scope of problem do you take on? How do you decide under ambiguity? How do you influence
people you don't manage? What do you do when things go wrong? The only evidence they have is your
stories, so the preparation is to **choose, structure and rehearse a small bank of true stories** that
show those behaviours at the level you're targeting.

## Why it matters

Hiring loops at NVIDIA, Qualcomm, AMD, Intel, Arm and robotics companies include at least one
behavioural or "leadership" round. Some publish the competencies they look for: Amazon's Leadership
Principles are the most explicit public example. A candidate who solves the technical problems but tells
vague, "we did it" stories gets levelled down or rejected. For an engineer moving from aerospace into
semiconductors or robotics, these rounds are also where you translate safety-critical experience into
evidence the new domain values: rigour, ownership of hard problems, and cross-team leadership.

## What is assessed, by level

| Dimension | Senior | Staff / principal |
|---|---|---|
| **Scope** | owns a large component or feature end to end | sets technical direction across several teams or a product area |
| **Ambiguity** | turns a defined problem into a plan | finds and frames the problem nobody has defined yet |
| **Influence** | leads a small project; reviews and mentors | aligns teams and leaders without authority; changes how the organisation works |
| **Judgement** | sound trade-offs within the system | trade-offs across systems, with cost, schedule and risk made explicit |
| **Impact** | measurable result for the team | measurable result for the business or the product line |
| **Multiplying others** | mentors individuals | grows other leaders; creates standards, tools and processes others adopt |

Will Larson's staff archetypes (tech lead, architect, solver, right hand) and Tanya Reilly's *The Staff
Engineer's Path* describe the staff column in detail. The practical point: **a story told at the wrong
scope caps your level**, however well you tell it. For a staff loop, at least half your stories should
show cross-team scope.

## STAR, used properly

**Situation → Task → Action → Result**, plus a closing **Learning**. Aim for about 2–3 minutes, spending
roughly 20 % on situation and task, 60 % on your actions, and 20 % on result and learning.

- **Situation and task:** only the context needed to understand the stakes. One or two numbers: team
  size, deadline, what was at risk.
- **Action:** the core. Say **"I"** for what you did, and be specific about decisions, alternatives you
  rejected, how you persuaded people, and what was hard. "We" hides your contribution.
- **Result:** quantified: hours saved, defects prevented, schedule recovered, the certification
  milestone met, adoption by other teams. If the outcome was mixed, say so.
- **Learning:** what you do differently now. This shows judgement grows from experience.

## Build a story bank

Prepare 8–10 true stories, each told cleanly in under 3 minutes, then map them against the competencies
interviewers probe. A single strong story often covers three or four competencies, told from different
angles:

| Competency probed | Typical question |
|---|---|
| Technical depth on a hard problem | "Tell me about the hardest technical problem you've solved." |
| Ownership and delivery under pressure | "Tell me about a time a project was at risk. What did you do?" |
| Influence without authority | "Describe a time you convinced another team to change direction." |
| Conflict and disagreement | "Tell me about a technical disagreement with a peer or manager." |
| Failure and learning | "Tell me about a mistake you made and what happened." |
| Ambiguity | "Describe a problem with no clear owner or definition. What did you do?" |
| Raising the bar, mentoring | "How have you made the engineers around you better?" |
| Customer or user focus | "Tell me about a time you pushed back on a requirement." |

Story sources an embedded engineer with safety-critical experience usually has, to rewrite with your
own facts and numbers:

- a field or integration bug you root-caused under schedule pressure (see *Root-Cause Debugging*);
- a certification finding or audit you resolved, and the process change that followed;
- an architecture decision you drove across hardware, systems and software teams;
- a time you stopped or delayed a release for a safety concern, and how you handled the pressure;
- a tool, standard or test framework you created that other teams adopted;
- a disagreement with a systems or hardware lead that you resolved with data;
- someone you mentored into a lead role.

**Translate domain jargon.** "DO-178C DAL A MC/DC" means little to a GPU team. Say "the highest
assurance level, where every requirement is traced and every condition in the code is shown to
independently affect a decision in testing", then connect it to what they care about: reliability at
scale and confidence in releases. Anticipate the stereotype that aerospace is slow, and show speed with
rigour: what you automated, how you shortened a cycle.

## Worked example and rubric

A model answer, to adapt with your own facts:

> **"Tell me about a time you influenced a decision you didn't own."**
> *Situation:* "Our flight-control computer was moving to a multicore processor, and the platform team,
> which owned the board support package, planned to run all partitions freely on all cores to meet a
> performance target."
> *Task:* "I owned the timing evidence for the DAL A control partition, and I believed uncontrolled
> interference would make it impossible to certify on schedule."
> *Action:* "Rather than argue in the abstract, I built a stressor test in two days: memory-streaming
> load on the other cores while measuring our control frame. It showed a 1.8× worst-case slowdown,
> which would have consumed all our margin. I took the data to the platform lead privately first, so
> they didn't feel ambushed, and proposed an alternative: cache partitioning plus a memory-bandwidth
> budget for the non-critical cores, which kept 90 % of their performance gain. I wrote the decision up
> with both options and costs for the chief engineer."
> *Result:* "We adopted the partitioned design. The timing analysis closed with 25 % margin, the
> certification authority accepted the interference analysis at the first review, and the stressor
> suite became the standard multicore test for two other programmes."
> *Learning:* "Bringing data and a workable alternative, privately first, moved a decision I had no
> authority over far faster than escalation would have."

Score your own rehearsals (0–2 on each line; aim for 10 or more out of 12):

| Criterion | 0 | 1 | 2 |
|---|---|---|---|
| Specificity | generic or hypothetical | some details | concrete numbers, names of systems, dates |
| Own contribution | "we" throughout | mixed | clear "I" for decisions and actions |
| Scope for the level | below target level | at level for parts | clearly at or above target level |
| Difficulty and judgement | no obstacles | obstacles named | trade-offs, alternatives rejected, risks |
| Quantified result | none | qualitative | measured outcome and wider adoption |
| Reflection and length | none, or over 4 minutes | brief | genuine learning, 2–3 minutes |

## Failure, conflict and the hard questions

- **Failure:** choose a real failure with real consequences, own your part without blaming others, and
  spend most of the time on what you changed afterwards. "I worked too hard" is a non-answer and is
  treated as evasion.
- **Conflict:** show that you sought to understand the other view, used data, escalated only after
  direct conversation, and committed fully once a decision was made, even when it went against you.
  Never disparage a former colleague or employer.
- **"Why are you leaving?" / "Why this domain?":** forward-looking and specific. Name the technical work
  you want to do there (GPU firmware, autonomy compute, SoC bring-up) and why your background transfers.
- **Questions for them:** ask about the team's hardest current technical problem, how decisions are
  made across hardware and software, and what distinguishes the staff engineers they promoted
  recently. Good questions are themselves a signal of seniority.

## Debug this

*A candidate's answer to "tell me about a difficult project": "We had a really tight schedule on the
new ECU. There were lots of problems with the hardware and requirements kept changing. We all worked
very hard, and in the end we delivered on time and the customer was happy."*

What's wrong: no specific situation or stakes; "we" throughout, so there is no evidence of the
candidate's own actions; no decisions, trade-offs or obstacles overcome; and an unquantified result.
An interviewer can't score it above the lowest level. The rewrite starts from one concrete moment: "Eight
weeks before start of production, the bootloader failed on 3 % of units at cold temperature, and I was
asked to own the fix…". Then the candidate's own diagnostic and coordination actions, the trade-off
made (a hardware rework versus a firmware timing change), and the measured outcome: zero failures in a
2,000-unit cold-soak test, production started on time. Finally, the learning.

## Interview answer

> **"Why should we hire you at staff level?"** *(a template: fill it with your own evidence)*
> "Three things. First, depth: I've spent nine years on safety-critical embedded systems where I owned
> problems end to end, from root-causing intermittent hardware/software failures to closing timing and
> safety evidence that certification authorities accepted. Second, cross-team scope: my biggest impact
> came from aligning systems, hardware and software teams on architecture decisions, like multicore
> partitioning, and from building tools and standards that other programmes adopted. Third, I raise the
> bar around me: I've mentored engineers into lead roles and introduced review and verification practices
> that cut late defects. I want to bring that rigour to GPU and SoC firmware at your scale, and the
> preparation I've done on GPU architecture and Linux kernel internals is aimed at contributing quickly."

## References

- T. Reilly, *The Staff Engineer's Path*, O'Reilly, 2022.
- W. Larson, *Staff Engineer: Leadership Beyond the Management Track*, 2021 (staff archetypes).
- Amazon, *Leadership Principles* (published at amazon.jobs).
- G. McDowell, *Cracking the Coding Interview*, 6th ed., CareerCup, 2015 (behavioural preparation
  chapter).
- Company career sites (NVIDIA, Qualcomm, AMD, Intel, Arm): published interview guidance and the
  values each lists; read them for the specific company before each loop.
