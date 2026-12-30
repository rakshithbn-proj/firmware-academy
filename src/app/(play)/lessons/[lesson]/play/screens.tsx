"use client";

import Link from "next/link";
import { useState, type Ref } from "react";
import { Markdown } from "@/components/markdown";
import type { Choice, ContextScreen, PlayLesson, Screen, Step, Value as StepValue } from "@/lib/play/types";
import { useBeats, type Beats } from "./beats";
import { Inline } from "./inline";
import { IntoView } from "./into-view";
import { scenes } from "./scenes";

type Of<K extends Screen["kind"]> = Extract<Screen, { kind: K }>;

/** Markdown with its key terms in green. */
function Text({ children }: { children: string }) {
  return <Markdown className="[&_strong]:text-accent">{children}</Markdown>;
}

type ViewProps = { screen: Screen; topic: string; lesson: PlayLesson; beats: Ref<Beats> };

export function ScreenView({ screen, topic, lesson, beats }: ViewProps) {
  switch (screen.kind) {
    case "context":
      return <Context screen={screen} topic={topic} />;
    case "scene": {
      const Scene = scenes[screen.scene];
      return (
        <>
          {screen.md && (
            <div className="mb-4">
              <Text>{screen.md}</Text>
            </div>
          )}
          <Scene beats={beats} />
        </>
      );
    }
    case "steps":
      return (
        <>
          <Thread {...lesson.thread} />
          <Steps screen={screen} beats={beats} />
        </>
      );
    case "fix":
      return (
        <>
          <Thread {...lesson.thread} />
          <Fix screen={screen} />
        </>
      );
    case "aloud":
      return <Aloud screen={screen} slug={lesson.slug} />;
  }
}

/** The lesson's one example, looking the same on every screen. */
function Thread({ name, md }: PlayLesson["thread"]) {
  return (
    <p className="mb-4 flex items-center gap-3 text-sm" data-testid="thread">
      <span className="shrink-0 rounded-md bg-accent px-3 py-2 font-semibold text-bg">{name}</span>
      <span>
        <Inline>{md}</Inline>
      </span>
    </p>
  );
}

export function Context({ screen, topic }: { screen: ContextScreen; topic?: string }) {
  return (
    <div className="flex flex-col gap-4">
      {topic && <p className="-mt-3 text-sm text-muted">{topic}</p>}
      <Part title="Where you are">{screen.where}</Part>
      <Part title="What's happening">{screen.happening}</Part>
      <section>
        <h2 className="text-sm font-semibold">Words you need</h2>
        <dl className="mt-1 flex flex-col gap-1">
          {screen.words.map((w) => (
            <div key={w.term}>
              <dt className="inline font-semibold text-accent">{w.term}: </dt>
              <dd className="inline">
                <Inline>{w.meaning}</Inline>
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <Part title="Why it matters">{screen.why}</Part>
      <p className="rounded-xl bg-accent-soft p-3">
        <strong>Watch for:</strong> <Inline>{screen.watch}</Inline>
      </p>
    </div>
  );
}

function Part({ title, children }: { title: string; children: string }) {
  return (
    <section>
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="mt-1">
        <Inline>{children}</Inline>
      </p>
    </section>
  );
}

function Steps({ screen, beats }: { screen: Of<"steps">; beats: Ref<Beats> }) {
  const [n, setN] = useState(0);
  const total = screen.steps.length;
  const values = screen.steps.slice(0, n + 1).filter((s): s is Step & StepValue => s.type !== undefined);
  useBeats(beats, n, total, setN);
  return (
    <div className="flex flex-col gap-4">
      {n === 0 && <Text>{screen.md}</Text>}
      <Code code={screen.code} step={screen.steps[n]} />
      <div role="status" className="min-h-28" data-testid="step">
        <p className="mb-1 text-sm text-muted">
          Step {n + 1} of {total}
        </p>
        <Text>{screen.steps[n].md}</Text>
      </div>
      {values.length > 0 && (
        <ol className="flex flex-col gap-2" aria-label="The value before and now">
          {/* Only two, so the newest value stays in view on a phone. */}
          {values.slice(-2).map((s) => (
            <Value key={s.md} step={s} now={s === screen.steps[n]} />
          ))}
        </ol>
      )}
      {n === total - 1 && (
        <IntoView>
          <p className="rounded-xl bg-accent-soft p-3 font-semibold">{screen.end}</p>
        </IntoView>
      )}
    </div>
  );
}

/** Coloured code, or plain lines when a step points at one or shows some removed. */
function Code({ code, step }: { code: string; step: Step }) {
  if (!step.line && !step.gone) return <Markdown>{`\`\`\`c\n${code}\n\`\`\``}</Markdown>;
  return (
    <pre tabIndex={0} className="overflow-x-auto rounded-xl bg-surface-2 py-3 font-mono text-[13px] leading-6">
      {code.split("\n").map((text, i) => {
        const gone = step.gone?.includes(i + 1);
        return (
          <code
            key={i}
            className={`block min-w-max border-l-4 px-3 ${step.line === i + 1 ? "border-accent bg-accent-soft" : "border-transparent"} ${gone ? "text-danger line-through" : ""}`}
          >
            {text || " "}
            {gone && <span className="sr-only"> (removed)</span>}
          </code>
        );
      })}
    </pre>
  );
}

function Value({ step, now }: { step: StepValue; now: boolean }) {
  const hot = step.hot ?? 0;
  return (
    <li className={`flex items-baseline gap-3 rounded-xl bg-surface-2 px-3 py-2 border ${now ? "border-accent" : "border-transparent"}`}>
      <span className="w-10 shrink-0 text-sm text-muted">{step.type}</span>
      <span className="font-mono text-lg">
        0x<span className="font-bold text-danger">{step.hex.slice(0, hot)}</span>
        {step.hex.slice(hot)}
      </span>
    </li>
  );
}

function Fix({ screen }: { screen: Of<"fix"> }) {
  const [picked, setPicked] = useState<Choice | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <Text>{screen.md}</Text>
      <div className="flex flex-col gap-3">
        {screen.choices.map((c) => {
          const mine = picked === c;
          const border = !mine ? "border-border" : c.right ? "border-accent" : "border-danger";
          return (
            <button
              key={c.md}
              type="button"
              aria-pressed={mine}
              data-testid={c.right ? "choice-right" : "choice-wrong"}
              className={`min-h-14 rounded-xl border-2 bg-surface px-4 py-3 text-left ${border}`}
              onClick={() => setPicked(c)}
            >
              <Inline>{c.md}</Inline>
            </button>
          );
        })}
      </div>
      <div role="status" className="min-h-32">
        {picked && (
          <IntoView key={picked.md}>
            <div className="flex flex-col gap-2 rounded-xl bg-surface-2 p-3" data-testid="choice-result">
              <p className={`font-semibold ${picked.right ? "text-accent" : "text-danger"}`}>{picked.verdict ?? (picked.right ? "Fixed" : "Still broken")}</p>
              {picked.result && <p className="font-mono">{picked.result}</p>}
              <p>
                <Inline>{picked.why}</Inline>
              </p>
            </div>
          </IntoView>
        )}
      </div>
    </div>
  );
}

function Aloud({ screen, slug }: { screen: Of<"aloud">; slug: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">An interviewer asks you this. Answer out loud first.</p>
      <p className="text-xl leading-snug font-semibold">{screen.question}</p>
      {shown ? (
        <div className="rounded-xl bg-surface-2 p-4" data-testid="play-answer">
          <Text>{screen.answer}</Text>
        </div>
      ) : (
        <button type="button" className="btn-secondary self-start" onClick={() => setShown(true)}>
          Show an answer
        </button>
      )}
      <div className="mt-2 flex flex-col gap-2 border-t border-border pt-4">
        <Link href={`/lessons/${slug}/quiz`} className="btn-primary" data-testid="play-quiz">
          Take the lesson check
        </Link>
        <p className="text-sm text-muted">Passing it ticks this lesson off in your plan.</p>
        <Link href={`/lessons/${slug}`} className="btn-ghost">
          Read the full lesson
        </Link>
        <p className="text-sm text-muted">
          The full lesson also covers <Inline>{screen.left}</Inline>.
        </p>
      </div>
    </div>
  );
}
