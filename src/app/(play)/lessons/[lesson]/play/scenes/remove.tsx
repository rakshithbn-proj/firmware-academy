import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { StillOpen } from "./remove-open";
import { RemoveTheDriver } from "./remove-order";
import { TakeAndGiveBack } from "./remove-pile";

export const removeScenes: Record<string, ComponentType<SceneProps>> = {
  "remove-pile": TakeAndGiveBack,
  "remove-order": RemoveTheDriver,
  "remove-open": StillOpen,
};
