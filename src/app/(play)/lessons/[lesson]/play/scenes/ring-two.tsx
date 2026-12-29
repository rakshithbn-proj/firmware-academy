import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";

const on = { opacity: 1, duration: 0.3 };
const off = { opacity: 0, duration: 0.3 };
const SLOT = 84; // from one slot to the next
const ROW = 26; // from one step to the next

const LOST = [
  "The worker is safe now, so look at the **adding** side. Our handler adds a job in three steps: **look** which slot is next, **fill** it, then **move** `head` to the next slot.",
  "The ring is empty, and job `0xA6` arrives. Our handler does step 1. It looks, and slot 1 is next. It hasn't filled it yet.",
  "Right now a **more urgent** handler interrupts ours. It does all three steps. It sees slot 1 too, fills it with `0xA7`, and moves `head` to slot 2.",
  "Our handler carries on with step 2. It doesn't look again. It still goes for slot 1, and writes `0xA6` **over** `0xA7`.",
  "`0xA7` is **lost**, with no error. Our handler looked, then the ring changed, and it trusted its **old look**.",
];

const buildLost: Build = (tl) => {
  tl.addLabel("s0").from(".ours .row", { opacity: 0, stagger: 0.4 });

  tl.addLabel("s1").to(".ours .at", on).to(".ours .v0", on);

  tl.addLabel("s2").to(".ours .paused", on).to(".urgent", on);
  tl.to(".urgent .at", on).to(".urgent .v0", on);
  tl.to(".urgent .at", { y: ROW, duration: 0.3 }).to(".free1", off).to(".a7, .wait1, .edge1, .urgent .v1", on, "<");
  tl.to(".urgent .at", { y: ROW * 2, duration: 0.3 }).to(".head", { x: SLOT * 2 }).to(".urgent .v2", on, "<");

  tl.addLabel("s3").to(".urgent, .ours .paused", off).to(".ours .at", { y: ROW });
  tl.to(".a7", { y: 22, opacity: 0 }, ">0.3").to(".a6at1, .ours .v1", on, "<0.2");

  tl.addLabel("s4").to(".ours .at", { y: ROW * 2 }).to(".ours .v2", on).to(".verdict", on);
};

/** Our handler looks, a more urgent one takes the same slot, and ours writes over it. */
export function LostUpdate({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={LOST} build={buildLost} viewBox="0 0 340 252" label="The ring's four slots with head under the next one, and the three steps of two handlers.">
      <Ring from={1} />
      <Handler name="ours" title="Our handler" x={8} steps={[["1 look", "slot 1"], ["2 fill", "0xA6"], ["3 move head", "slot 2"]]} />
      <Handler name="urgent" title="Urgent one" x={174} steps={[["1 look", "slot 1"], ["2 fill", "0xA7"], ["3 move head", "slot 2"]]} />
      <text x="8" y="242" className="verdict fill-danger text-[15px] font-semibold opacity-0">
        0xA7 is lost
      </text>
    </Film>
  );
}

const CLAIM = [
  "Here's the way out: move `head` **before** you fill. That **claims** the slot. From then on, nobody else picks it.",
  "Our handler looks: slot 1. The urgent one interrupts at the same bad moment. It claims slot 1, fills it with `0xA7`, and returns.",
  "Now ours tries to claim slot 1. It uses **compare-and-swap**: move `head` on, but **only if it still says slot 1**. It says slot 2, so the claim **fails**.",
  "Nothing was overwritten. Our handler just **looks again**. Slot 2 is next, and this time the claim works. `head` moves on to slot 3.",
  "Slot 2 is ours, so filling it is safe. Both jobs are **kept**.",
];

const buildClaim: Build = (tl) => {
  tl.addLabel("s0").from(".ours .row", { opacity: 0, stagger: 0.4 });

  tl.addLabel("s1").to(".ours .at, .ours .v0", on).to(".ours .paused, .urgent", on, ">0.2");
  tl.to(".urgent .at, .urgent .v0", on);
  tl.to(".urgent .at", { y: ROW, duration: 0.3 }).to(".head", { x: SLOT * 2 }).to(".urgent .v1", on, "<");
  tl.to(".urgent .at", { y: ROW * 2, duration: 0.3 }).to(".free1", off).to(".a7, .wait1, .edge1, .urgent .v2", on, "<");

  tl.addLabel("s2").to(".urgent, .ours .paused", off).to(".ours .at", { y: ROW }).to(".fails", on);

  tl.addLabel("s3").to(".fails, .ours .v0", off).to(".ours .at", { y: 0 }).to(".again", on);
  tl.to(".ours .at", { y: ROW }, ">0.3").to(".head", { x: SLOT * 3 }).to(".free2", off, "<").to(".mine, .ours .v1", on, "<");

  tl.addLabel("s4").to(".ours .at", { y: ROW * 2 }).to(".mine", off).to(".a6at2, .wait2, .edge2, .ours .v2", on, "<").to(".verdict", on);
};

/** The same bad moment, but both handlers claim a slot before they fill it. */
export function ClaimFirst({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CLAIM} build={buildClaim} viewBox="0 0 340 252" label="The same ring and two handlers. Each one now claims its slot before it fills it.">
      <Ring from={1} />
      <text x={8 + SLOT * 2 + 36} y="53" textAnchor="middle" className="mine fill-accent text-[13px] font-semibold opacity-0">
        claimed
      </text>
      <Handler name="ours" title="Our handler" x={8} steps={[["1 look", "slot 1"], ["2 claim", "slot 2"], ["3 fill", "0xA6"]]}>
        <text x="150" y="154" textAnchor="end" className="again fill-text text-[13px] font-semibold opacity-0">
          slot 2
        </text>
        <text x="150" y="180" textAnchor="end" className="fails fill-danger text-[13px] font-semibold opacity-0">
          fails
        </text>
      </Handler>
      <Handler name="urgent" title="Urgent one" x={174} steps={[["1 look", "slot 1"], ["2 claim", "slot 1"], ["3 fill", "0xA7"]]} />
      <text x="8" y="242" className="verdict fill-accent text-[15px] font-semibold opacity-0">
        Both jobs are kept
      </text>
    </Film>
  );
}

/** Four free slots, with `head` standing under the next one. */
function Ring({ from }: { from: number }) {
  return (
    <>
      {[0, 1, 2, 3].map((slot) => {
        const x = 8 + slot * SLOT;
        const mid = x + 36;
        return (
          <g key={slot} textAnchor="middle">
            <text x={mid} y="18" className="fill-muted text-[13px]">
              slot {slot}
            </text>
            <rect x={x} y="25" width="72" height="46" rx="8" fill="none" strokeWidth="2" strokeDasharray="5 4" className="stroke-muted" />
            <rect x={x} y="25" width="72" height="46" rx="8" strokeWidth="2" className={`edge${slot} fill-surface-2 stroke-accent opacity-0`} />
            <text x={mid} y="53" className={`free${slot} fill-text text-[13px]`}>
              free
            </text>
            <text x={mid} y="64" className={`wait${slot} fill-text text-[13px] opacity-0`}>
              waiting
            </text>
            <Job x={mid} name={`a6at${slot}`} text="0xA6" />
          </g>
        );
      })}
      <Job x={8 + SLOT + 36} name="a7" text="0xA7" />
      {/* Drawn under slot 0; GSAP and the start transform move it by whole slots. */}
      <g className="head" transform={`translate(${from * SLOT} 0)`}>
        <path d="M44 76l7 9h-14z" className="fill-accent" />
        <text x="44" y="99" textAnchor="middle" className="fill-text font-mono text-[13px] font-semibold">
          head
        </text>
      </g>
    </>
  );
}

function Job({ x, name, text }: { x: number; name: string; text: string }) {
  return (
    <text x={x} y="46" textAnchor="middle" className={`${name} fill-text font-mono text-[15px] font-semibold opacity-0`}>
      {text}
    </text>
  );
}

type HandlerProps = { name: string; title: string; x: number; steps: [string, string][]; children?: React.ReactNode };

/** One handler's three steps. `at` marks the step it's on, and `v0` to `v2` are what each step gave. */
function Handler({ name, title, x, steps, children }: HandlerProps) {
  return (
    <g className={`${name} ${name === "urgent" ? "opacity-0" : ""}`}>
      <g transform={`translate(${x} 0)`}>
        <rect y="110" width="158" height="112" rx="10" strokeWidth="2" className={`fill-surface-2 ${name === "urgent" ? "stroke-accent" : "stroke-border"}`} />
        <text x="8" y="130" className="fill-text text-[13px] font-semibold">
          {title}
        </text>
        <text x="150" y="130" textAnchor="end" className="paused fill-text text-[13px] opacity-0">
          paused
        </text>
        <rect x="4" y="138" width="150" height="24" rx="6" strokeWidth="2" className="at fill-accent-soft stroke-accent opacity-0" />
        {steps.map(([step, value], i) => (
          <g key={step} className="row">
            <text x="10" y={154 + i * ROW} className="fill-text text-[13px]">
              {step}
            </text>
            <text x="150" y={154 + i * ROW} textAnchor="end" className={`v${i} fill-text text-[13px] font-semibold opacity-0`}>
              {value}
            </text>
          </g>
        ))}
        {children}
      </g>
    </g>
  );
}
