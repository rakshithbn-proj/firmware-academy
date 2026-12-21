## Leadership without a title

Senior and staff engineers lead mostly through technical work that others build on: design documents that
make decisions clear, reviews that catch problems early, and habits that make the whole team better.
Interviews probe this with questions such as "How do you run a design review?", "Tell me about feedback you
gave that changed a design" and "How have you raised the bar on your team?" This lesson covers what good
looks like, so you can describe it from your own experience.

## Writing a design document

A design document exists to get a decision made well and recorded. It should let a reviewer understand the
problem, judge the proposal against alternatives, and see the risks, in about half an hour. A structure that
works for firmware:

| Section | Contents |
|---|---|
| Context | What exists today and why it needs to change; links to requirements |
| Goals and non-goals | What this design must achieve, and what it deliberately doesn't address |
| Requirements and constraints | Timing, memory, power, safety level, certification, hardware limits, schedule |
| Proposed design | Architecture, interfaces, data flow, state machines, memory map, key algorithms |
| Alternatives considered | Other options and why they lost, with the evidence |
| Failure modes | What happens on faults, resets, power loss, bad input; how errors are detected |
| Testing and validation | Unit, integration and hardware-in-the-loop tests; how the requirements are verified |
| Rollout | Migration, compatibility with deployed devices, update and rollback |
| Open questions | What still needs a decision, and who decides |

Practical advice:

- **Write the alternatives honestly.** A design with no alternatives looks like a decision made before
  thinking. Include "do nothing" when it's realistic.
- **Quantify.** "Fits in RAM" is weaker than "uses 18 KB of the 64 KB budget, measured on the prototype".
- **Make the hardware/firmware interface explicit**: register maps, interrupt behaviour, timing and reset
  states. Many expensive bugs live in assumptions about the other side.
- **Keep a decision record.** Short architecture decision records (context, decision, consequences) in the
  repository make decisions findable years later, when someone asks why.

## Running a design review

- **Send the document in advance** and expect reviewers to read it. A meeting spent presenting slides
  wastes everyone's preparation time.
- **Invite the right people**: the engineers who will build on or integrate with the design, someone from
  test or validation, hardware for interface changes, safety or security where relevant, and at least one
  person outside the immediate team for a fresh view.
- **Focus on decisions and risks**, not wording. Start with the questions the author most wants answered.
- **Record outcomes**: decisions made, issues that block approval, follow-up actions with owners. Without
  that, the same discussion happens again.
- **Separate blocking issues from suggestions** so the author knows what must change before work starts.

For safety-related or certified projects, reviews are also evidence: DO-178C and ISO 26262 expect reviews
against checklists, with findings recorded and resolved. The same discipline helps any project.

## Giving technical feedback

Good review comments make the design better without making the author defensive:

- **Be specific and explain why.** Not "this won't scale", but "with 32 sensors at 1 kHz this queue fills
  in 4 ms if the consumer task is preempted for longer than that; how is that handled?"
- **Ask questions when you might be missing context.** "What happens if the flash write fails here?"
  invites the author to explain or discover the gap themselves.
- **Label severity**: blocking (must change), important (should change), suggestion or nit (optional).
- **Comment on the design, not the person.** "This function does three things" rather than "you always
  write long functions".
- **Acknowledge what's good.** It tells the author what to keep, and makes the critical comments easier to
  accept.
- **Offer to pair** on a hard issue instead of a long comment thread.

## Receiving feedback

- Assume good intent, and ask clarifying questions before replying to a comment you disagree with.
- Separate yourself from the design: a flaw found in review is a cheap fix, not a judgement of you.
- When you disagree, bring evidence (a measurement, a prototype, a reference) and agree on who decides if
  you can't converge.
- Close the loop: say what you changed, and why you didn't change what you didn't.

## Raising the bar for a team

Interviewers want concrete examples of making other engineers more effective. In firmware teams, typical
contributions are:

- **Automation**: continuous integration that builds every target, runs host unit tests and static
  analysis, and runs hardware-in-the-loop tests on real boards.
- **Standards and checklists**: a coding standard with tool enforcement, review checklists for ISRs,
  concurrency and error handling, a bring-up checklist for new boards.
- **Observability**: reset causes, crash records and health counters in every product from the first
  release.
- **Blameless postmortems** after field failures, focused on how the process allowed the bug, with
  actions that are tracked to completion.
- **Mentoring**: pairing on debugging, reviewing junior engineers' designs early instead of only their
  code, and delegating stretch work with support.
- **Documentation** that new team members actually use: how to build, flash, debug and release.

Describe the before and after: "Our review comments were mostly style. I introduced clang-format in CI and
a short checklist for concurrency and error paths; within a quarter, reviews were finding real design issues
instead, and escaped interrupt bugs fell."

## Common interview questions

- *"How do you handle a design review where a senior colleague strongly disagrees with you?"* Show that you
  understood their concern, moved the discussion to evidence, and agreed on a way to decide.
- *"Tell me about a design you reviewed that you stopped or changed significantly."* Show the specific risk
  you identified, how you raised it, and the outcome.
- *"How do you decide when a design document is needed?"* For changes that are hard to reverse, that cross
  team boundaries, that affect safety, security or deployed devices, or where several reasonable options
  exist. Small, reversible changes need only a good commit message.
- *"How do you mentor?"* Give a real example of someone you helped grow, and what they could do afterwards
  that they couldn't before.

## Common mistakes

- **Design reviews held after implementation**, when changing course is expensive and feedback is
  resented.
- **Approval without reading**, which turns reviews into ritual.
- **Feedback that is vague, personal or unlabelled**, so the author can't tell what matters.
- **Decisions that live only in meetings or chat**, lost when the people who made them move on.
- **Claiming leadership without examples**: interviewers want specific situations and outcomes.

## References

- T. Reilly, *The Staff Engineer's Path* (O'Reilly, 2022).
- W. Larson, *Staff Engineer: Leadership Beyond the Management Track* (2021).
- M. Nygard, "Documenting Architecture Decisions" (2011), the original description of architecture decision records.
