import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { AskTheGate } from "./camera-ask";
import { PastTheEnd } from "./camera-end";
import { TheGate } from "./camera-gate";
import { SecondPicture } from "./camera-second";

export const cameraScenes: Record<string, ComponentType<SceneProps>> = {
  "camera-gate": TheGate,
  "camera-ask": AskTheGate,
  "camera-second": SecondPicture,
  "camera-end": PastTheEnd,
};
