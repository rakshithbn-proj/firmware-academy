import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { AddressJump } from "./address-jump";
import { AddressSlider } from "./address-slider";
import { layoutScenes } from "./memory-layout";
import { mmioScenes } from "./mmio";
import { ubScenes } from "./ub";

/** Every film and activity a lesson script can name. */
export const scenes: Record<string, ComponentType<SceneProps>> = {
  "address-jump": AddressJump,
  "address-slider": AddressSlider,
  ...ubScenes,
  ...mmioScenes,
  ...layoutScenes,
};
