import { GestureHandlerRefContext } from "expo-router/js-stack";
import { useContext, useMemo } from "react";
import { ScrollView, type ScrollViewProps } from "react-native";
import {
  Gesture,
  GestureDetector,
  type GestureType,
} from "react-native-gesture-handler";

/**
 * A sideways row: a move that starts on it never swipes the page back.
 * The relation goes through a gesture object: the library's own ScrollView
 * hands the `blocksHandlers` ref to native code as it is, with the whole React
 * tree behind it, and the phone runs out of memory.
 */
export function SideScroll(props: ScrollViewProps) {
  const swipeBack = useContext(GestureHandlerRefContext);
  const gesture = useMemo(() => {
    const native = Gesture.Native();
    return swipeBack
      ? native.blocksExternalGesture(
          swipeBack as unknown as React.RefObject<GestureType | undefined>,
        )
      : native;
  }, [swipeBack]);
  return (
    <GestureDetector gesture={gesture}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        {...props}
      />
    </GestureDetector>
  );
}
