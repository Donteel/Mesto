import { useRouter } from "expo-router";
import { View } from "react-native";
import {
  teamMessages,
  weekRange,
  weeklyDemand,
  weeklyNumbers,
  weeklyTip,
  type TeamCard,
} from "@/features/messages/team";
import { useApp } from "./app-state";
import { openSite } from "./links";
import { Button, Text } from "./ui";

export function TeamCardView({ card }: { card: TeamCard }) {
  const router = useRouter();
  const { locale } = useApp();
  const t = teamMessages[locale];
  if (card.kind === "welcome")
    return (
      <View style={{ gap: 10 }}>
        <Text weight="semibold">{t.welcomeHi}</Text>
        <Text>{t.welcomeBody(card.name)}</Text>
        <Text weight="semibold">{t.tipsTitle}</Text>
        {t.tips.map((tip, index) => (
          <Text key={tip}>{`${index + 1}. ${tip}`}</Text>
        ))}
        <Text>{t.help}</Text>
        <Button
          title={t.openPage}
          onPress={() => router.push(`/p/${card.slug}`)}
        />
      </View>
    );
  const demand = weeklyDemand(card, locale);
  return (
    <View style={{ gap: 10 }}>
      <Text size={17} weight="semibold">
        {t.weekTitle}
      </Text>
      <Text size={13} tone="soft">
        {weekRange(card.week_start, locale)}
      </Text>
      {weeklyNumbers(card, locale).map((item) => (
        <View key={item.key}>
          <Text size={22} weight="semibold" tone="primary">
            {String(item.value)}
          </Text>
          <Text size={14}>
            {item.label}
            {item.delta ? ` · ${item.delta}` : ""}
          </Text>
        </View>
      ))}
      {demand && (
        <View>
          <Text weight="semibold">{t.demandLabel}</Text>
          <Text>{demand}</Text>
        </View>
      )}
      <View>
        <Text weight="semibold">{t.tipLabel}</Text>
        <Text>{weeklyTip(card, locale)}</Text>
      </View>
      <Button
        title={t.improve}
        onPress={() => openSite(`/${locale}/dashboard`)}
      />
      <Text size={13} tone="soft">
        {t.honest}
      </Text>
    </View>
  );
}
