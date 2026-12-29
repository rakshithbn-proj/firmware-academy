import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";

const CAPTIONS = [
  "Our **image** starts at `0x40001000`. The firmware sends that to the driver as **four bytes**, lowest first.",
  "The driver **joins them** back together, highest first, and finds the image.",
  "This worked in every test. Then a customer opened a **bigger scene**, and our image landed higher up, at `0x80001000`.",
  "Same code, new bytes. The driver **joins them** again.",
  "It looks far **outside the GPU's memory**. The screen stays black.",
  "The end is right: `80001000`. So where did all those **Fs** come from?",
];

const build: Build = (tl) => {
  /** Four bytes leave the image, line up at the driver and become an address. */
  const send = (n: 1 | 2, y: number) => {
    tl.fromTo(
      `.bytes${n} > g`,
      { x: 236, y, opacity: 0 },
      { x: (i) => 10 + i * 34, y: 122, opacity: 1, duration: 1, stagger: 0.25 },
    );
  };
  const join = (n: 1 | 2) => {
    // Highest byte first: the row turns round, then becomes one number.
    tl.to(`.bytes${n} > g`, { x: (i) => 10 + (3 - i) * 34, duration: 0.8 })
      .to(`.bytes${n}`, { opacity: 0, duration: 0.3 }, "+=0.4")
      .to(`.address${n}`, { opacity: 1, duration: 0.3 }, "<");
  };

  tl.addLabel("s0").from(".image", { opacity: 0 });
  send(1, 180);

  tl.addLabel("s1");
  join(1);
  tl.fromTo(".look1", { strokeDashoffset: 1 }, { strokeDashoffset: 0, opacity: 1 })
    .to(".image", { scale: 1.12, transformOrigin: "50% 50%", duration: 0.25, yoyo: true, repeat: 1 })
    .to(".good", { opacity: 1, duration: 0.3 }, "<");

  tl.addLabel("s2")
    .to(".address1, .look1, .good", { opacity: 0, duration: 0.3 })
    .to(".image", { y: -62, duration: 1.4 });

  tl.addLabel("s3");
  send(2, 118);
  join(2);

  tl.addLabel("s4")
    .fromTo(".look2", { strokeDashoffset: 1 }, { strokeDashoffset: 0, opacity: 1, ease: "power3.in" })
    .to(".bad", { opacity: 1, duration: 0.3 });

  tl.addLabel("s5")
    .to(".fs", { opacity: 0.25, duration: 0.3, yoyo: true, repeat: 5 });
};

/** Lesson 1's film: bytes travel from the GPU to the driver, which joins them into an address. */
export function AddressJump({ beats }: SceneProps) {
  return (
    <Film
      beats={beats}
      captions={CAPTIONS}
      build={build}
      viewBox="0 0 340 290"
      label="Four bytes travel from an image in GPU memory to the driver, which joins them into an address."
    >
      {/* GPU memory, to scale: 60 units are 1 GB, and the image starts at 1 GB, then at 2 GB */}
      <text x="282" y="22" textAnchor="middle" className="fill-muted text-[13px]">
        GPU memory
      </text>
      <rect x="246" y="32" width="72" height="240" rx="10" className="fill-surface-2 stroke-border" strokeWidth="2" />
      <line x1="246" x2="318" y1="152" y2="152" strokeDasharray="5 4" className="stroke-muted" strokeWidth="2" />
      <text x="240" y="44" textAnchor="end" className="fill-muted text-[12px]">
        4 GB
      </text>
      <text x="240" y="140" textAnchor="end" className="fill-muted text-[12px]">
        2 GB
      </text>
      <text x="240" y="272" textAnchor="end" className="fill-muted text-[12px]">
        0
      </text>
      <g className="image">
        <rect x="254" y="178" width="56" height="34" rx="6" className="fill-accent" />
        <text x="282" y="200" textAnchor="middle" className="fill-bg text-[13px] font-semibold">
          image
        </text>
      </g>

      {/* Driver */}
      <rect x="10" y="170" width="136" height="50" rx="10" className="fill-surface-2 stroke-border" strokeWidth="2" />
      <text x="78" y="200" textAnchor="middle" className="fill-text text-[15px] font-semibold">
        Driver
      </text>

      <Look n={1} d="M146 195 H250" />
      <Look n={2} d="M78 104 V-10" />
      <Bytes n={1} values={["00", "10", "00", "40"]} />
      <Bytes n={2} values={["00", "10", "00", "80"]} />

      <g className="font-mono text-[15px] font-semibold">
        <text x="10" y="148" className="address1 fill-accent opacity-0">
          0x40001000
        </text>
        <text x="10" y="148" className="address2 fill-danger opacity-0">
          0x<tspan className="fs">FFFFFFFF</tspan>80001000
        </text>
      </g>
      <text x="10" y="244" className="good fill-accent text-[14px] font-semibold opacity-0">
        Found it
      </text>
      <text x="10" y="244" className="bad fill-danger text-[14px] font-semibold opacity-0">
        Nothing there
      </text>
    </Film>
  );
}

function Look({ n, d }: { n: 1 | 2; d: string }) {
  return (
    <path
      d={d}
      pathLength={1}
      strokeDasharray={1}
      fill="none"
      strokeWidth="3"
      className={`look${n} opacity-0 ${n === 1 ? "stroke-accent" : "stroke-danger"}`}
    />
  );
}

function Bytes({ n, values }: { n: 1 | 2; values: string[] }) {
  return (
    <g className={`bytes${n}`}>
      {values.map((v, i) => (
        <g key={i} className="opacity-0">
          <rect width="30" height="30" rx="6" strokeWidth="2" className={`fill-bg ${i === 3 && n === 2 ? "stroke-danger" : "stroke-accent"}`} />
          <text x="15" y="20" textAnchor="middle" className="fill-text font-mono text-[14px] font-semibold">
            {v}
          </text>
        </g>
      ))}
    </g>
  );
}
