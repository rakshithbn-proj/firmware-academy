import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { BeTheCompiler } from "./ub-compiler";

const REVIEW = [
  "`start()` is a small function in the driver. It takes our **job** and returns its **ring**, the GPU queue it should join.",
  "It reads `job->ring`, checks for NULL, and returns `0x2`. Our job joins the right queue.",
  "If there's no job, the check should return an error, `-EINVAL`. A reviewer sees that and **approves** the code.",
  "One day the driver runs out of memory and can't create our job. It calls `start()` with **NULL**.",
  "The check is there for exactly this. But the driver **crashes**. Why?",
];

const CODE: [indent: number, text: string][] = [
  [0, "int start(struct job *job)"],
  [0, "{"],
  [4, "int ring = job->ring;"],
  [4, "if (!job)"],
  [8, "return -EINVAL;"],
  [4, "return ring;"],
  [0, "}"],
];
const LINE = 19; // height of one code line

const review: Build = (tl) => {
  const fade = { duration: 0.3 };
  tl.addLabel("s0").to(".pointer", { opacity: 1 }).to(".job", { opacity: 1 });

  tl.addLabel("s1")
    .to(".cursor", { opacity: 1, ...fade })
    .to(".cursor", { y: 2 * LINE })
    .to(".cursor", { y: 3 * LINE }, "+=0.3")
    .to(".cursor", { y: 5 * LINE }, "+=0.3")
    .to(".value", { opacity: 1, ...fade });

  tl.addLabel("s2").to(".check", { opacity: 1 }).to(".approved", { opacity: 1, ...fade }, "+=0.3");

  tl.addLabel("s3")
    .to(".job, .pointer, .value", { opacity: 0 })
    .to(".cursor", { y: 0 }, "<")
    .to(".null", { opacity: 1 });

  tl.addLabel("s4")
    .to(".check", { opacity: 0.25, duration: 0.25, yoyo: true, repeat: 3 })
    .to(".crash", { opacity: 1, ...fade })
    .to(".crash", { scale: 1.12, transformOrigin: "50% 50%", duration: 0.2, yoyo: true, repeat: 1 });
};

/** `start()` works, passes review, then crashes on a NULL job. */
function JobReview({ beats }: SceneProps) {
  return (
    <Film
      beats={beats}
      captions={REVIEW}
      build={review}
      viewBox="0 0 340 260"
      label="The code of start(), the job pointer, the job it points to, and the result."
    >
      <rect x="8" y="10" width="324" height="150" rx="10" className="fill-surface-2 stroke-border" strokeWidth="2" />
      <rect x="16" y="18" width="216" height={LINE} rx="4" className="cursor fill-accent-soft opacity-0" />
      <g className="fill-text font-mono text-[13px]">
        {CODE.map(([indent, text], i) => (
          <text key={i} x={22 + indent * 7.8} y={32 + i * LINE}>
            {text}
          </text>
        ))}
      </g>
      <rect x="16" y={18 + 3 * LINE} width="216" height={2 * LINE} rx="6" fill="none" strokeWidth="2" className="check stroke-accent opacity-0" />
      <g className="approved opacity-0">
        <rect x="242" y="84" width="82" height="26" rx="6" className="fill-accent" />
        <text x="283" y="102" textAnchor="middle" className="fill-bg text-[13px] font-semibold">
          Approved
        </text>
      </g>

      {/* The pointer, and the job it points to */}
      <text x="50" y="182" textAnchor="middle" className="fill-muted font-mono text-[13px]">
        job
      </text>
      <rect x="8" y="190" width="84" height="54" rx="10" className="fill-surface-2 stroke-border" strokeWidth="2" />
      <g className="pointer opacity-0">
        <circle cx="50" cy="217" r="5" className="fill-accent" />
        <path d="M50 217 H128" strokeWidth="3" className="stroke-accent" />
        <path d="M126 210 L136 217 L126 224 Z" className="fill-accent" />
      </g>
      <g className="job opacity-0">
        <rect x="138" y="176" width="108" height="68" rx="10" className="fill-accent" />
        <g textAnchor="middle" className="fill-bg text-[13px]">
          <text x="192" y="194" className="font-semibold">
            our job
          </text>
          <text x="192" y="214" className="font-mono">
            ring 0x2
          </text>
          <text x="192" y="233" className="font-mono">
            size 0x400
          </text>
        </g>
      </g>
      <g className="null opacity-0">
        <text x="50" y="222" textAnchor="middle" className="fill-danger font-mono text-[15px] font-semibold">
          NULL
        </text>
        <rect x="138" y="176" width="108" height="68" rx="10" fill="none" strokeDasharray="5 4" className="stroke-muted" strokeWidth="2" />
        <text x="192" y="215" textAnchor="middle" className="fill-muted text-[13px]">
          no job
        </text>
      </g>

      <text x="299" y="182" textAnchor="middle" className="fill-muted text-[13px]">
        result
      </text>
      <rect x="266" y="190" width="66" height="54" rx="10" className="fill-surface-2 stroke-border" strokeWidth="2" />
      <text x="299" y="222" textAnchor="middle" className="value fill-accent font-mono text-[15px] font-semibold opacity-0">
        0x2
      </text>
      <text x="299" y="222" textAnchor="middle" className="crash fill-danger text-[15px] font-semibold opacity-0">
        Crash
      </text>
    </Film>
  );
}

const LATE = [
  "`start()` is fixed, so our **job** can run. This driver keeps the job on its **stack**, the memory a function uses while it runs.",
  "It gives the job's address to its **interrupt handler**, the code that runs when the firmware answers. Then it sends the job and waits.",
  "After 100 ms there's still no answer. The function **gives up and returns**, so its stack memory is free again.",
  "Another function runs and puts **its own data** in the same place.",
  "At 130 ms the firmware answers. The handler still has the old address, so it writes **done** there.",
  "Our job is gone, so that hit someone else's data. The crash comes later, in code that did **nothing wrong**.",
];

const late: Build = (tl) => {
  const fade = { duration: 0.3 };
  tl.addLabel("s0").to(".job", { opacity: 1 });

  tl.addLabel("s1")
    .fromTo(".address", { x: -170 }, { x: 0, opacity: 1, duration: 0.9 })
    .to(".points", { opacity: 1, ...fade })
    .fromTo(".sent", { x: -152, y: -74 }, { x: 0, y: 0, opacity: 1, duration: 0.9 });

  tl.addLabel("s2")
    .to(".now", { x: 200, duration: 1.4, ease: "none" })
    .to(".job", { opacity: 0 })
    .to(".free", { opacity: 1, ...fade });

  tl.addLabel("s3").to(".free", { opacity: 0, ...fade }).fromTo(".other", { y: 50 }, { y: 0, opacity: 1, duration: 0.8 });

  tl.addLabel("s4")
    .to(".now", { x: 260, ease: "none" })
    .to(".sent", { opacity: 0, ...fade })
    .to(".answer", { opacity: 1, ...fade }, "<")
    .fromTo(".done", { x: 188 }, { x: 0, opacity: 1, duration: 1 }, "+=0.2");

  tl.addLabel("s5")
    .to(".hurt", { opacity: 1, ...fade })
    .to(".done", { scale: 1.12, transformOrigin: "50% 50%", duration: 0.2, yoyo: true, repeat: 1 });
};

/** The driver stops waiting and reuses the job's memory; the late answer is written there anyway. */
function LateReply({ beats }: SceneProps) {
  return (
    <Film
      beats={beats}
      captions={LATE}
      build={late}
      viewBox="0 0 340 284"
      label="A timeline from 0 to 130 ms, the driver's stack holding the job, the interrupt handler and the firmware."
    >
      {/* Time, to scale: 2 units are 1 ms */}
      <path d="M40 44 H300 M40 37 V51 M240 37 V51 M300 37 V51" className="stroke-muted" strokeWidth="2" />
      <g textAnchor="middle" className="fill-muted text-[12px]">
        <text x="40" y="26">
          0 ms
        </text>
        <text x="240" y="26">
          100 ms
        </text>
        <text x="300" y="26">
          130 ms
        </text>
      </g>
      <circle cx="40" cy="44" r="7" className="now fill-accent" />

      {/* The driver's stack: `other` ends up exactly where the job was */}
      <text x="75" y="80" textAnchor="middle" className="fill-muted text-[13px]">
        driver&apos;s stack
      </text>
      <rect x="8" y="90" width="134" height="180" rx="10" className="fill-surface-2 stroke-border" strokeWidth="2" />
      <rect x="18" y="100" width="114" height="42" rx="6" className="fill-surface stroke-border" strokeWidth="2" />
      <text x="75" y="126" textAnchor="middle" className="fill-muted text-[13px]">
        earlier calls
      </text>
      <rect x="18" y="150" width="114" height="60" rx="6" fill="none" strokeDasharray="5 4" className="stroke-muted" strokeWidth="2" />
      <text x="75" y="185" textAnchor="middle" className="free fill-muted text-[13px] opacity-0">
        free
      </text>
      <g className="job opacity-0">
        <rect x="18" y="150" width="114" height="60" rx="6" className="fill-accent" />
        <text x="75" y="185" textAnchor="middle" className="fill-bg text-[13px] font-semibold">
          our job
        </text>
      </g>
      <g className="other opacity-0">
        <rect x="18" y="150" width="114" height="60" rx="6" className="fill-surface stroke-text" strokeWidth="2" />
        <text x="75" y="169" textAnchor="middle" className="fill-text text-[13px]">
          other data
        </text>
      </g>
      <g className="hurt opacity-0">
        <rect x="18" y="150" width="114" height="60" rx="6" fill="none" className="stroke-danger" strokeWidth="4" />
        <text x="75" y="236" textAnchor="middle" className="fill-danger text-[13px] font-semibold">
          overwritten
        </text>
      </g>

      {/* The driver's interrupt handler keeps the address, even after the job is gone */}
      <rect x="196" y="138" width="136" height="72" rx="10" className="fill-surface-2 stroke-border" strokeWidth="2" />
      <text x="264" y="160" textAnchor="middle" className="fill-text text-[13px] font-semibold">
        interrupt handler
      </text>
      <g className="points opacity-0">
        <path d="M212 188 H142" strokeWidth="2" strokeDasharray="5 4" className="stroke-accent" />
        <path d="M144 181 L134 188 L144 195 Z" className="fill-accent" />
      </g>
      <g className="address opacity-0">
        <rect x="212" y="174" width="104" height="28" rx="6" className="fill-bg stroke-accent" strokeWidth="2" />
        <text x="264" y="192" textAnchor="middle" className="fill-text text-[12px]">
          job&apos;s address
        </text>
      </g>

      <rect x="196" y="232" width="136" height="42" rx="10" className="fill-surface-2 stroke-border" strokeWidth="2" />
      <text x="284" y="258" textAnchor="middle" className="fill-text text-[13px] font-semibold">
        firmware
      </text>
      <g className="sent opacity-0">
        <rect x="206" y="241" width="36" height="24" rx="6" className="fill-accent" />
        <text x="224" y="257" textAnchor="middle" className="fill-bg text-[12px] font-semibold">
          job
        </text>
      </g>
      <g className="answer opacity-0">
        <path d="M264 230 V220" strokeWidth="3" className="stroke-danger" />
        <path d="M257 221 L264 211 L271 221 Z" className="fill-danger" />
      </g>
      <g className="done opacity-0">
        <rect x="51" y="178" width="48" height="24" rx="6" className="fill-danger" />
        <text x="75" y="194" textAnchor="middle" className="fill-bg text-[12px] font-semibold">
          done
        </text>
      </g>
    </Film>
  );
}

export const ubScenes: Record<string, ComponentType<SceneProps>> = {
  "job-review": JobReview,
  "be-the-compiler": BeTheCompiler,
  "late-reply": LateReply,
};
