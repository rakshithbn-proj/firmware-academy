import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { Deadlock } from "./priority-deadlock";
import { LendPriority } from "./priority-lend";
import { BeTheScheduler } from "./priority-schedule";

export const priorityScenes: Record<string, ComponentType<SceneProps>> = {
  "priority-schedule": BeTheScheduler,
  "priority-lend": LendPriority,
  "priority-deadlock": Deadlock,
};
