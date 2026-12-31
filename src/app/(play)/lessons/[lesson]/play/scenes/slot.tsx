import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { ThreeMeasurements } from "./slot-runs";
import { SharedMemory } from "./slot-shared";
import { Timetable } from "./slot-table";

export const slotScenes: Record<string, ComponentType<SceneProps>> = {
  "slot-table": Timetable,
  "slot-runs": ThreeMeasurements,
  "slot-shared": SharedMemory,
};
