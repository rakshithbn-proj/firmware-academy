import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { TooLate } from "./note-late";
import { NotThere } from "./note-pointer";

export const noteScenes: Record<string, ComponentType<SceneProps>> = {
  "note-pointer": NotThere,
  "note-late": TooLate,
};
