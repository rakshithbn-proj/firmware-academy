import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { OneAntenna } from "./land-antenna";
import { CleverPart } from "./land-clever";
import { WhoNotices } from "./land-notice";
import { HowOftenGone } from "./land-often";
import { AndThen } from "./land-then";

export const landScenes: Record<string, ComponentType<SceneProps>> = {
  "land-notice": WhoNotices,
  "land-then": AndThen,
  "land-often": HowOftenGone,
  "land-clever": CleverPart,
  "land-antenna": OneAntenna,
};
