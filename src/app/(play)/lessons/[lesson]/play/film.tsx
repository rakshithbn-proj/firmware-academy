"use client";

import gsap from "gsap";
import { useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { useBeats, type Beats } from "./beats";
import { Inline } from "./inline";

/** Fills the timeline. Selectors only match inside the film's SVG. Start picture n with `tl.addLabel("s" + n)`, from s0. */
export type Build = (tl: gsap.core.Timeline) => void;

type Props = { beats: Ref<Beats>; captions: string[]; build: Build; viewBox: string; label: string; children: ReactNode };

/** A film in short pictures: each one plays, then holds until you tap Next. `build` must not change between renders. */
export function Film({ beats, captions, build, viewBox, label, children }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const film = useRef<gsap.core.Timeline>(null);
  const run = useRef<gsap.core.Tween>(null);
  const [scene, setScene] = useState(0);

  const show = (to: number) => {
    setScene(to);
    run.current?.kill();
    run.current = play(film.current!, to);
  };
  useBeats(beats, scene, captions.length, show);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ paused: true, defaults: { duration: 0.6, ease: "power2.inOut" } });
      film.current = tl;
      build(tl);
      run.current = play(tl, 0);
    }, svg);
    return () => {
      run.current?.kill();
      ctx.revert();
    };
  }, [build]);

  return (
    <div className="flex flex-col gap-4" data-testid="film" data-scene={scene}>
      <svg ref={svg} viewBox={viewBox} role="img" aria-label={label} className="w-full rounded-2xl border border-border bg-surface">
        {children}
      </svg>
      <div className="min-h-24" aria-live="polite">
        <p className="mb-1 text-sm text-muted">
          Picture {scene + 1} of {captions.length}
        </p>
        <p className="text-lg leading-snug" data-testid="film-caption">
          <Inline>{captions[scene]}</Inline>
        </p>
      </div>
      <button type="button" className="btn-secondary self-start motion-reduce:hidden" onClick={() => show(scene)}>
        Watch again
      </button>
    </div>
  );
}

/** With reduced motion there is no playback, just the finished picture. */
function play(tl: gsap.core.Timeline, scene: number): gsap.core.Tween | null {
  const end = tl.labels[`s${scene + 1}`] ?? tl.duration();
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) return tl.tweenFromTo(`s${scene}`, end);
  tl.time(end);
  return null;
}
