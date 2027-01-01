import type { PanGestureHandlerProps } from "react-native-gesture-handler";

/**
 * When a move becomes the swipe back: sideways, towards the way back, before
 * it goes up or down. Stands in for the navigator's own file (metro.config.js):
 * that one names the limits the old way, the gesture library of today skips
 * such names, and then every move, a scroll down too, takes hold of the page.
 */
export function gestureActivationCriteria({
  direction,
}: {
  direction: "ltr" | "rtl";
}): PanGestureHandlerProps {
  const back = direction === "rtl" ? -1 : 1;
  return {
    activeOffsetX: 10 * back,
    failOffsetX: -10 * back,
    failOffsetY: [-15, 15],
  };
}
