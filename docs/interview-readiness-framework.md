# Interview Readiness Framework

How the academy measures whether you are ready for senior and staff firmware interviews. The goal is a
number that **cannot be raised by memorising answers**, only by being able to do the work under
interview conditions.

Implementation: drill bank `src/lib/learning/drill-bank-*.ts`, attempt scoring `src/lib/learning/drills.ts`,
readiness `src/lib/learning/readiness.ts` (pure and unit-tested in `tests/unit/readiness.test.ts`), UI at
**/interview**. Decision records: ADR-023 and ADR-024 in [DECISIONS.md](DECISIONS.md).

## 1. What is assessed

**Twelve categories**, matching how real loops are split:

| Category | Typical round | Drills |
|---|---|---|
| C/C++ coding | live coding, code review | register helpers, integer promotion review, SPSC ring buffer, fixed-point PI controller, MISRA review |
| Data structures and algorithms | embedded-flavoured DSA | fixed-block pool, timer management, bitmap allocator, boot memory map, driver init order |
| Memory debugging | debugging scenario | corrupted global, RTOS stack overflow, DMA use-after-free, ASan report, contiguous allocation failure |
| Linux drivers | kernel/driver deep dive | platform probe, threaded IRQ for I2C, DMA RX ring, blocking read, first-touch faults, missing root filesystem, ACPI tables, RCU review |
| Multithreading and memory ordering | concurrency round | flag hand-off ordering, priority inversion, lock-free queue review, deadlock from backtraces, torn timestamp |
| CPU and SoC architecture | architecture round | DMA cache maintenance, exception levels and boot, interrupt latency budget, GIC wiring, posted writes |
| GPU and accelerators | GPU systems round | coalescing, occupancy calculation, hang recovery design, roofline, ring submission review, power and clocks, scheduler firmware, TLB invalidation |
| Real-time scheduling | RT round | RM response-time analysis, blocking and ceiling, multicore interference, PREEMPT_RT loop review, latency tail |
| System design | design round | battery logger, OTA, fly-by-wire computer, AUTOSAR integration, Linux and MCU split |
| Safety reviews | safety/assessor round | FMEA review, DAL assignment, ASIL decomposition, DO-254 plan, SOTIF |
| Debugging | debugging scenario | intermittent boot, kernel oops, performance regression, CAN bus-off, UDS trace, SPI logic capture |
| Behavioural | behavioural/leadership | hardest bug, safety disagreement, influence without authority, a mistake, an undefined problem |

**Five levels:** Foundation, Intermediate, Advanced, Senior, Staff/Principal. Every category has at least
five drills over at least three levels, and at least one drill at Senior or above. The bank holds 67
drills; the per-level matrix is generated in [curriculum-coverage-matrix.md](curriculum-coverage-matrix.md).

**Plus the Design Studio:** 16 scenarios at 5, 15, 45 or 60 minutes, self-assessed against key points with
optional AI review. These include emergency autoland, FMS, FBW/eVTOL, ADAS, BMS, zonal gateway, robot
autonomy, GPU power and GPU scheduling firmware.

## 2. Anatomy of a drill

Each drill has:

- **Prompt:** the question as an interviewer would ask it, often with code or numbers.
- **Time limit:** 6–45 minutes for the main answer, plus 3 minutes per follow-up.
- **Rubric:** 3–6 items, at least one marked **critical**. Missing a critical item fails the round in
  real interviews, so it caps the attempt at 50 %.
- **Follow-ups:** at least three probing questions with key points. **Two are drawn at random per
  attempt and hidden until the main answer is submitted.** They carry 40 % of the attempt score.
- **Reference answer, pitfalls and lessons:** revealed only after submission.

All technical content is backed by the linked lessons, which are verified against real code, compiler
output, tool traces or primary sources. The C code in drills was compiled and tested with sanitizers.
Model answers for behavioural drills are labelled as shapes to fill with your own stories, not stories
to borrow.

## 3. Attempt flow

1. **Start** in one of three modes. *Timed* counts fully. *Untimed* counts half and cannot earn a level.
   *Study* shows everything immediately and counts for nothing.
2. **Answer** under the clock. Drafts survive reloads.
3. **Follow-ups** appear. Answer them, then say how confident you are that this would pass the round
   (Guess / Unsure / Sure), **before** seeing the reference.
4. **Review and self-score.** Rate every rubric item and follow-up as Missed / Partly / Covered. The
   combined score is frozen once everything is rated, so later rubric edits do not rewrite history.

**Mock loops** draw four timed rounds for a role: three technical categories (weighted by the role,
preferring advanced-level drills you have not seen recently or score weakly in, never two in one category)
plus a behavioural round. The loop result appears when every round is scored.

## 4. Scoring

### Attempt score

`attempt = 0.6 × rubric + 0.4 × follow-ups`, each the mean of 0/1/2 ratings ÷ 2, then capped at 0.5 if
any critical rubric item is rated 0.

### Drill score

The evidence-weighted mean of a drill's scored attempts. Each attempt's weight is:

- **mode:** timed 1, untimed 0.5, study 0
- **× recency:** 0.5^(age in days / 45)
- **× overtime:** 0.8 if a timed attempt ran more than 25 % over
- **÷ (1 + earlier attempts at the same drill in the previous 30 days)**

A drill scored three or more times in 30 days is **rehearsed** and capped at 85 %.

### Category score (0–100)

```
mean   = evidence-weighted mean of the category's drill scores
level  = highest drill level with a timed attempt ≥ 70 % (and drill score ≥ 70 %)
cap    = none 0.45 · foundation 0.55 · intermediate 0.70 · advanced 0.82 · senior 0.95 · staff 1.00
breadth= distinct drills practised / 3
trust  = total evidence / 3
score  = min(mean, cap) × (0.5 + 0.5 × breadth) × (0.6 + 0.4 × trust)
```

### Calibration

Quiz answers (each rated Guess/Unsure/Sure) and drill confidence ratings feed it. A drill counts as
"right" when it scored at least 70 %.

- **Knowledge score:** sure-right 1, unsure-right 0.5, guess-right 0.2, sure-wrong −0.5, other wrong 0,
  recency-weighted. Guessing everything right scores 20, not 100.
- **Overconfidence multiplier:** once there are at least 10 "Sure" answers, the share of them that were
  wrong above 10 % reduces role readiness one-for-one, down to a floor of ×0.7.

### Role readiness

The role-weighted mean of category scores (weights in the [role-skill matrix](role-skill-matrix.md)),
times the calibration multiplier. Verdicts: **Not yet** < 40 ≤ **Developing** < 60 ≤ **Close** < 75 ≤
**Interview ready**. "Interview ready" additionally requires a passing timed senior-level drill in every
core (weight 3) category, and no overconfidence penalty. Otherwise the verdict stays at Close and the
blockers are listed.

## 5. Why memorising does not work (and what still could)

| Tactic | Why it fails |
|---|---|
| Memorise reference answers | Follow-ups (40 %) are random and hidden; the rubric asks for reasoning, numbers and trade-offs |
| Repeat one drill until perfect | Diminishing weight per repeat; 85 % cap after three attempts in 30 days |
| Ace the easy drills | Category score is capped by the highest level passed under time |
| Go deep on one drill per category | Breadth factor: half credit with one drill |
| Practise untimed or in study mode | Half or zero weight; no level credit |
| Cram once, then stop | 45-day half-life on all evidence |
| Guess quiz answers by position | Question and choice order is shuffled per attempt; confidence is required before checking |
| Mark everything "Sure" | Overconfidence penalty up to 30 % on readiness |

**What can still defeat it: dishonest self-scoring.** The system cannot read your answer, and the AI
review in the Design Studio is advisory. The design makes honest scoring the easy path: the rubric is
explicit, critical items are marked, the reference is shown next to your answer, and overconfidence
is surfaced. Score as a demanding interviewer would. A follow-up you could not answer is a 0.

## 6. Mapping to real interviews

| Real round | Practise with |
|---|---|
| Phone screen (45 min, C + concepts) | Foundation/Intermediate drills, timed; 15-minute Studio |
| Coding round | Coding and DSA drills, then the matching exercise against the real C runner |
| Systems deep dive (drivers, GPU, architecture) | Advanced/Senior drills in the role's core categories |
| Debugging round | Debugging and memory-debugging drills |
| System design | 45/60-minute Studio sessions and system-design drills |
| Safety/assessor (aerospace, automotive) | Safety-review drills, FMEA/DAL/ASIL |
| Behavioural / leadership | Behavioural drills with your own stories; the behavioural lesson's story bank |
| Full onsite | Mock loop (four rounds) on a Saturday |

## 7. Limits

- Self-assessment is the measurement instrument. Its validity depends on honesty.
- 67 drills is enough to cover each category at several levels. It is not enough to stop a determined
  learner from eventually seeing every follow-up. The rehearsal cap and decay limit what that buys.
- Staff-level drills exist in only four categories (GPU, real-time, system design, behavioural), so
  "staff-ready" cannot yet be claimed for most categories. Readiness verdicts target senior level.
- The quiz confidence data starts from this release; older attempts carry no confidence and are excluded
  from calibration.
