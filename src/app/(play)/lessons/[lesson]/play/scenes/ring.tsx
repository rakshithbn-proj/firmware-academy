import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { FreedTooEarly } from "./ring-early";
import { RunTheRing } from "./ring-run";
import { TwoHandlers } from "./ring-two";

export const ringScenes: Record<string, ComponentType<SceneProps>> = {
  "ring-run": RunTheRing,
  "ring-early": FreedTooEarly,
  "ring-two": TwoHandlers,
};
