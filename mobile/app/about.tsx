import Constants from "expo-constants";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { aboutCopy, officialProfiles } from "@/features/about/content";
import { useApp } from "~/app-state";
import { openLink } from "~/links";
import { ListCard, Row, SectionTitle } from "~/parts";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { Logo, Text } from "~/ui";

export default function About() {
  const insets = useSafeAreaInsets();
  const { locale } = useApp();
  const t = aboutCopy[locale];
  const parts = [
    [t.clientsTitle, t.clients],
    [t.mastersTitle, t.masters],
    [t.honestTitle, t.honest],
  ] as const;
  return (
    <ScrollView
      contentContainerStyle={{
        gap: 28,
        padding: 16,
        paddingBottom: insets.bottom + 24,
      }}
    >
      <Stack.Screen options={{ title: t.title }} />
      <View style={{ gap: 14 }}>
        <Logo size={44} />
        <Text size={14} tone="soft">
          {`${strings[locale].version} ${Constants.expoConfig?.version ?? ""}`}
        </Text>
        {t.intro.map((text) => (
          <Text key={text} style={{ lineHeight: 24 }}>
            {text}
          </Text>
        ))}
      </View>
      {parts.map(([title, lines]) => (
        <View key={title} style={{ gap: 10 }}>
          <SectionTitle title={title} />
          {lines.map((text) => (
            <Text key={text} style={{ lineHeight: 24 }}>
              {text}
            </Text>
          ))}
        </View>
      ))}
      <View style={{ gap: 12 }}>
        <SectionTitle title={t.socialTitle} />
        <ListCard>
          {officialProfiles.map((item) => (
            <Row
              key={item.label}
              title={item.label}
              onPress={() => openLink(item.url)}
            />
          ))}
        </ListCard>
      </View>
    </ScrollView>
  );
}
