import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { AddressJump } from "./address-jump";
import { AddressSlider } from "./address-slider";
import { airspeedScenes } from "./airspeed";
import { alarmScenes } from "./alarm";
import { armScenes } from "./arm";
import { batteryScenes } from "./battery";
import { brakeScenes } from "./brake";
import { brightScenes } from "./bright";
import { cameraScenes } from "./camera";
import { checkScenes } from "./check";
import { doorbellScenes } from "./doorbell";
import { fanScenes } from "./fan";
import { fenceScenes } from "./fence";
import { fieldScenes } from "./field";
import { flagScenes } from "./flag";
import { gainScenes } from "./gain";
import { heatScenes } from "./heat";
import { jerkScenes } from "./jerk";
import { landScenes } from "./land";
import { lateScenes } from "./late";
import { linkScenes } from "./link";
import { lockScenes } from "./lock";
import { layoutScenes } from "./memory-layout";
import { mmioScenes } from "./mmio";
import { mouseScenes } from "./mouse";
import { noteScenes } from "./note";
import { oopsScenes } from "./oops";
import { packetScenes } from "./packet";
import { pedalScenes } from "./pedal";
import { priorityScenes } from "./priority";
import { pumpScenes } from "./pump";
import { raceScenes } from "./race";
import { redScenes } from "./red";
import { removeScenes } from "./remove";
import { reportScenes } from "./report";
import { ringScenes } from "./ring";
import { roofScenes } from "./roof";
import { sharingScenes } from "./sharing";
import { slotScenes } from "./slot";
import { slowScenes } from "./slow";
import { staleScenes } from "./stale";
import { stormScenes } from "./storm";
import { storyScenes } from "./story";
import { tickScenes } from "./tick";
import { touchScenes } from "./touch";
import { ubScenes } from "./ub";
import { updateScenes } from "./update";
import { voteScenes } from "./vote";
import { wakeScenes } from "./wake";
import { warningScenes } from "./warning";
import { warpScenes } from "./warp";
import { wheelScenes } from "./wheel";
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
  ...wakeScenes,
  ...warpScenes,
  ...redScenes,
  ...roofScenes,
  ...mouseScenes,
  ...fenceScenes,
  ...jerkScenes,
  ...reportScenes,
  ...slotScenes,
  ...airspeedScenes,
  ...armScenes,
  ...brakeScenes,
  ...wheelScenes,
  ...warningScenes,
  ...checkScenes,
  ...voteScenes,
  ...pedalScenes,
  ...fieldScenes,
  ...landScenes,
  ...updateScenes,
  ...batteryScenes,
  ...linkScenes,
  ...tickScenes,
  ...heatScenes,
  ...lateScenes,
  ...storyScenes,
};
