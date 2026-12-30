import type { ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView } from "react-native";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** A form that stays above the keyboard. */
export function FormScreen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const header = useHeaderHeight();
  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={header}
      style={{ flex: 1 }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          gap: 16,
          padding: 20,
          paddingBottom: insets.bottom + 24,
        }}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
