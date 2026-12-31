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
  // Phones with gesture navigation keep the outermost 24-30 points for their
  // own way back, so the strip reaches well past them.
  gestureResponseDistance: 120,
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

/** Photos on the whole screen: sideways moves turn the photos there. */
export const photosOptions: StackNavigationOptions = {
  cardStyleInterpolator: CardStyleInterpolators.forFadeFromCenter,
  gestureEnabled: false,
  headerShown: false,
};

/** A step that has to be finished first. */
export const lockedOptions: StackNavigationOptions = {
  gestureEnabled: false,
  headerLeft: () => null,
};
