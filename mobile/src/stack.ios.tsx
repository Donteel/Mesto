import { Stack } from "expo-router";
import type { ComponentProps } from "react";
import { fonts } from "./fonts";
import type { Colors } from "./colors";

/** The iPhone's own navigator, with its own swipe back. */
export { Stack };

type Options = Extract<
  ComponentProps<typeof Stack>["screenOptions"],
  { headerShown?: boolean }
>;

export const screenOptions = (colors: Colors): Options => ({
  contentStyle: { backgroundColor: colors.background },
  headerBackButtonDisplayMode: "minimal",
  headerShadowVisible: false,
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.foreground,
  headerTitleStyle: { fontFamily: fonts.semibold, fontSize: 18 },
  title: "",
});

export const photosOptions: Options = {
  animation: "fade",
  contentStyle: { backgroundColor: "transparent" },
  headerShown: false,
  presentation: "transparentModal",
};

export const lockedOptions: Options = {
  gestureEnabled: false,
  headerBackVisible: false,
};
