import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { BehindAnEqual } from "./alarm-equal";
import { HeldBack } from "./alarm-masked";
import { MoveTheAlarm } from "./alarm-slider";

export const alarmScenes: Record<string, ComponentType<SceneProps>> = {
  "alarm-masked": HeldBack,
  "alarm-slider": MoveTheAlarm,
  "alarm-equal": BehindAnEqual,
};
