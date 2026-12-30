import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { TheForgottenInterrupt } from "./report-can";
import { WhoIsInTime } from "./report-order";
import { AllAtOnce } from "./report-start";

export const reportScenes: Record<string, ComponentType<SceneProps>> = {
  "report-start": AllAtOnce,
  "report-order": WhoIsInTime,
  "report-can": TheForgottenInterrupt,
};
