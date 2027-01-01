import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { paletteForColor } from "@/features/appearance/palettes";
import { hoursMessages } from "@/features/hours/messages";
import { locationMessages } from "@/features/locations/messages";
import { photoMessages } from "@/features/photos/messages";
import { profileMessages } from "@/features/profiles/messages";
import type { PublicationGap } from "@/features/profiles/publication-schema";
import { setupMessages } from "@/features/profiles/setup-messages";
import { useApp, useSite } from "~/app-state";
import { useCategoryName } from "~/category-fields";
import { usePlaceName } from "~/data";
import { FormScreen } from "~/form-screen";
import { OwnGate } from "~/own-gate";
import {
  gapsOf,
  problemText,
  SaveError,
  useOwnRefresh,
  type OwnPage,
} from "~/own-page";
import { ListCard, Row, SectionTitle, SwitchRow } from "~/parts";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { toast } from "~/toast";
import { Avatar, Button, Card, ltr, SiteImage, Text } from "~/ui";
import { PaletteScope } from "~/palette-scope";

const placeOf = {
  displayName: "/page/main",
  description: "/page/main",
  media: "/page/main",
  categoryCode: "/page/category",
  serviceArea: "/page/area",
  contacts: "/page/contacts",
} as const satisfies Record<PublicationGap, string>;

/** Everything about the master's own page, part by part. */
export default function Page() {
  const t = strings[useApp().locale];
  return (
    <>
      <Stack.Screen options={{ title: t.myPage }} />
      <OwnGate>{(own) => <Parts own={own} />}</OwnGate>
    </>
  );
}

function Parts({ own }: { own: OwnPage }) {
  const router = useRouter();
  const { client } = useSite();
  const { locale } = useApp();
  const refresh = useOwnRefresh();
  const place = usePlaceName();
  const category = useCategoryName();
  const t = strings[locale];
  const p = profileMessages[locale];
  const names = setupMessages[locale].sections;
  const { draft } = own;
  const [busy, setBusy] = useState(false);
  const shown = Boolean(draft.publishedSlug);
  const gaps = gapsOf(own);

  if (own.setup)
    return (
      <FormScreen>
        <Card style={{ gap: 16 }}>
          <Text>{t.hiddenPage}</Text>
          <Button
            title={setupMessages[locale].continue}
            onPress={() => router.push("/page/create")}
            testID="page-continue"
          />
        </Card>
      </FormScreen>
    );

  async function show(visible: boolean) {
    setBusy(true);
    const { error } = visible
      ? await client.rpc("publish_profile", {
          expected_revision: draft.revision,
        })
      : await client.rpc("unpublish_profile");
    await refresh();
    setBusy(false);
    if (!error) return toast(visible ? t.shown : t.hiddenNow);
    toast(
      error.code === "42501"
        ? t.pageBlocked
        : error.code === "40001"
          ? problemText(
              new SaveError({ error: "conflict", fields: new Set() }),
              locale,
            )
          : t.failed,
      true,
    );
  }
  const area = draft.serviceCountry
    ? locationMessages[locale].country
    : [
        ...draft.serviceRegions.map((code) => place(`zone-${code}`)),
        ...draft.serviceCities.map(place),
      ]
        .filter(Boolean)
        .join(", ");
  const phones = [...new Set([draft.phone, draft.whatsapp].filter(Boolean))];
  return (
    <FormScreen>
      <PaletteScope palette={paletteForColor(draft.themeColor).id}>
        <Card style={styles.head}>
          {draft.coverUrl && (
            <SiteImage mine path={draft.coverUrl} style={styles.cover} />
          )}
          <View style={styles.name}>
            <Avatar
              mine
              name={draft.displayName || "M"}
              path={draft.avatarUrl}
              size={56}
            />
            <View style={{ flex: 1 }}>
              <Text size={18} weight="semibold" numberOfLines={2}>
                {draft.displayName || p.placeholderName}
              </Text>
              <Text size={14} tone="soft" numberOfLines={1}>
                {category(draft.categoryCode)}
              </Text>
            </View>
          </View>
        </Card>
      </PaletteScope>
      <ListCard>
        {[
          <SwitchRow
            key="visible"
            title={t.pageVisible}
            value={shown && !draft.moderationBlocked}
            disabled={
              busy || draft.moderationBlocked || (!shown && gaps.length > 0)
            }
            onChange={(visible) => void show(visible)}
            testID="page-visible"
          />,
          shown && !draft.moderationBlocked && (
            <Row
              key="open"
              title={t.openPage}
              icon="eye"
              onPress={() => router.push(`/p/${draft.publishedSlug}`)}
            />
          ),
        ]}
      </ListCard>
      {draft.moderationBlocked && <Text tone="danger">{t.pageBlocked}</Text>}
      {!shown && gaps.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text weight="medium">{t.fillFirst}</Text>
          <ListCard>
            {gaps.map((gap) => (
              <Row
                key={gap}
                title={gap === "media" ? names.avatar : names[gap]}
                onPress={() => router.push(placeOf[gap])}
              />
            ))}
          </ListCard>
        </View>
      )}
      <SectionTitle title={p.settingsTitle} />
      <ListCard>
        {[
          <Row
            key="main"
            icon="user"
            title={p.sections.appearance}
            note={draft.publishedSlug && ltr(`mesto.co.il/p/${draft.slug}`)}
            onPress={() => router.push("/page/main")}
            testID="page-main"
          />,
          <Row
            key="category"
            icon="list"
            title={p.categoryCode}
            note={[draft.categoryCode, ...draft.extraCategories]
              .map(category)
              .filter(Boolean)
              .join(", ")}
            onPress={() => router.push("/page/category")}
            testID="page-category"
          />,
          <Row
            key="contacts"
            icon="phone"
            title={names.contacts}
            note={phones.map(ltr).join(" · ") || t.notChosen}
            onPress={() => router.push("/page/contacts")}
            testID="page-contacts"
          />,
          <Row
            key="area"
            icon="pin"
            title={names.serviceArea}
            note={area || t.notChosen}
            onPress={() => router.push("/page/area")}
            testID="page-area"
          />,
          <Row
            key="hours"
            icon="clock"
            title={names.workingHours}
            note={
              draft.workingHours
                ? hoursNote(draft.workingHours, locale)
                : draft.byAppointment
                  ? t.byAppointment
                  : t.notChosen
            }
            onPress={() => router.push("/page/hours")}
            testID="page-hours"
          />,
        ]}
      </ListCard>
      <ListCard>
        {[
          <Row
            key="products"
            icon="document"
            title={t.services}
            note={String(own.products.length)}
            onPress={() => router.push("/page/products")}
            testID="page-products"
          />,
          <Row
            key="works"
            icon="photo"
            title={photoMessages[locale].title}
            note={String(own.works.length)}
            onPress={() => router.push("/page/works")}
            testID="page-works"
          />,
        ]}
      </ListCard>
    </FormScreen>
  );
}

function hoursNote(
  hours: NonNullable<OwnPage["draft"]["workingHours"]>,
  locale: "ru" | "he",
) {
  const t = hoursMessages[locale];
  const open = hours.filter((day) => day !== null);
  const first = open[0];
  if (!first) return t.closed;
  return open.every(
    (day) => day.open === first.open && day.close === first.close,
  )
    ? ltr(`${first.open}–${first.close}`)
    : strings[locale].week;
}

const styles = StyleSheet.create({
  cover: { height: 110, width: "100%" },
  head: { overflow: "hidden", padding: 0 },
  name: { alignItems: "center", flexDirection: "row", gap: 14, padding: 16 },
});
