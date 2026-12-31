import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { EightAtATime } from "./link-eight";
import { FillItUp } from "./link-fill";
import { HowFull } from "./link-full";
import { WhyAQueue } from "./link-queue";

export const linkScenes: Record<string, ComponentType<SceneProps>> = {
  "link-full": HowFull,
  "link-queue": WhyAQueue,
  "link-fill": FillItUp,
  "link-eight": EightAtATime,
};
