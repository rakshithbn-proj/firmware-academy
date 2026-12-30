import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { LookAtEach } from "./wake-look";
import { WayOfAJob } from "./wake-path";
import { NotReady } from "./wake-ready";
import { FirmwareGone } from "./wake-sleep";

export const wakeScenes: Record<string, ComponentType<SceneProps>> = {
  "wake-path": WayOfAJob,
  "wake-look": LookAtEach,
  "wake-sleep": FirmwareGone,
  "wake-ready": NotReady,
};
