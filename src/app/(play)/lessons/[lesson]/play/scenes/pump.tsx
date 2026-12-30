import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { FindTheGap } from "./pump-gap";
import { HalveTheChanges } from "./pump-halves";
import { PassedByLuck } from "./pump-luck";
import { OnePass } from "./pump-pass";
import { ThePrint } from "./pump-print";

export const pumpScenes: Record<string, ComponentType<SceneProps>> = {
  "pump-pass": OnePass,
  "pump-print": ThePrint,
  "pump-gap": FindTheGap,
  "pump-halves": HalveTheChanges,
  "pump-luck": PassedByLuck,
};
