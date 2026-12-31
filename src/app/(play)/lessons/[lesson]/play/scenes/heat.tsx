import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { InBetween } from "./heat-between";
import { EightBits } from "./heat-bits";
import { OneBit } from "./heat-one";

export const heatScenes: Record<string, ComponentType<SceneProps>> = {
  "heat-bits": EightBits,
  "heat-one": OneBit,
  "heat-between": InBetween,
};
