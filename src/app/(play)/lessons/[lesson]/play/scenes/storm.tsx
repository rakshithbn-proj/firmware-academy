import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { AsksUntilAnswered } from "./storm-normal";
import { NobodyCleared } from "./storm-overrun";

export const stormScenes: Record<string, ComponentType<SceneProps>> = {
  "storm-normal": AsksUntilAnswered,
  "storm-overrun": NobodyCleared,
};
