import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { WhatMakesItFaster } from "./pedal-faster";
import { ThreeSmallChanges } from "./pedal-later";
import { JustMissed } from "./pedal-missed";
import { BeforeTheBoxes } from "./pedal-wish";

export const pedalScenes: Record<string, ComponentType<SceneProps>> = {
  "pedal-wish": BeforeTheBoxes,
  "pedal-missed": JustMissed,
  "pedal-faster": WhatMakesItFaster,
  "pedal-later": ThreeSmallChanges,
};
