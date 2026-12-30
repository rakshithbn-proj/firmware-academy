import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { HandItOver } from "./packet-map";
import { NotThereYet } from "./packet-old";
import { TakeItBack } from "./packet-sync";
import { WhoseBuffer } from "./packet-turns";

export const packetScenes: Record<string, ComponentType<SceneProps>> = {
  "packet-old": NotThereYet,
  "packet-map": HandItOver,
  "packet-turns": WhoseBuffer,
  "packet-sync": TakeItBack,
};
