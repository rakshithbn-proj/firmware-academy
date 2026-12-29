import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { CacheCopies } from "./doorbell-copies";
import { EarlyDoorbell } from "./doorbell-early";

export const doorbellScenes: Record<string, ComponentType<SceneProps>> = {
  "doorbell-early": EarlyDoorbell,
  "doorbell-copies": CacheCopies,
};
