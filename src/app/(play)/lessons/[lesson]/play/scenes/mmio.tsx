import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { TapToLook } from "./mmio-look";
import { ShortReset } from "./mmio-reset";

export const mmioScenes: Record<string, ComponentType<SceneProps>> = {
  "tap-to-look": TapToLook,
  "short-reset": ShortReset,
};
