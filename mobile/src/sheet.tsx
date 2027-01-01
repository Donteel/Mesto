import { useEffect, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useApp } from "./app-state";
import { strings } from "./strings";
import { useTheme } from "./theme";
import { IconButton, Text } from "./ui";

/**
 * Comes up from the bottom over the screen it belongs to. The cross, a pull
 * down by the top, a tap outside and the phone's back close it.
 */
export function Sheet({
  open,
  title,
  bar,
  scroll = true,
  onClose,
  children,
}: {
  open: boolean;
  title?: string;
  /** Stays under the content while it scrolls. */
  bar?: ReactNode;
  /** False for content that scrolls by itself. */
  scroll?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const t = strings[useApp().locale];
  const pulled = useSharedValue(0);
  useEffect(() => {
    if (open) pulled.set(0);
  }, [open, pulled]);
  const pull = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((event) => pulled.set(Math.max(0, event.translationY)))
    .onEnd((event) => {
      if (event.translationY > 90 || event.velocityY > 700)
        scheduleOnRN(onClose);
      else pulled.set(withTiming(0));
    });
  const moved = useAnimatedStyle(() => ({
    transform: [{ translateY: pulled.get() }],
  }));
  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {/* A window of its own: gestures do not reach it from the app's root. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior="padding" style={styles.screen}>
          <Pressable
            accessibilityLabel={t.close}
            onPress={onClose}
            style={[StyleSheet.absoluteFill, styles.shade]}
          />
          <Animated.View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surface,
                paddingBottom: insets.bottom + 16,
              },
              moved,
            ]}
          >
            <GestureDetector gesture={pull}>
              <View testID="sheet-head" style={styles.head}>
                <Text
                  size={19}
                  weight="semibold"
                  accessibilityRole={title ? "header" : undefined}
                  style={{ flex: 1 }}
                >
                  {title}
                </Text>
                <IconButton
                  name="close"
                  title={t.close}
                  testID="sheet-close"
                  onPress={onClose}
                />
              </View>
            </GestureDetector>
            {scroll ? (
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ gap: 14 }}
              >
                {children}
              </ScrollView>
            ) : (
              children
            )}
            {bar && <View style={styles.bar}>{bar}</View>}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bar: { gap: 10, paddingTop: 14 },
  head: {
    alignItems: "center",
    flexDirection: "row",
    marginEnd: -8,
    paddingBottom: 6,
  },
  screen: { flex: 1, justifyContent: "flex-end" },
  shade: { backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: {
    borderTopEndRadius: 24,
    borderTopStartRadius: 24,
    maxHeight: "86%",
    padding: 16,
    paddingTop: 8,
  },
});
