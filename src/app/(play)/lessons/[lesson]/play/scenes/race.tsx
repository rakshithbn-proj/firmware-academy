import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { Schedule } from "./race-schedule";
import { WidenWindow } from "./race-window";

export const raceScenes: Record<string, ComponentType<SceneProps>> = {
  "race-schedule": Schedule,
  "race-window": WidenWindow,
};
