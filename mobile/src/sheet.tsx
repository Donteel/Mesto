import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "./app-state";
import { strings } from "./strings";
import { useTheme } from "./theme";
import { Text } from "./ui";

/** Comes up from the bottom over the screen it belongs to. */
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
  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable
          accessibilityLabel={strings[useApp().locale].close}
          onPress={onClose}
          style={{ backgroundColor: "rgba(0,0,0,0.45)", flex: 1 }}
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              paddingBottom: insets.bottom + 16,
            },
          ]}
        >
          {title && (
            <Text
              size={19}
              weight="semibold"
              accessibilityRole="header"
              style={{ paddingBottom: 12 }}
            >
              {title}
            </Text>
          )}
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
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bar: { gap: 10, paddingTop: 14 },
  sheet: {
    borderTopEndRadius: 24,
    borderTopStartRadius: 24,
    maxHeight: "86%",
    padding: 16,
  },
});
