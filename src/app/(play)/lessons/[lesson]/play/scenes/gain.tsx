import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { TheNeighbour } from "./gain-neighbour";
import { PaintTheStack } from "./gain-paint";
import { NobodyWritesIt } from "./gain-search";
import { TheOtherSide } from "./gain-stack";

export const gainScenes: Record<string, ComponentType<SceneProps>> = {
  "gain-search": NobodyWritesIt,
  "gain-neighbour": TheNeighbour,
  "gain-stack": TheOtherSide,
  "gain-paint": PaintTheStack,
};
