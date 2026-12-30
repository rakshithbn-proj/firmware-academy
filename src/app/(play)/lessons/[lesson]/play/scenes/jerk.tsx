import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { MotorOrDisplay } from "./jerk-first";
import { InterruptsOff } from "./jerk-locked";
import { TicksRoundDown } from "./jerk-ticks";
import { OneAfterTheOther } from "./jerk-turns";

export const jerkScenes: Record<string, ComponentType<SceneProps>> = {
  "jerk-turns": OneAfterTheOther,
  "jerk-first": MotorOrDisplay,
  "jerk-locked": InterruptsOff,
  "jerk-ticks": TicksRoundDown,
};
