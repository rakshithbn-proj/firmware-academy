import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";

const CAPTIONS = [
  "The program jumps from function to function, thousands of times. Nobody can follow that by watching.",
  "So a tool **stops it for an instant**, again and again, 5,000 times a second. Each time it writes down which function is running. That's one **sample**.",
  "A function that takes long gets caught often, so its pile grows faster. You don't need to catch everything.",
  "The piles together are a **profile**. The widest isn't the checksum. It's `strlen`, the tiny function that counts a text. Nobody had it on the list.",
];

const PILES = [
  { name: "strlen", share: 44 },
  { name: "checksum", share: 37 },
  { name: "clean", share: 8 },
  { name: "others", share: 11 },
];
/** The order in which the film's first samples land. */
const FIRST = [0, 1, 0, 3, 1, 0];
const WIDTH = 4.2;

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  tl.set(".pile", { scaleX: 0, transformOrigin: "left center" }).addLabel("s0");
  for (const i of [0, 1, 0, 2, 0, 1, 3]) tl.to(`.now${i}`, { opacity: 1, duration: 0.05 }).to(`.now${i}`, { opacity: 0, duration: 0.05 }, ">0.12");
  tl.addLabel("s1");
  const seen = [0, 0, 0, 0];
  for (const i of FIRST) {
    seen[i] += 1;
    tl.to(`.now${i}`, { opacity: 1, duration: 0.1 }, ">0.15").to(`.pile${i}`, { scaleX: (seen[i] * 3) / PILES[i].share, duration: 0.2 }).to(`.now${i}`, { opacity: 0, duration: 0.1 });
  }
  tl.addLabel("s2").to(".pile", { scaleX: 1, duration: 1.8, ease: "none" });
  tl.addLabel("s3").to(".share", on).to(".widest", on, ">0.3");
};

/** Lesson film: samples pile up behind the function that was running, until the piles show where the time goes. */
export function LookAgain({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 184" label="Four functions, each with a pile of samples that grows to the right.">
      {PILES.map(({ name, share }, i) => {
        const y = 10 + i * 42;
        return (
          <g key={name}>
            <rect x="8" y={y} width="324" height="36" rx="8" className="fill-surface-2" />
            <rect x="8" y={y} width="324" height="36" rx="8" fill="none" strokeWidth="3" className={`now${i} stroke-accent opacity-0`} />
            <rect x="98" y={y + 7} width={share * WIDTH} height="22" rx="4" className={`pile pile${i} fill-accent`} />
            {i === 0 && <rect x="98" y={y + 7} width={share * WIDTH} height="22" rx="4" className="widest fill-danger opacity-0" />}
            <Txt x={18} y={y + 23} bold>
              {name}
            </Txt>
            <Txt x={104 + share * WIDTH} y={y + 23} bold name="share opacity-0">
              {`${share} %`}
            </Txt>
          </g>
        );
      })}
    </Film>
  );
}
