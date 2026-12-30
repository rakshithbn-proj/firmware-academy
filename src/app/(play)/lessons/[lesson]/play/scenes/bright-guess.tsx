"use client";

import { useState } from "react";
import { hex } from "@/lib/play/address";
import { guessFor, isBright, MIXED, SORTED, wrongGuesses } from "@/lib/play/bright-model";
import { Inline } from "../inline";

const say = (bright: boolean) => (bright ? "bright" : "dark");
const h = (p: number) => `0x${hex(p, 2)}`;

/** The same eight pixels, mixed and then sorted, against the rule "same as last time". */
export function WatchItGuess() {
  const [sorted, setSorted] = useState(false);
  const [n, setN] = useState(0);
  const pixels = sorted ? SORTED : MIXED;
  const done = n === pixels.length;
  const wrong = wrongGuesses(pixels, n);

  const start = (sort: boolean) => {
    setSorted(sort);
    setN(0);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="flex justify-between gap-2 font-semibold">
        <span>{sorted ? "Sorted" : "Mixed"}</span>
        <span data-testid="wrong-guesses">Wrong guesses: {wrong}</span>
      </p>
      <ol className="grid grid-cols-4 gap-2 text-center" aria-label="Eight pixels" data-testid="pixels">
        {pixels.map((p, i) => {
          const missed = guessFor(pixels, i) !== isBright(p);
          const border = i >= n ? "border-border" : missed ? "border-danger" : "border-accent";
          return (
            <li key={p} className={`rounded-xl border-2 bg-surface py-1.5 ${border}`}>
              <span className="block font-mono font-semibold">{h(p)}</span> <span className="block text-xs text-muted">{say(isBright(p))}</span>{" "}
              <span className={`block min-h-4 text-xs font-semibold ${missed ? "text-danger" : "text-accent"}`}>{i < n && (missed ? "wrong" : "right")}</span>
            </li>
          );
        })}
      </ol>
      {done ? (
        <button type="button" className="btn-secondary min-h-14 border-2 border-accent text-base" onClick={() => start(!sorted)} data-testid="guess-again">
          {sorted ? "Mix them again" : "Sort them and run again"}
        </button>
      ) : (
        <button type="button" className="btn-secondary min-h-14 border-2 border-accent text-base" onClick={() => setN(n + 1)} data-testid="guess-next">
          Next pixel
        </button>
      )}
      <p role="status" className="min-h-24" data-testid="guess-result">
        <Inline>{result(pixels, n, sorted)}</Inline>
      </p>
    </div>
  );
}

function result(pixels: number[], n: number, sorted: boolean) {
  if (n === 0) return "There's no last time yet, so the first guess is **dark**.";
  if (n === pixels.length)
    return sorted
      ? "**1 wrong guess**, at the one place where dark turns into bright. The same pixels, and the same loop."
      : "**6 wrong guesses** out of 8. Real processors remember more than one pixel, but nobody can predict a random order. About half their guesses are wrong.";
  const i = n - 1;
  const [guess, is] = [guessFor(pixels, i), isBright(pixels[i])];
  return `It guessed **${say(guess)}**, and \`${h(pixels[i])}\` is **${say(is)}**: ${guess === is ? "right" : "wrong"}. So the next guess is **${say(is)}**.`;
}
