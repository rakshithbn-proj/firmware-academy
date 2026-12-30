import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { AddressJump } from "./address-jump";
import { AddressSlider } from "./address-slider";
import { alarmScenes } from "./alarm";
import { brightScenes } from "./bright";
import { doorbellScenes } from "./doorbell";
import { flagScenes } from "./flag";
import { layoutScenes } from "./memory-layout";
import { mmioScenes } from "./mmio";
import { priorityScenes } from "./priority";
import { raceScenes } from "./race";
import { ringScenes } from "./ring";
import { sharingScenes } from "./sharing";
import { staleScenes } from "./stale";
import { stormScenes } from "./storm";
import { ubScenes } from "./ub";
import { worldsScenes } from "./worlds";

/** Every film and activity a lesson script can name. */
export const scenes: Record<string, ComponentType<SceneProps>> = {
  "address-jump": AddressJump,
  "address-slider": AddressSlider,
  ...ubScenes,
  ...mmioScenes,
  ...layoutScenes,
  ...flagScenes,
  ...ringScenes,
  ...doorbellScenes,
  ...priorityScenes,
  ...raceScenes,
  ...brightScenes,
  ...staleScenes,
  ...sharingScenes,
  ...alarmScenes,
  ...stormScenes,
  ...worldsScenes,
};
