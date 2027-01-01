import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { paletteForColor, palettes } from "@/features/appearance/palettes";
import { profileMessages } from "@/features/profiles/messages";
import { slugProblem } from "@/features/profiles/slug";
import { askSite } from "~/api";
import { useApp, useSite } from "~/app-state";
import { useLeaveGuard } from "~/ask";
import { FormScreen } from "~/form-screen";
import { OwnGate } from "~/own-gate";
import {
  descriptionFields,
  problemText,
  showSaved,
  storedDescriptions,
  useOwnRefresh,
  useSectionSave,
  type OwnPage,
} from "~/own-page";
import { PalettePicker } from "~/palette-picker";
import { pickPhoto } from "~/pick";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import { toast } from "~/toast";
import { Avatar, Button, Card, Field, SiteImage, Text } from "~/ui";

export default function Main() {
  const { locale } = useApp();
  return (
    <>
      <Stack.Screen
        options={{ title: profileMessages[locale].sections.appearance }}
      />
      <OwnGate>{(own) => <Form own={own} />}</OwnGate>
    </>
  );
}

function Form({ own }: { own: OwnPage }) {
  const { locale } = useApp();
  const t = strings[locale];
  const p = profileMessages[locale];
  const { draft } = own;
  const { save, busy, done, fields } = useSectionSave(draft, "appearance");
  const [first] = useState(() => ({
    displayName: draft.displayName,
    slug: draft.slug,
    themeColor: draft.themeColor,
    ...descriptionFields({
      description: draft.description,
      descriptionExtra: draft.descriptionExtra,
    }),
  }));
  const [form, setForm] = useState(first);
  const changed = JSON.stringify(form) !== JSON.stringify(first);
  const [asked, setAsked] = useState(false);
  useLeaveGuard(changed && !done);
  const put = (edit: Partial<typeof form>) => setForm({ ...form, ...edit });
  const address = slugProblem(form.slug);
  const nameless = [...form.displayName.trim()].length < 2;
  const empty =
    Boolean(draft.publishedSlug) &&
    !form.description.trim() &&
    !form.descriptionExtra.trim();
  return (
    <FormScreen>
      <Photos own={own} />
      <Card style={{ gap: 18 }}>
        <Field
          label={p.displayName}
          value={form.displayName}
          onChangeText={(displayName) => put({ displayName })}
          maxLength={100}
          autoComplete="name"
          error={
            (asked && nameless) || fields.has("displayName")
              ? p.fieldError
              : undefined
          }
          testID="page-name"
        />
        <Field
          label={p.description}
          value={form.description}
          onChangeText={(description) => put({ description })}
          multiline
          maxLength={3000}
          error={asked && empty ? p.descriptionRequired : undefined}
          testID="page-about-ru"
        />
        <Field
          label={p.descriptionExtra}
          value={form.descriptionExtra}
          onChangeText={(descriptionExtra) => put({ descriptionExtra })}
          multiline
          maxLength={3000}
          testID="page-about-he"
        />
        <Field
          label={p.slug}
          hint={p.slugHint}
          value={form.slug}
          onChangeText={(slug) => put({ slug: slug.toLowerCase() })}
          maxLength={60}
          autoCapitalize="none"
          autoCorrect={false}
          error={
            address
              ? p.slugProblems[address]
              : fields.has("slug")
                ? p.slugTaken
                : undefined
          }
          testID="page-slug"
        />
      </Card>
      <Card style={{ gap: 10 }}>
        <Text size={14} weight="medium">
          {p.themeColor}
        </Text>
        <PalettePicker
          value={paletteForColor(form.themeColor).id}
          onChange={(id) =>
            put({
              themeColor: palettes.find((palette) => palette.id === id)!.color,
            })
          }
        />
      </Card>
      <Button
        title={t.save}
        busy={busy}
        disabled={!changed}
        testID="page-save"
        onPress={() => {
          setAsked(true);
          if (!nameless && !empty && !address)
            void save({ ...form, ...storedDescriptions(form) });
        }}
      />
    </FormScreen>
  );
}

/** The photos are kept as soon as they are chosen. */
function Photos({ own }: { own: OwnPage }) {
  const site = useSite();
  const { colors } = useTheme();
  const { locale } = useApp();
  const refresh = useOwnRefresh();
  const t = strings[locale];
  const p = profileMessages[locale];
  const { draft } = own;
  const [busy, setBusy] = useState<"avatar" | "cover" | null>(null);

  async function choose(kind: "avatar" | "cover") {
    try {
      const picked = await pickPhoto(kind === "avatar" ? [1, 1] : [16, 9]);
      if (!picked) return;
      setBusy(kind);
      const answer = await askSite(site, "/api/images", {
        kind,
        revision: String(draft.revision),
        file: picked.upload,
      });
      await showSaved(
        site.client,
        draft,
        "appearance",
        Number(answer.revision),
      );
      toast(t.saved);
    } catch (reason) {
      toast(problemText(reason, locale), true);
    }
    await refresh();
    setBusy(null);
  }
  return (
    <Card style={styles.photos}>
      <View style={[styles.cover, { backgroundColor: colors.muted }]}>
        {draft.coverUrl && (
          <SiteImage
            mine
            path={draft.coverUrl}
            style={StyleSheet.absoluteFill}
          />
        )}
      </View>
      <View style={styles.row}>
        <Avatar
          mine
          name={draft.displayName || "M"}
          path={draft.avatarUrl}
          size={72}
        />
        <View style={{ flex: 1, gap: 8 }}>
          {(["avatar", "cover"] as const).map((kind) => (
            <Button
              key={kind}
              small
              kind="outline"
              title={p[kind]}
              busy={busy === kind}
              disabled={busy !== null}
              onPress={() => void choose(kind)}
              testID={`page-${kind}`}
            />
          ))}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  cover: { aspectRatio: 16 / 9, width: "100%" },
  photos: { overflow: "hidden", padding: 0 },
  row: { alignItems: "center", flexDirection: "row", gap: 16, padding: 16 },
});
