import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { WhoMaySleep } from "./touch-sleep";
import { StillAsking } from "./touch-storm";
import { SplitInTwo } from "./touch-thread";

export const touchScenes: Record<string, ComponentType<SceneProps>> = {
  "touch-sleep": WhoMaySleep,
  "touch-thread": SplitInTwo,
  "touch-storm": StillAsking,
};
