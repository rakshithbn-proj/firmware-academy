import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { AskFirst } from "./field-ask";
import { FortyFiveMinutes } from "./field-minutes";
import { FollowOneValue } from "./field-value";
import { WhatGoesWrong } from "./field-wrong";

export const fieldScenes: Record<string, ComponentType<SceneProps>> = {
  "field-minutes": FortyFiveMinutes,
  "field-ask": AskFirst,
  "field-value": FollowOneValue,
  "field-wrong": WhatGoesWrong,
};
