import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "Linux starts on the board. It can't see the fan controller: hardware inside a chip doesn't report by itself. So the **device tree** lists it, with a name and an address.",
  "Your driver is loaded. It brings a list of the **names** it can handle. Here it's just one.",
  "Linux compares the two names. They're **the same**.",
  "So Linux calls your `probe` and hands it this fan. Probe sets it up, and the fan turns.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".tree", ON, ">0.2");
  tl.addLabel("s1").to(".driver", ON);
  tl.addLabel("s2").to(".same", ON, ">0.2").to(".equal", ON);
  tl.addLabel("s3").to(".call", ON).to(".probe", ON, ">0.2").to(".waiting", OFF, ">0.3").to(".turns", ON);
};

/** Lesson film: the device tree's name and the driver's name are the same, so Linux calls probe. */
export function WhoCallsProbe({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 226" label="The device tree on the left, the driver on the right, each with a name. Below, probe and the fan.">
      <TreeAndDriver tree="acme,fan" />
      <Txt x={170} y={90} mid bold size={18} name="equal fill-accent opacity-0">
        =
      </Txt>
      <Arrow x={170} y={122} dy={28} name="call opacity-0" tone="stroke-accent" />
      <Box x={96} y={156} w={148} name="probe opacity-0" tone="accent" mono>
        probe(fan)
      </Box>
      <Txt x={170} y={214} mid bold name="waiting fill-muted">
        The fan stands still
      </Txt>
      <Txt x={170} y={214} mid bold size={15} name="turns fill-accent opacity-0">
        The fan turns
      </Txt>
    </Film>
  );
}

/** The device tree's entry and the driver's list, each with its name. A film shows them and marks the names. */
export function TreeAndDriver({ tree }: { tree: string }) {
  return (
    <g>
      <g className="tree opacity-0">
        <Txt x={82} y={22} mid bold>
          Device tree
        </Txt>
        <rect x="8" y="30" width="148" height="84" rx="10" strokeWidth="2" className="fill-surface-2 stroke-muted" />
        <Txt x={82} y={52} mid name="fill-muted" size={12}>
          at 0x40010000
        </Txt>
        <Txt x={82} y={90} mid mono bold size={tree.length > 8 ? 13 : 15}>
          {tree}
        </Txt>
      </g>
      <g className="driver opacity-0">
        <Txt x={258} y={22} mid bold>
          Your driver
        </Txt>
        <rect x="184" y="30" width="148" height="84" rx="10" strokeWidth="2" className="fill-surface-2 stroke-muted" />
        <Txt x={258} y={52} mid name="fill-muted" size={12}>
          can handle:
        </Txt>
        <Txt x={258} y={90} mid mono bold size={tree.length > 8 ? 13 : 15}>
          acme,fan
        </Txt>
      </g>
      <g className="same opacity-0">
        {[16, 192].map((x) => (
          <rect key={x} x={x} y="70" width="132" height="32" rx="6" strokeWidth="3" fill="none" className="edge stroke-accent" />
        ))}
      </g>
    </g>
  );
}
