import { Txt } from "./draw";

/** Two cores side by side, each with room for the line in its cache. 340 wide, 150 high. */
export function Cores() {
  return [0, 1].map((core) => (
    <g key={core}>
      <rect x={8 + core * 168} y="8" width="156" height="142" rx="10" strokeWidth="2" className="fill-surface-2 stroke-border" />
      <Txt x={20 + core * 168} y={30} bold size={14}>
        Core {core}
      </Txt>
      <Txt x={20 + core * 168} y={48} name="fill-muted">
        {core ? "Thread B adds to b" : "Thread A adds to a"}
      </Txt>
      <rect x={20 + core * 168} y="84" width="132" height="54" rx="8" fill="none" strokeWidth="2" strokeDasharray="5 4" className="stroke-muted" />
    </g>
  ));
}

/** One cache line with two things in it. Its home is core 0; a film moves it by 168 to core 1. */
export function CacheLine({ name, left, right }: { name: string; left: string; right: string }) {
  return (
    <g className={name}>
      <rect x="20" y="84" width="132" height="54" rx="8" strokeWidth="2" className="fill-surface stroke-accent" />
      <path d="M86 84 v54" strokeWidth="2" className="stroke-accent" />
      <Txt x={53} y={116} mid mono bold size={15}>
        {left}
      </Txt>
      <Txt x={119} y={116} mid mono bold size={15}>
        {right}
      </Txt>
    </g>
  );
}
