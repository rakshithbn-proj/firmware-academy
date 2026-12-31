import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { DoesntFit } from "./tick-fit";
import { WholeTicksWrongTenth } from "./tick-radar";
import { BiggerSteps } from "./tick-steps";
import { HowWrong } from "./tick-wrong";

export const tickScenes: Record<string, ComponentType<SceneProps>> = {
  "tick-fit": DoesntFit,
  "tick-steps": BiggerSteps,
  "tick-wrong": HowWrong,
  "tick-radar": WholeTicksWrongTenth,
};
