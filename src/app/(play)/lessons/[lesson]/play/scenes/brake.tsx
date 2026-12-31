import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { WhatIsEnough } from "./brake-enough";
import { FromTwoSides } from "./brake-sides";
import { TwiceTheSame } from "./brake-twice";

export const brakeScenes: Record<string, ComponentType<SceneProps>> = {
  "brake-sides": FromTwoSides,
  "brake-enough": WhatIsEnough,
  "brake-twice": TwiceTheSame,
};
