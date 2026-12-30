import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { HowBad } from "./check-bad";
import { NobodySees } from "./check-hidden";
import { WhereTheLetterComesFrom } from "./check-letter";
import { LostSentence } from "./check-lost";
import { HowOften } from "./check-often";

export const checkScenes: Record<string, ComponentType<SceneProps>> = {
  "check-letter": WhereTheLetterComesFrom,
  "check-bad": HowBad,
  "check-hidden": NobodySees,
  "check-often": HowOften,
  "check-lost": LostSentence,
};
