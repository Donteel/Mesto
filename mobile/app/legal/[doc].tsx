import { useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  LEGAL_UPDATED,
  legalDocs,
  legalLabels,
} from "@/features/legal/content";
import { useApp } from "~/app-state";
import { shortDate } from "~/dates";
import { SectionTitle } from "~/parts";
import { Stack } from "~/stack";
import { Text } from "~/ui";

/** The same text as on the site, from the same file. */
export default function Legal() {
  const insets = useSafeAreaInsets();
  const { locale } = useApp();
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const t = legalDocs[doc === "privacy" ? "privacy" : "terms"][locale];
  return (
    <ScrollView
      contentContainerStyle={{
        gap: 26,
        padding: 16,
        paddingBottom: insets.bottom + 24,
      }}
    >
      <Stack.Screen options={{ title: t.title }} />
      <View style={{ gap: 10 }}>
        <Text size={13} tone="soft">
          {`${legalLabels[locale].updated}: ${shortDate(LEGAL_UPDATED)}`}
        </Text>
        <Text selectable style={{ lineHeight: 24 }}>
          {t.intro}
        </Text>
      </View>
      {t.sections.map((section) => (
        <View key={section.title} style={{ gap: 10 }}>
          <SectionTitle title={section.title} />
          {section.body.map((text) => (
            <Text key={text} selectable style={{ lineHeight: 24 }}>
              {text}
            </Text>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}
