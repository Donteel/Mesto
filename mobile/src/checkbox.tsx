import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { consentMessages } from "@/features/consent/messages";
import { useApp } from "./app-state";
import { useTheme } from "./theme";
import { Icon, Text } from "./ui";

function Checkbox({
  value,
  onChange,
  label,
  children,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  label: string;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      onPress={() => onChange(!value)}
      style={{ flexDirection: "row", gap: 12, paddingVertical: 6 }}
    >
      <View
        style={{
          alignItems: "center",
          backgroundColor: value ? colors.primary : colors.surface,
          borderColor: value ? colors.primary : colors.foreground,
          borderRadius: 7,
          borderWidth: 1.5,
          height: 24,
          justifyContent: "center",
          width: 24,
        }}
      >
        {value && (
          <Icon name="check" size={18} color={colors.primaryForeground} />
        )}
      </View>
      <Text style={{ flex: 1 }}>{children}</Text>
    </Pressable>
  );
}

/** Consent to the rules, and a separate wish for letters: both start empty. */
export function ConsentBoxes({
  terms,
  marketing,
  onTerms,
  onMarketing,
}: {
  terms: boolean;
  marketing: boolean;
  onTerms: (value: boolean) => void;
  onMarketing: (value: boolean) => void;
}) {
  const { locale } = useApp();
  const router = useRouter();
  const t = consentMessages[locale];
  return (
    <View style={{ gap: 6 }}>
      <Checkbox
        value={terms}
        onChange={onTerms}
        label={`${t.termsBefore}${t.termsLink}${t.and}${t.privacyLink}`}
      >
        {t.termsBefore}
        <Text
          tone="primary"
          accessibilityRole="link"
          onPress={() => router.push("/legal/terms")}
        >
          {t.termsLink}
        </Text>
        {t.and}
        <Text
          tone="primary"
          accessibilityRole="link"
          onPress={() => router.push("/legal/privacy")}
        >
          {t.privacyLink}
        </Text>
      </Checkbox>
      <Checkbox value={marketing} onChange={onMarketing} label={t.marketing}>
        {t.marketing}
      </Checkbox>
    </View>
  );
}
