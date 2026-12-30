import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { LookAgain } from "./slow-sample";
import { NotWorking } from "./slow-wait";
import { WhatYouWin } from "./slow-win";

export const slowScenes: Record<string, ComponentType<SceneProps>> = {
  "slow-sample": LookAgain,
  "slow-win": WhatYouWin,
  "slow-wait": NotWorking,
};
