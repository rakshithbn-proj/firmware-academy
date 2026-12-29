// Lesson scripts for the player. Plain data, so the server page can hand a script to the client player.
// `md` fields are Markdown.

/** `verdict` replaces "Fixed" / "Still broken"; `result` is the value the choice gives. */
export type Choice = { md: string; verdict?: string; result?: string; right: boolean; why: string };

/** The value as the computer holds it at one moment. */
export type Value = { type: string; hex: string; /** Leading hex digits to mark as wrong. */ hot?: number };

/**
 * One tap of a step-by-step screen: what is said, and optionally the value at that moment, the code line it is about
 * (`line`, from 1) and lines the compiler removed (`gone`).
 */
export type Step = { md: string; line?: number; gone?: number[] } & (Value | { type?: never });

export type ContextScreen = {
  kind: "context";
  where: string;
  happening: string;
  words: { term: string; meaning: string }[];
  why: string;
  watch: string;
};

export type Screen =
  | ContextScreen
  /** A film or activity drawn for one lesson: a key of `scenes` in the player's scenes/index.ts. */
  | { kind: "scene"; title: string; md?: string; scene: string }
  | { kind: "steps"; title: string; md: string; code: string; steps: Step[]; end: string }
  | { kind: "fix"; title: string; md: string; choices: Choice[] }
  | { kind: "aloud"; question: string; answer: string; left: string };

export type PlayLesson = {
  slug: string;
  title: string;
  minutes: number;
  /** The one example the whole lesson follows, repeated on top of the code screens. */
  thread: { name: string; md: string };
  screens: [ContextScreen, ...Screen[]];
};
