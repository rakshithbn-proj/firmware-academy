import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { FlagOrder } from "./flag-order";
import { FlagRace } from "./flag-race";

export const flagScenes: Record<string, ComponentType<SceneProps>> = {
  "flag-race": FlagRace,
  "flag-order": FlagOrder,
};
