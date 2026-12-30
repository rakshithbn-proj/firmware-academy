import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { LineBounces } from "./sharing-bounce";
import { MoveTheCounter } from "./sharing-place";
import { StopFlag } from "./sharing-stop";

export const sharingScenes: Record<string, ComponentType<SceneProps>> = {
  "sharing-bounce": LineBounces,
  "sharing-place": MoveTheCounter,
  "sharing-stop": StopFlag,
};
