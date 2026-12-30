import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { AskedToHurtItself } from "./worlds-deputy";
import { UpThroughTheLevels } from "./worlds-levels";
import { TwoKindsOfMemory } from "./worlds-memory";
import { ChangedAfterCheck } from "./worlds-race";

export const worldsScenes: Record<string, ComponentType<SceneProps>> = {
  "worlds-levels": UpThroughTheLevels,
  "worlds-memory": TwoKindsOfMemory,
  "worlds-deputy": AskedToHurtItself,
  "worlds-race": ChangedAfterCheck,
};
