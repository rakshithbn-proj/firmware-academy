import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { FiveInARow } from "./vote-count";
import { AverageOrMiddle } from "./vote-middle";
import { TwoSpikes } from "./vote-spikes";
import { TwoArentEnough } from "./vote-two";

export const voteScenes: Record<string, ComponentType<SceneProps>> = {
  "vote-two": TwoArentEnough,
  "vote-middle": AverageOrMiddle,
  "vote-count": FiveInARow,
  "vote-spikes": TwoSpikes,
};
