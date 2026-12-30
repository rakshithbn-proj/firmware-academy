import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { NearlyAlways } from "./arm-late";
import { NotInMemory } from "./arm-memory";
import { WhoGoesFirst } from "./arm-order";
import { KernelGivesWay } from "./arm-rt";

export const armScenes: Record<string, ComponentType<SceneProps>> = {
  "arm-late": NearlyAlways,
  "arm-rt": KernelGivesWay,
  "arm-order": WhoGoesFirst,
  "arm-memory": NotInMemory,
};
