import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { CounterGoesBack } from "./stale-count";
import { ThrowItAway } from "./stale-invalidate";
import { OldAnswer } from "./stale-read";

export const staleScenes: Record<string, ComponentType<SceneProps>> = {
  "stale-read": OldAnswer,
  "stale-invalidate": ThrowItAway,
  "stale-count": CounterGoesBack,
};
