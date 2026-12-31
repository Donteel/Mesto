import { randomUUID } from "expo-crypto";
import { Image } from "expo-image";
import { Redirect, useRouter } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  descriptionFields,
  storedDescriptions,
} from "@/features/profiles/description-language";
import { profileMessages } from "@/features/profiles/messages";
import {
  hasServiceArea,
  RANDOM_SLUG,
  randomSlug,
  SETUP_ABOUT,
  SETUP_AREA,
  SETUP_CATEGORY,
  SETUP_CONTACTS,
  SETUP_NAME,
  SETUP_PHOTO,
  SETUP_STEPS,
  setupBlockedAt,
  slugFromName,
} from "@/features/profiles/onboarding";
import {
  draftSchema,
  normalizePhone,
  type Draft,
} from "@/features/profiles/schema";
import { setupMessages } from "@/features/profiles/setup-messages";
import { askSite } from "~/api";
import { useApp, useSite } from "~/app-state";
import { AreaFields } from "~/area-fields";
import { CategoryList, useCategoryName } from "~/category-fields";
import { ContactFields } from "~/contact-fields";
import { useAccount } from "~/data";
import { FormScreen } from "~/form-screen";
import { problemText, SaveError, useOwnPage, useOwnRefresh } from "~/own-page";
import { photoFrom, pickPhoto, type Picked } from "~/pick";
import type { Client } from "~/site";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { useTheme } from "~/theme";
import { toast } from "~/toast";
import {
  Avatar,
  Button,
  Card,
  Chip,
  Field,
  Loading,
  Offline,
  Text,
} from "~/ui";

const fresh: Draft = {
  slug: "",
  onboardingStep: SETUP_NAME,
  workingHours: null,
  serviceCountry: false,
  serviceCities: [],
  serviceRegions: [],
  displayName: "",
  description: "",
  descriptionExtra: "",
  categoryCode: "",
  extraCategories: [],
  byAppointment: false,
  phone: "",
  whatsapp: "",
  themeColor: "#245C46",
  revision: 0,
  avatarUrl: null,
  coverUrl: null,
  publishedSlug: null,
  publishedRevision: null,
  moderationBlocked: false,
};

/** The page's first steps, the same six as on the site. */
export default function Create() {
  const { locale, session } = useApp();
  const own = useOwnPage();
  const account = useAccount();
  const title = (
    <Stack.Screen options={{ title: setupMessages[locale].title }} />
  );
  if (!session) return title;
  if (own.data === undefined || !account.data)
    return (
      <>
        {title}
        {own.isError || account.isError ? (
          <Offline
            onRetry={() => {
              void own.refetch();
              void account.refetch();
            }}
          />
        ) : (
          <Loading />
        )}
      </>
    );
  return (
    <>
      {title}
      <Steps
        draft={own.data?.draft ?? { ...fresh, displayName: account.data.name }}
        accountPhoto={account.data.avatar}
      />
    </>
  );
}

/** Saves the draft as it stands after a step; gives its revision and address. */
async function saveStep(
  client: Client,
  ownerId: string,
  draft: Draft,
  step: number,
) {
  const parsed = draftSchema.safeParse({
    ...draft,
    slug:
      draft.slug ||
      randomSlug(() => randomUUID() as ReturnType<Crypto["randomUUID"]>),
  });
  if (!parsed.success)
    throw new SaveError({
      error: "invalid",
      fields: new Set(
        parsed.error.issues.map((issue) => String(issue.path[0])),
      ),
    });
  const v = parsed.data;
  const row = {
    onboarding_step: step,
    slug: v.slug,
    display_name: v.displayName,
    description: v.description,
    description_extra: v.descriptionExtra,
    category_code: v.categoryCode || null,
    phone: v.phone,
    whatsapp: v.whatsapp,
    theme_color: v.themeColor,
    service_country: v.serviceCountry,
    service_city_codes: v.serviceCities,
    service_region_codes: v.serviceRegions,
    working_hours: v.workingHours,
  };
  const write = (values: typeof row) =>
    v.revision > 0
      ? client
          .from("profiles")
          .update(values)
          .eq("owner_id", ownerId)
          .eq("revision", v.revision)
          .select("revision,slug")
          .maybeSingle()
      : client
          .from("profiles")
          .insert({ ...values, owner_id: ownerId })
          .select("revision,slug")
          .single();
  // A readable address from the name; somebody may already have it.
  const readable = RANDOM_SLUG.test(v.slug)
    ? slugFromName(v.displayName)
    : null;
  let saved = readable ? await write({ ...row, slug: readable }) : null;
  if (!saved || saved.error) saved = await write(row);
  if (saved.error)
    throw new SaveError({
      error: saved.error.code === "23505" ? "conflict" : "unavailable",
      fields: new Set(),
    });
  if (!saved.data)
    throw new SaveError({ error: "conflict", fields: new Set() });
  return saved.data;
}

function Steps({
  draft,
  accountPhoto,
}: {
  draft: Draft;
  accountPhoto: string | null;
}) {
  const router = useRouter();
  const site = useSite();
  const { colors } = useTheme();
  const { locale, session } = useApp();
  const refresh = useOwnRefresh();
  const category = useCategoryName();
  const t = setupMessages[locale];
  const p = profileMessages[locale];
  // What the database has; the form may already hold more.
  const [saved, setSaved] = useState(draft);
  const [form, setForm] = useState(() => descriptionFields(draft));
  const [step, setStep] = useState(() => {
    const current = Math.min(
      draft.onboardingStep ?? SETUP_NAME,
      SETUP_CONTACTS,
    );
    return setupBlockedAt(current, draft) ?? current;
  });
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [over] = useState(() => (draft.onboardingStep ?? 0) >= SETUP_STEPS);
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(false);
  const put = (edit: Partial<Draft>) => setForm({ ...form, ...edit });
  const suggested = saved.avatarUrl || photo ? null : accountPhoto;

  // The arrow, the swipe and the phone's button go one step back.
  usePreventRemove(step > SETUP_NAME && !busy, () => {
    setAsked(false);
    setStep(step - 1);
  });

  const phoneError = (value: string) =>
    normalizePhone(value) === undefined ? p.phoneInvalid : undefined;
  const noContact = !form.phone.trim() && !form.whatsapp.trim();
  const problem =
    step === SETUP_NAME && [...form.displayName.trim()].length < 2
      ? t.nameError
      : step === SETUP_CATEGORY && !form.categoryCode
        ? t.categoryRequired
        : step === SETUP_CONTACTS &&
            (phoneError(form.phone) || phoneError(form.whatsapp))
          ? p.invalid
          : step === SETUP_CONTACTS && noContact
            ? t.contactRequired
            : null;
  const areaMissing = step === SETUP_AREA && !hasServiceArea(form);

  async function next(skip: boolean) {
    setAsked(true);
    if (!skip && (problem || areaMissing)) return;
    setBusy(true);
    let current = saved;
    try {
      if (step === SETUP_PHOTO && !skip) {
        const chosen = photo ?? (suggested && (await accountFile()));
        if (chosen) {
          const answer = await askSite(site, "/api/images", {
            kind: "avatar",
            revision: String(current.revision),
            file: chosen.upload,
          });
          current = {
            ...current,
            revision: Number(answer.revision),
            avatarUrl: typeof answer.url === "string" ? answer.url : null,
          };
          setSaved(current);
          setPhoto(null);
        }
      }
      // Skipping keeps what was typed out of the page.
      const values = skip ? current : { ...form, ...storedDescriptions(form) };
      const result = await saveStep(
        site.client,
        session!.user.id,
        { ...values, revision: current.revision, slug: current.slug },
        step + 1,
      );
      const kept = {
        ...values,
        revision: result.revision,
        slug: result.slug,
        avatarUrl: current.avatarUrl,
      };
      setSaved(kept);
      setForm(descriptionFields(kept));
      setAsked(false);
      if (step + 1 < SETUP_STEPS) {
        setStep(step + 1);
        void refresh();
      } else {
        if (!skip)
          // What is still missing is listed on the page's own screen.
          await site.client.rpc("publish_profile", {
            expected_revision: result.revision,
          });
        await refresh();
        router.replace("/page");
        return;
      }
    } catch (reason) {
      toast(problemText(reason, locale), true);
      if (reason instanceof SaveError && reason.problem.error === "conflict") {
        await refresh();
        router.replace("/page");
      }
    }
    setBusy(false);
  }
  /** The photo of the account, taken over to the page. */
  async function accountFile() {
    const id = accountPhoto!.split("/").pop();
    const { data, error } = await site.client.storage
      .from("account-avatars")
      .download(`${id}.webp`);
    if (error) throw error;
    const uri = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(data);
    });
    return photoFrom(uri);
  }

  const optional =
    step === SETUP_ABOUT ||
    step === SETUP_CONTACTS ||
    (step === SETUP_PHOTO && !saved.avatarUrl);
  const buttons = (
    <View style={{ gap: 10 }}>
      {asked && areaMissing && <Text tone="danger">{p.fieldError}</Text>}
      {asked && step === SETUP_CATEGORY && problem && (
        <Text tone="danger">{problem}</Text>
      )}
      <Button
        title={step === SETUP_CONTACTS ? t.finish : t.next}
        busy={busy}
        onPress={() => void next(false)}
        testID="setup-next"
      />
      {optional && (
        <Button
          kind="outline"
          title={
            step === SETUP_PHOTO
              ? t.withoutPhoto
              : step === SETUP_CONTACTS
                ? t.later
                : t.skip
          }
          disabled={busy}
          onPress={() => void next(true)}
          testID="setup-skip"
        />
      )}
    </View>
  );
  if (over) return <Redirect href="/page" />;
  return (
    <FormScreen key={step}>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`${t.step} ${step + 1} ${t.of} ${SETUP_STEPS}`}
        style={{ gap: 8 }}
      >
        <Text size={14} weight="medium">
          {`${t.step} ${step + 1} ${t.of} ${SETUP_STEPS}`}
        </Text>
        <View style={[styles.track, { backgroundColor: colors.muted }]}>
          <View
            style={{
              backgroundColor: colors.primary,
              borderRadius: 4,
              height: 8,
              width: `${((step + 1) / SETUP_STEPS) * 100}%`,
            }}
          />
        </View>
      </View>
      <Text size={24} weight="semibold" accessibilityRole="header">
        {t.steps[step]}
      </Text>
      {step === SETUP_NAME && (
        <Card>
          <Field
            label={p.displayName}
            value={form.displayName}
            onChangeText={(displayName) => put({ displayName })}
            maxLength={100}
            autoComplete="name"
            error={(asked && problem) || undefined}
            testID="setup-name"
          />
        </Card>
      )}
      {step === SETUP_PHOTO && (
        <Card style={{ alignItems: "center", gap: 18 }}>
          {photo ? (
            <Image source={{ uri: photo.preview }} style={styles.photo} />
          ) : (
            <Avatar
              name={form.displayName}
              path={saved.avatarUrl ?? suggested}
              mine={Boolean(saved.avatarUrl)}
              size={132}
            />
          )}
          <Button
            kind="outline"
            title={strings[locale].choosePhoto}
            disabled={busy}
            testID="setup-photo"
            onPress={() =>
              void pickPhoto([1, 1])
                .then((picked) => picked && setPhoto(picked))
                .catch(() => toast(p.damaged, true))
            }
          />
        </Card>
      )}
      {step === SETUP_CATEGORY && (
        <>
          {form.categoryCode !== "" && (
            <View style={{ flexDirection: "row" }}>
              <Chip selected title={category(form.categoryCode)} />
            </View>
          )}
          {buttons}
          <CategoryList
            chosen={[form.categoryCode]}
            onPress={(categoryCode) => put({ categoryCode })}
          />
        </>
      )}
      {step === SETUP_AREA && (
        <AreaFields value={form} onChange={(area) => put(area)} />
      )}
      {step === SETUP_ABOUT && (
        <Card style={{ gap: 18 }}>
          <Field
            label={p.description}
            value={form.description}
            onChangeText={(description) => put({ description })}
            multiline
            maxLength={3000}
            testID="setup-about-ru"
          />
          <Field
            label={p.descriptionExtra}
            value={form.descriptionExtra}
            onChangeText={(descriptionExtra) => put({ descriptionExtra })}
            multiline
            maxLength={3000}
          />
        </Card>
      )}
      {step === SETUP_CONTACTS && (
        <Card style={{ gap: 18 }}>
          <ContactFields
            value={form}
            onChange={put}
            errors={
              asked
                ? {
                    phone: noContact
                      ? t.contactRequired
                      : phoneError(form.phone),
                    whatsapp: phoneError(form.whatsapp),
                  }
                : {}
            }
          />
        </Card>
      )}
      {step !== SETUP_CATEGORY && buttons}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  photo: { borderRadius: 66, height: 132, width: 132 },
  track: { borderRadius: 4, height: 8, overflow: "hidden" },
});
