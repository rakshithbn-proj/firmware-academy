import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { AboutAMistake } from "./story-mistake";
import { EmptySheet } from "./story-notes";
import { FourParts } from "./story-parts";
import { VagueOrReal } from "./story-real";

export const storyScenes: Record<string, ComponentType<SceneProps>> = {
  "story-notes": EmptySheet,
  "story-parts": FourParts,
  "story-real": VagueOrReal,
  "story-mistake": AboutAMistake,
};
