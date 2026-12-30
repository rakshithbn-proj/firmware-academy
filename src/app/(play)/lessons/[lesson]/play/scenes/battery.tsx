import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { HowDeep } from "./battery-deep";
import { HowOftenAwake } from "./battery-often";
import { ForgottenResistor } from "./battery-resistor";
import { OneSecond } from "./battery-second";

export const batteryScenes: Record<string, ComponentType<SceneProps>> = {
  "battery-second": OneSecond,
  "battery-often": HowOftenAwake,
  "battery-deep": HowDeep,
  "battery-resistor": ForgottenResistor,
};
