import { router } from "expo-router";

export type Shot = {
  /** Path of the photo, or of the video's cover. */
  path: string;
  video?: string;
  caption?: string;
};

let shots: Shot[] = [];
export const openedShots = () => shots;

/** Photos go to the viewer in memory: an address could not hold them. */
export function openShots(next: Shot[], index: number) {
  shots = next;
  router.push({ pathname: "/photos", params: { index } });
}
