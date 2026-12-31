import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { AlarmFor500 } from "./late-alarm";
import { DriverRemoved } from "./late-removed";
import { FourTools } from "./late-tools";
import { WhereItRuns } from "./late-where";

export const lateScenes: Record<string, ComponentType<SceneProps>> = {
  "late-alarm": AlarmFor500,
  "late-where": WhereItRuns,
  "late-tools": FourTools,
  "late-removed": DriverRemoved,
};
