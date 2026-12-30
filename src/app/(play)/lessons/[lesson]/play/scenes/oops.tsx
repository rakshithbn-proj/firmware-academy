import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { TheFirstOne } from "./oops-first";
import { WhatHappened } from "./oops-path";

export const oopsScenes: Record<string, ComponentType<SceneProps>> = {
  "oops-path": WhatHappened,
  "oops-first": TheFirstOne,
};
