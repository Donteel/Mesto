import {
  CardStyleInterpolators,
  Stack,
  TransitionSpecs,
  type StackNavigationOptions,
} from "expo-router/js-stack";
import { fonts } from "./fonts";
import type { Colors } from "./colors";

/**
 * Android's own navigator cannot let a page follow the finger, so here the
 * pages are moved by the app. The iPhone has it built in: see stack.ios.tsx.
 */
export { Stack };

export const screenOptions = (colors: Colors): StackNavigationOptions => ({
  cardOverlayEnabled: true,
  cardShadowEnabled: true,
  cardStyle: { backgroundColor: colors.background, flex: 1 },
  cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
  gestureDirection: "horizontal",
  gestureEnabled: true,
  // The swipe starts anywhere on the page (swipe-start.ts), so a quick move
  // from the middle has to be enough to finish it.
  gestureVelocityImpact: 0.6,
  headerShadowVisible: false,
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.foreground,
  headerTitleStyle: { fontFamily: fonts.semibold, fontSize: 18 },
  title: "",
  transitionSpec: {
    open: TransitionSpecs.TransitionIOSSpec,
    close: TransitionSpecs.TransitionIOSSpec,
  },
});

/**
 * Photos on the whole screen: sideways moves turn the photos there, a move up
 * or down puts them away, with the page in sight behind them.
 */
export const photosOptions: StackNavigationOptions = {
  cardOverlayEnabled: false,
  cardShadowEnabled: false,
  cardStyle: { backgroundColor: "transparent", flex: 1 },
  cardStyleInterpolator: CardStyleInterpolators.forFadeFromCenter,
  gestureEnabled: false,
  headerShown: false,
  presentation: "transparentModal",
};

/** A step that has to be finished first. */
export const lockedOptions: StackNavigationOptions = {
  gestureEnabled: false,
  headerLeft: () => null,
};
