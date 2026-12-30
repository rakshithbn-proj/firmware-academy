import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";
import { Dot, Key, WorldMap } from "./worlds-map";

const CAPTIONS = [
  "A normal request: \"write your answer to `0x80001000`\". That's in normal memory. The service writes it there, and Linux finds it.",
  "Now somebody has broken into Linux. The next request looks just the same, but it says `0xFE000000`. That's **where the key is**.",
  "Linux isn't allowed to write there. But the service is. It does what it was asked, and writes its answer **over its own key**.",
  "The hardware saw nothing wrong: the service may write to secure memory. So the service itself has to **check every request** before it does what Linux says.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  tl.addLabel("s0").to(".r1", on).to(".r1", { x: 94, duration: 0.8 }, ">0.2").to(".out", on).to(".out", { x: -176, y: 100, duration: 0.8 }).to(".answer", on).to(".out", off);
  tl.addLabel("s1").to(".r1, .answer", off).to(".r2", on).to(".r2", { x: 94, duration: 0.8 }, ">0.4");
  tl.addLabel("s2").to(".bad", on).to(".bad", { y: 86, duration: 0.8 }).to(".key", off).to(".bad", off, "<").to(".over", on);
  tl.addLabel("s3").to(".check", on);
};

/** Lesson film: the service writes wherever Linux tells it to, even over its own key. */
export function AskedToHurtItself({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 200" label="Linux sends the secure service a request with an address. Normal memory and secure memory are below.">
      <WorldMap />
      <Key name="key" />
      {["0x80001000", "0xFE000000"].map((addr, i) => (
        <g key={addr} className={`r${i + 1} opacity-0`}>
          <rect x="20" y="62" width="112" height="28" rx="7" className={i ? "fill-danger" : "fill-accent"} />
          <Txt x={76} y={81} mid mono bold size={14} name="fill-bg">
            {addr}
          </Txt>
        </g>
      ))}
      <Dot x={258} y={62} name="out fill-accent" />
      <Dot x={300} y={62} name="bad fill-danger" />
      <Txt x={82} y={170} mid name="answer fill-accent opacity-0" bold size={14}>
        answer
      </Txt>
      <Txt x={258} y={157} mid name="over fill-danger opacity-0" bold size={14}>
        answer
      </Txt>
      <Txt x={258} y={178} mid name="over fill-danger opacity-0">
        the key is gone
      </Txt>
      <Txt x={258} y={102} mid name="check fill-danger opacity-0" bold>
        nobody checked
      </Txt>
    </Film>
  );
}
