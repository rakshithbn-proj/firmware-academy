import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { HowFarApart } from "./red-apart";
import { OneBank } from "./red-banks";
import { NearerPlace } from "./red-near";
import { WholeSectors } from "./red-sector";

export const redScenes: Record<string, ComponentType<SceneProps>> = {
  "red-sector": WholeSectors,
  "red-apart": HowFarApart,
  "red-near": NearerPlace,
  "red-banks": OneBank,
};
