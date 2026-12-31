import { busy } from "@/lib/play/roof-model";
import { Pick } from "./pick";

const KERNELS: [number, string, string][] = [
  [2 / 12, "0.17", "Our loop. The memory works flat out, and the calculating part does nothing for almost **99 %** of the time."],
  [1, "1", "Six times more calculating per byte. Still, the memory decides."],
  [12.54, "12.5", "Here **both** are busy all the time. That's the balance of this GPU. Below it memory decides, above it calculating does."],
  [50, "50", "Now it's the other way round. The calculating part is full, and the memory has time to spare. Here, faster instructions would help."],
];

const percent = (n: number) => `${n < 10 ? n.toFixed(1) : Math.round(n)} %`;

/** FLOPs per byte against how busy the calculating part and the memory are. */
export function WhoWaits() {
  return (
    <Pick
      id="roof"
      cols="grid-cols-4"
      options={KERNELS.map(([flops, label, says]) => {
        const b = busy(flops);
        return {
          label,
          says,
          rows: [
            { name: "Calculating busy", value: percent(b.calculate), tone: b.calculate > 99 ? "good" : undefined },
            { name: "Memory busy", value: percent(b.memory), tone: b.memory > 99 ? "good" : undefined },
          ],
        };
      })}
    />
  );
}
