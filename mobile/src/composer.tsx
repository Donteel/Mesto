import { StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { chatMessages } from "@/features/messages/messages";
import { useApp } from "./app-state";
import { alpha, useTheme } from "./theme";
import { fonts, Icon, isRTL, Tap } from "./ui";

export function Composer({
  text,
  onChange,
  onSend,
  busy,
}: {
  text: string;
  onChange: (text: string) => void;
  onSend: () => void;
  busy: boolean;
}) {
  const { colors } = useTheme();
  const { locale } = useApp();
  const insets = useSafeAreaInsets();
  const t = chatMessages[locale];
  const disabled = busy || !text.trim();
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: insets.bottom + 8,
        },
      ]}
    >
      <TextInput
        value={text}
        onChangeText={onChange}
        multiline
        maxLength={2000}
        placeholder={t.placeholder}
        accessibilityLabel={t.text}
        placeholderTextColor={alpha(colors.foreground, 0.6)}
        cursorColor={colors.primary}
        testID="message"
        style={[
          styles.input,
          {
            backgroundColor: colors.muted,
            color: colors.foreground,
            textAlign: isRTL() ? "right" : "left",
          },
        ]}
      />
      <Tap
        onPress={onSend}
        disabled={disabled}
        accessibilityLabel={t.send}
        testID="send"
        style={[styles.send, { backgroundColor: colors.primary }]}
      >
        <Icon name="send" color={colors.primaryForeground} />
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: "flex-end",
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  input: {
    borderRadius: 22,
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    maxHeight: 140,
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  send: {
    alignItems: "center",
    borderRadius: 23,
    height: 46,
    justifyContent: "center",
    width: 46,
  },
});
