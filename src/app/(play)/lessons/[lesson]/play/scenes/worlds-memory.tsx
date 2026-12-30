import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";
import { Dot, Key, WorldMap } from "./worlds-map";

const CAPTIONS = [
  "The memory is split too. The secret key lies in **secure memory**, at `0xFE000000`. Linux works in normal memory.",
  "Say Linux tries to read the key. Every access carries a mark that says which world it comes from. The hardware in front of the memory sees \"normal\" and **refuses**.",
  "The secure service reads the same address. Its mark says \"secure\", so it gets the key.",
  "The service can use normal memory as well. It has to, or it couldn't leave its answer for Linux. So the service can reach **both** sides.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  tl.addLabel("s0").from(".key", { opacity: 0 });
  tl.addLabel("s1").to(".try", on).to(".try", { x: 150, y: 30, duration: 0.8 }).to(".no", on).to(".try", { x: 128, y: 24, duration: 0.2 });
  tl.addLabel("s2").to(".try, .no", off).to(".get", on).to(".get", { y: 38, duration: 0.8 }).to(".yes", on);
  tl.addLabel("s3").to(".get, .yes", off).to(".out", on).to(".out", { x: -176, y: 38, duration: 0.8 }).to(".answer", on);
};

/** Lesson film: the hardware refuses Linux at a secure address, and lets the service through to both kinds of memory. */
export function TwoKindsOfMemory({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 200" label="Linux and the secure service on top. Normal memory and secure memory below, with the secret key in secure memory.">
      <WorldMap />
      <Key name="key" />
      <Txt x={82} y={170} mid name="answer fill-accent opacity-0" bold size={14}>
        answer
      </Txt>
      <Dot x={82} y={62} name="try fill-danger" />
      <Dot x={258} y={62} name="get fill-accent" />
      <Dot x={258} y={62} name="out fill-accent" />
      <Txt x={258} y={90} mid name="no fill-danger opacity-0" bold size={15}>
        refused
      </Txt>
      <Txt x={274} y={90} name="yes fill-accent opacity-0" bold size={15}>
        allowed
      </Txt>
    </Film>
  );
}
