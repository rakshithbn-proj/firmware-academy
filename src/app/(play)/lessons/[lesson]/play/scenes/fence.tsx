import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { JobNumbers } from "./fence-count";
import { BellFirst } from "./fence-early";
import { HowBigAReset } from "./fence-reset";
import { StartsAgain } from "./fence-wrap";

export const fenceScenes: Record<string, ComponentType<SceneProps>> = {
  "fence-count": JobNumbers,
  "fence-early": BellFirst,
  "fence-reset": HowBigAReset,
  "fence-wrap": StartsAgain,
};
