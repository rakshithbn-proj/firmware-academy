import type { SeedTrack } from "./types";

export const interviewPrep: SeedTrack = {
  slug: "interview-prep",
  title: "Senior Engineering Interview Preparation",
  description: "Technical fundamentals, debugging scenarios, embedded system design interviews and senior-level behavioural preparation.",
  icon: "briefcase",
  modules: [
    {
      slug: "interview-technical",
      title: "Technical Fundamentals",
      summary: "The questions senior firmware candidates are actually asked.",
      lessons: [
        {
          slug: "interview-c-questions",
          title: "Embedded C Interview Questions That Matter",
          summary: "volatile, const, pointers, bit manipulation, memory and undefined behaviour — and how to answer well.",
          objectives: [
            "Answer classic embedded C questions precisely",
            "Explain your reasoning, not just the answer",
            "Spot the trap in code-reading questions",
          ],
          estMinutes: 20,
        },
        {
          slug: "interview-concurrency-questions",
          title: "Concurrency, Interrupts and RTOS Questions",
          summary: "Race conditions, ISR design, priority inversion and lock-free buffers.",
          objectives: [
            "Diagnose race conditions in short code samples",
            "Explain ISR and RTOS design trade-offs under questioning",
            "Design a lock-free single-producer/single-consumer queue",
          ],
          estMinutes: 20,
        },
        {
          slug: "interview-debugging-scenarios",
          title: "Debugging Scenario Questions",
          summary: 'Structured approaches to "the device resets in the field" style questions.',
          objectives: [
            "Use a hypothesis-driven debugging framework out loud",
            "Choose tools and evidence for each failure class",
            "Communicate findings and next steps clearly",
          ],
          estMinutes: 20,
        },
      ],
    },
    {
      slug: "interview-system-design",
      title: "System Design Interviews",
      summary: "Designing embedded systems under time pressure.",
      lessons: [
        {
          slug: "embedded-system-design-interviews",
          title: "Approaching Embedded System Design Interviews",
          summary: "A repeatable structure: requirements, constraints, architecture, failure modes, trade-offs.",
          objectives: [
            "Clarify requirements and constraints before designing",
            "Present a block diagram and data flow clearly",
            "Discuss failure modes, testing and trade-offs like a senior engineer",
          ],
          estMinutes: 20,
        },
        {
          slug: "design-practice-data-logger",
          title: "Worked Example: A Battery-Powered Data Logger",
          summary: "A full walk-through from requirements to power budget and update strategy.",
          objectives: [
            "Derive a power budget from requirements",
            "Choose storage, communication and update mechanisms",
            "Defend the design against follow-up questions",
          ],
          estMinutes: 25,
        },
      ],
    },
    {
      slug: "interview-leadership",
      title: "Senior and Staff Behaviours",
      summary: "What distinguishes senior and staff engineers in interviews.",
      lessons: [
        {
          slug: "senior-behavioural-interviews",
          title: "Senior Behavioural Interviews",
          summary: "Scope, influence, ownership and conflict — with the STAR structure.",
          objectives: [
            "Prepare stories that demonstrate scope and impact",
            "Answer conflict and failure questions honestly and constructively",
            "Calibrate answers to the level you are interviewing for",
          ],
          estMinutes: 20,
        },
        {
          slug: "technical-leadership-design-reviews",
          title: "Technical Leadership and Design Reviews",
          summary: "Leading design reviews, writing design docs and mentoring.",
          objectives: [
            "Structure a design document and review",
            "Give and receive technical feedback well",
            "Explain how you raise the bar for a team",
          ],
          estMinutes: 20,
        },
      ],
    },
  ],
};
