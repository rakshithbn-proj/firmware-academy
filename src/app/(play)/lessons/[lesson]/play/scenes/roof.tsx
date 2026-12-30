import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { WhoWaits } from "./roof-ask";
import { LongWayIn } from "./roof-copy";
import { TwoTimes } from "./roof-two";

export const roofScenes: Record<string, ComponentType<SceneProps>> = {
  "roof-two": TwoTimes,
  "roof-ask": WhoWaits,
  "roof-copy": LongWayIn,
};
