import type { ComponentType } from "react";
import type { SceneProps } from "../beats";
import { SentenceToTest } from "./warning-chain";
import { EachByItself } from "./warning-each";
import { FourthTest } from "./warning-fourth";
import { GreyLine } from "./warning-grey";

export const warningScenes: Record<string, ComponentType<SceneProps>> = {
  "warning-chain": SentenceToTest,
  "warning-fourth": FourthTest,
  "warning-each": EachByItself,
  "warning-grey": GreyLine,
};
