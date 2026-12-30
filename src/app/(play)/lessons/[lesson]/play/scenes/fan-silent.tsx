import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";
import { TreeAndDriver } from "./fan-match";

const CAPTIONS = [
  "Now our board. Somebody wrote `acme,fan-v2` into its device tree, because the chip is a newer one. Your driver still says `acme,fan`.",
  "Linux compares letter by letter. The names are **not the same**. So it leaves the two alone.",
  "Probe is **not called**. And there's **no error**: for Linux, this is normal. There's a device without a driver, and a driver without a device.",
];

const build: Build = (tl) => {
  tl.set(".tree, .driver", { opacity: 1 }).addLabel("s0").to(".v2", ON, ">0.3");
  tl.addLabel("s1").to(".differ", ON, ">0.2");
  tl.addLabel("s2").to(".no-probe", ON).to(".v2", OFF).to(".silent", ON);
};

/** Lesson film: two names that differ by three letters, and nothing happens. */
export function LoadedAndSilent({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 226" label="The device tree says acme,fan-v2, the driver says acme,fan, and probe isn't called.">
      <TreeAndDriver tree="acme,fan-v2" />
      <g className="v2 opacity-0">
        <rect x="16" y="70" width="132" height="32" rx="6" strokeWidth="3" fill="none" className="stroke-danger" />
      </g>
      <Txt x={170} y={92} mid bold size={18} name="differ fill-danger opacity-0">
        ≠
      </Txt>
      <Box x={96} y={148} w={148} name="no-probe opacity-0" tone="empty" mono>
        probe
      </Box>
      <Txt x={170} y={208} mid bold size={15} name="silent fill-danger opacity-0">
        Not called, and no error
      </Txt>
    </Film>
  );
}
