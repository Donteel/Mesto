import { useEffect, useSyncExternalStore } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "./theme";
import { Icon, Text } from "./ui";

type Message = { text: string; failed: boolean };
let current: Message | null = null;
const listeners = new Set<() => void>();
const put = (next: Message | null) => {
  current = next;
  listeners.forEach((listener) => listener());
};

/** A short answer over any screen: «Изменения сохранены». */
export function toast(text: string, failed = false) {
  put({ text, failed });
  AccessibilityInfo.announceForAccessibility(text);
}

export function Toaster() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const message = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => put(null), message.failed ? 6000 : 3000);
    return () => clearTimeout(timer);
  }, [message]);
  if (!message) return null;
  return (
    <View
      pointerEvents="none"
      style={[styles.place, { bottom: insets.bottom + 84 }]}
    >
      <View style={[styles.box, { backgroundColor: colors.foreground }]}>
        <Icon
          name={message.failed ? "info" : "check"}
          size={18}
          color={colors.background}
        />
        <Text size={14} style={{ color: colors.background, flexShrink: 1 }}>
          {message.text}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    borderRadius: 12,
    elevation: 6,
    flexDirection: "row",
    gap: 8,
    maxWidth: "100%",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  place: {
    alignItems: "center",
    left: 16,
    position: "absolute",
    right: 16,
  },
});
