import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { AskAgainLater } from "./fan-later";
import { WhoCallsProbe } from "./fan-match";
import { LoadedAndSilent } from "./fan-silent";

export const fanScenes: Record<string, ComponentType<SceneProps>> = {
  "fan-match": WhoCallsProbe,
  "fan-silent": LoadedAndSilent,
  "fan-later": AskAgainLater,
};
