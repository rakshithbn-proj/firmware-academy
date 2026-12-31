import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { TwoPlaces } from "./update-places";
import { PullThePlug } from "./update-plug";
import { SilentDevice } from "./update-silent";

export const updateScenes: Record<string, ComponentType<SceneProps>> = {
  "update-places": TwoPlaces,
  "update-plug": PullThePlug,
  "update-silent": SilentDevice,
};
