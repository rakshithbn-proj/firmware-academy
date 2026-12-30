import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { HowManyFit } from "./warp-fit";
import { WhoGoesWhere } from "./warp-split";
import { AllInStep } from "./warp-step";
import { OneWaits } from "./warp-wait";

export const warpScenes: Record<string, ComponentType<SceneProps>> = {
  "warp-step": AllInStep,
  "warp-split": WhoGoesWhere,
  "warp-wait": OneWaits,
  "warp-fit": HowManyFit,
};
