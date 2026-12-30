import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { WatchItGuess } from "./bright-guess";
import { GuessAndGo } from "./bright-pipeline";

export const brightScenes: Record<string, ComponentType<SceneProps>> = {
  "bright-pipeline": GuessAndGo,
  "bright-guess": WatchItGuess,
};
