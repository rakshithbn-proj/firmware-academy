import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { TwoOrders } from "./lock-order";
import { OnTheSameCore } from "./lock-same";
import { OneAtATime } from "./lock-two";

export const lockScenes: Record<string, ComponentType<SceneProps>> = {
  "lock-two": OneAtATime,
  "lock-same": OnTheSameCore,
  "lock-order": TwoOrders,
};
