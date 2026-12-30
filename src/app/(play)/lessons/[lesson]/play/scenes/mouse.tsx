import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { OneQueue } from "./mouse-line";
import { OwnQueue } from "./mouse-priority";
import { NeverATurn } from "./mouse-starve";
import { WhereToStop } from "./mouse-stop";

export const mouseScenes: Record<string, ComponentType<SceneProps>> = {
  "mouse-line": OneQueue,
  "mouse-priority": OwnQueue,
  "mouse-stop": WhereToStop,
  "mouse-starve": NeverATurn,
};
