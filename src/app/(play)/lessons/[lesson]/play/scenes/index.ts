import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { AddressJump } from "./address-jump";
import { AddressSlider } from "./address-slider";
import { alarmScenes } from "./alarm";
import { brightScenes } from "./bright";
import { cameraScenes } from "./camera";
import { doorbellScenes } from "./doorbell";
import { fanScenes } from "./fan";
import { flagScenes } from "./flag";
import { gainScenes } from "./gain";
import { lockScenes } from "./lock";
import { layoutScenes } from "./memory-layout";
import { mmioScenes } from "./mmio";
import { noteScenes } from "./note";
import { oopsScenes } from "./oops";
import { packetScenes } from "./packet";
import { priorityScenes } from "./priority";
import { pumpScenes } from "./pump";
import { raceScenes } from "./race";
import { removeScenes } from "./remove";
import { ringScenes } from "./ring";
import { sharingScenes } from "./sharing";
import { slowScenes } from "./slow";
import { staleScenes } from "./stale";
import { stormScenes } from "./storm";
import { touchScenes } from "./touch";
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
  ...pumpScenes,
  ...gainScenes,
  ...noteScenes,
  ...slowScenes,
  ...fanScenes,
  ...removeScenes,
  ...touchScenes,
  ...packetScenes,
  ...cameraScenes,
  ...lockScenes,
  ...oopsScenes,
};
