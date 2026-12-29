import { useImperativeHandle, type Ref } from "react";

/** Lets the player's Next and Back walk through a screen's own steps. Returns false when there are none left. */
export type Beats = { move: (by: 1 | -1) => boolean };

/** What every film and activity in scenes/ receives. */
export type SceneProps = { beats: Ref<Beats> };

export function useBeats(ref: Ref<Beats>, at: number, count: number, show: (to: number) => void) {
  useImperativeHandle(ref, () => ({
    move: (by) => {
      const to = at + by;
      if (to < 0 || to >= count) return false;
      show(to);
      return true;
    },
  }));
}
