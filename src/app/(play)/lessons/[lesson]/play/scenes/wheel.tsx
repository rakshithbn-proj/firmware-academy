import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { HowManyBad } from "./wheel-checks";
import { HeaterNextDoor } from "./wheel-heater";
import { WhichLetter } from "./wheel-letter";
import { ThreeQuestions } from "./wheel-questions";
import { FiftyMilliseconds } from "./wheel-time";

export const wheelScenes: Record<string, ComponentType<SceneProps>> = {
  "wheel-questions": ThreeQuestions,
  "wheel-letter": WhichLetter,
  "wheel-time": FiftyMilliseconds,
  "wheel-checks": HowManyBad,
  "wheel-heater": HeaterNextDoor,
};
