import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";

const CAPTIONS = [
  "The request lies in **normal memory**, where Linux wrote it. The service reads `len`: it's `0x1000`. The new check says yes.",
  "The phone has several cores, so Linux keeps running on another one. **Right now**, it writes a new `len` into the same request.",
  "The service carries on, and reads `len` again to do the work. Now it gets the giant number. It writes far past the end.",
  "The check wasn't wrong. It checked **one** number, and the service used **another**.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  tl.addLabel("s0").to(".look1", on).to(".look1", { x: 60, y: -52, duration: 0.7 }).to(".checked", on).to(".look1", off, "<");
  tl.addLabel("s1").to(".writes", on).to(".new", on).to(".new", { y: 52, duration: 0.7 }).to(".good", off).to(".evil", on).to(".new", off, "<");
  tl.addLabel("s2").to(".writes", off).to(".look2", on).to(".look2", { x: 60, y: -52, duration: 0.7 }).to(".used", on).to(".look2", off, "<");
  tl.addLabel("s3").to(".differ", on);
};

/** Lesson film: Linux changes the request between the service's check and its use. */
export function ChangedAfterCheck({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="Linux on one core and the secure service on another. The request with len is in normal memory below them.">
      <rect x="8" y="8" width="120" height="82" rx="10" strokeWidth="2" className="fill-surface-2 stroke-muted" />
      <Txt x={20} y={30} bold size={14}>
        Linux
      </Txt>
      <Txt x={20} y={52} name="writes fill-danger opacity-0">
        changes len
      </Txt>
      <rect x="140" y="8" width="192" height="82" rx="10" strokeWidth="2" className="fill-surface stroke-accent" />
      <Txt x={152} y={30} bold size={14}>
        Secure service
      </Txt>
      <Txt x={152} y={54} name="checked fill-accent opacity-0">
        checked: 0x1000
      </Txt>
      <Txt x={152} y={76} name="used fill-danger opacity-0">
        used: 0xFFFF...F000
      </Txt>
      <rect x="8" y="122" width="324" height="50" rx="10" strokeWidth="2" className="fill-surface-2 stroke-muted" />
      <Txt x={20} y={152} name="fill-muted">
        Request
      </Txt>
      <Txt x={90} y={152} mono bold size={14} name="good">
        len = 0x1000
      </Txt>
      <Txt x={90} y={152} mono bold size={14} name="evil fill-danger opacity-0">
        len = 0xFFFFFFFFFFFFF000
      </Txt>
      {["look1", "look2"].map((n, i) => (
        <circle key={n} cx="150" cy="118" r="8" className={`${n} opacity-0 ${i ? "fill-danger" : "fill-accent"}`} />
      ))}
      <circle cx="68" cy="82" r="8" className="new fill-danger opacity-0" />
      <Txt x={8} y={196} name="differ fill-danger opacity-0" bold size={15}>
        Checked one, used another
      </Txt>
    </Film>
  );
}
