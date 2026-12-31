import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { WayOfTheAirspeed } from "./speed-age";
import { EnoughPerPeriod } from "./speed-enough";
import { OneWriteMissed } from "./speed-missed";
import { EveryoneAWindow } from "./speed-windows";

export const airspeedScenes: Record<string, ComponentType<SceneProps>> = {
  "speed-windows": EveryoneAWindow,
  "speed-enough": EnoughPerPeriod,
  "speed-age": WayOfTheAirspeed,
  "speed-missed": OneWriteMissed,
};
