import { GestureHandlerRefContext } from "expo-router/js-stack";
import { useContext } from "react";
import type { ScrollViewProps } from "react-native";
import { LegacyScrollView } from "react-native-gesture-handler";

/** A sideways row: a move that starts on it never swipes the page back. */
export function SideScroll(props: ScrollViewProps) {
  const swipeBack = useContext(GestureHandlerRefContext);
  return (
    <LegacyScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      {...props}
      blocksHandlers={swipeBack ?? undefined}
    />
  );
}
