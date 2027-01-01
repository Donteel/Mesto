"use client";

import { CoverPattern } from "./cover-pattern";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startNavigationProgress } from "@/components/layout/navigation-progress";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { useTabDraft } from "@/components/forms/use-tab-draft";
import { RecoveryNotice } from "@/components/forms/recovery-notice";
import { paletteForColor } from "@/features/appearance/palettes";
import { CategorySelect } from "@/features/categories/select";
import { loadCityField, ServiceAreaEditor } from "@/features/locations/editor";
import { saveDraft } from "./actions";
import { changePublication } from "./publication-actions";
import { profileSaveError } from "./save-error";
import type { Draft, DraftState, ReferenceOption } from "./schema";
import { profileRecoverySchema, type ProfileValues } from "./recovery-schema";
import { profileMessages } from "./messages";
import { setupMessages } from "./setup-messages";
import { DescriptionInputs } from "./description-inputs";
import { descriptionFields, storedDescriptions } from "./description-language";
import {
  SETUP_ABOUT as ABOUT,
  SETUP_AREA as AREA,
  SETUP_CATEGORY as CATEGORY,
  SETUP_CONTACTS as CONTACTS,
  SETUP_NAME as NAME,
  SETUP_PHOTO as PHOTO,
  SETUP_STEPS as STEPS,
  hasServiceArea,
  setupBlockedAt,
} from "./onboarding";
import { photoErrorCodes } from "@/features/uploads/messages";
import { AvatarPicker } from "./avatar-picker";
import type { AvatarCrop } from "./avatar-crop";

const subscribe = () => () => {};
const imageCodes = [
  ...photoErrorCodes,
  "invalidFile",
  "tooLarge",
  "busy",
  "conflict",
  "saveFirst",
  "unavailable",
  "unauthorized",
  "forbidden",
  "imageSaved",
] as const;
type ImageMessage = (typeof imageCodes)[number];

export function ProfileSetupWizard({
  locale,
  ownerId,
  draft,
  categories,
  cities,
  account,
}: {
  locale: Locale;
  ownerId: string;
  draft: Draft | null;
  categories: ReferenceOption[];
  cities: ReferenceOption[];
  /** Name and photo the account already has; offered as the starting point. */
  account: { displayName: string; avatarUrl: string | null };
}) {
  const t = setupMessages[locale];
  const p = profileMessages[locale];
  const router = useRouter();
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [step, setStep] = useState(() => {
    const current = draft?.onboardingStep ?? NAME;
    return (draft && setupBlockedAt(current, draft)) ?? current;
  });
  const heading = useRef<HTMLHeadingElement>(null);
  const [saved, setSaved] = useState<ProfileValues>(() => ({
    fields: descriptionFields({
      displayName: draft?.displayName || account.displayName,
      slug: draft?.slug ?? "",
      description: draft?.description ?? "",
      categoryCode: draft?.categoryCode ?? "",
      descriptionExtra: draft?.descriptionExtra ?? "",
      extraCategories: (draft?.extraCategories ?? []).join(","),
      byAppointment: draft?.byAppointment ? "true" : "",
      phone: draft?.phone ?? "",
      whatsapp: draft?.whatsapp ?? "",
      themeColor: draft?.themeColor ?? "#245C46",
    }),
    hours: draft?.workingHours ?? null,
    area: {
      serviceCountry: draft?.serviceCountry ?? false,
      serviceCities: draft?.serviceCities ?? [],
      serviceRegions: draft?.serviceRegions ?? [],
    },
  }));
  const recovery = useTabDraft(
    `mesto:profile-setup:${ownerId}`,
    saved,
    profileRecoverySchema,
  );
  const { fields, area } = recovery.value;
  const [revision, setRevision] = useState(draft?.revision ?? 0);
  const [avatar, setAvatar] = useState(draft?.avatarUrl ?? null);
  // The account photo becomes the page's own only when this step is confirmed.
  const suggested = avatar ? null : account.avatarUrl;
  const shownAvatar = avatar ?? (step <= PHOTO ? suggested : null);
  const cover = draft?.coverUrl ?? null;
  const [uploading, setUploading] = useState(false);
  const [imageMessage, setImageMessage] = useState<ImageMessage | null>(null);
  const [state, action, pending] = useActionState(
    async (_previous: DraftState, form: FormData): Promise<DraftState> => {
      const intent = form.get("intent");
      const skipping = intent === "skip";
      const goingBack = intent === "back";
      // Save only this screen. Unfinished optional input from a later screen
      // stays recoverable without blocking navigation through earlier screens.
      const submitted = new Set<keyof ProfileValues["fields"]>(["slug"]);
      const moving = !goingBack && !skipping;
      if (moving) {
        if (step === NAME) submitted.add("displayName");
        if (step === CATEGORY) submitted.add("categoryCode");
        if (step === ABOUT) {
          submitted.add("description");
          submitted.add("descriptionExtra");
        }
        if (step === CONTACTS) {
          submitted.add("phone");
          submitted.add("whatsapp");
        }
      }
      const values = { ...saved, fields: { ...saved.fields } };
      for (const key of submitted) values.fields[key] = fields[key];
      const submitArea = step === AREA && moving;
      if (submitArea) values.area = area;
      if (
        step === CONTACTS &&
        moving &&
        !fields.phone.trim() &&
        !fields.whatsapp.trim()
      )
        return { status: "error", fields: { phone: true, whatsapp: true } };
      if (moving && step === CATEGORY && !values.fields.categoryCode)
        return { status: "error", fields: { categoryCode: true } };
      if (submitArea && !hasServiceArea(values.area))
        return { status: "error", fields: { serviceCities: true } };
      if ([...values.fields.displayName.trim()].length < 2)
        return {
          status: "error",
          error: "invalid",
          fields: { displayName: true },
        };
      const target = intent === "back" ? Math.max(0, step - 1) : step + 1;
      let current = revision;
      if (step === PHOTO && moving && suggested) {
        const adopted = await adoptAccountPhoto(suggested);
        // The reason is shown next to the photo.
        if (adopted === null) return { status: "idle" };
        current = adopted;
      }
      const body = new FormData();
      for (const [key, value] of Object.entries(
        storedDescriptions(values.fields),
      ))
        body.set(key, value);
      body.set("revision", String(current));
      body.set("onboardingStep", String(target));
      body.set("workingHours", JSON.stringify(values.hours));
      body.set("serviceCountry", String(values.area.serviceCountry));
      values.area.serviceCities.forEach((value) =>
        body.append("serviceCities", value),
      );
      values.area.serviceRegions.forEach((value) =>
        body.append("serviceRegions", value),
      );
      let result: DraftState;
      try {
        result = await saveDraft(locale, _previous, body);
      } catch (error) {
        return profileSaveError(error);
      }
      if (result.status === "saved" && result.saved && result.revision) {
        setRevision(result.revision);
        const next = {
          ...result.saved,
          fields: descriptionFields(result.saved.fields),
        };
        setSaved(next);
        const retained = { ...next, fields: { ...next.fields } };
        for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
          const skipField =
            skipping &&
            ((step === ABOUT &&
              (key === "description" || key === "descriptionExtra")) ||
              (step === CONTACTS && (key === "phone" || key === "whatsapp")));
          if (
            !submitted.has(key) &&
            !skipField &&
            fields[key] !== saved.fields[key]
          )
            retained.fields[key] = fields[key];
        }
        if (!submitArea && JSON.stringify(area) !== JSON.stringify(saved.area))
          retained.area = area;
        recovery.setValue(retained, JSON.stringify(next));
        setImageMessage(null);
        if (target === STEPS) {
          recovery.clear();
          // "Publish" on the last step: if something is still missing, the
          // cabinet lists it next to the publish button.
          if (moving) {
            const publish = new FormData();
            publish.set("intent", "publish");
            publish.set("revision", String(result.revision));
            try {
              await changePublication(locale, { status: "idle" }, publish);
            } catch {
              /* The cabinet offers publishing again. */
            }
          }
          startNavigationProgress();
          // Next thing a new page lacks most often: services with prices.
          router.push(`/${locale}/dashboard${moving ? "?tab=catalog" : ""}`);
          router.refresh();
        } else setStep(target);
      }
      return result;
    },
    { status: "idle" } satisfies DraftState,
  );

  useEffect(() => {
    heading.current?.focus();
  }, [step]);
  // The next step's city search downloads while the category is being picked.
  useEffect(() => {
    if (step === CATEGORY) loadCityField().catch(() => {});
  }, [step]);
  useEffect(() => {
    if (state.status === "error") {
      const invalid = state.fields && Object.keys(state.fields)[0];
      if (invalid) document.getElementById(invalid)?.focus();
    }
  }, [state]);

  const update = (key: keyof ProfileValues["fields"], value: string) =>
    recovery.setValue({
      ...recovery.value,
      fields: { ...fields, [key]: value },
    });
  const busy = pending || uploading || !ready || recovery.conflict;
  const inputClass =
    "mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 py-3 focus-visible:outline-2 focus-visible:outline-primary aria-invalid:border-danger";

  // Both return the page's new revision, or null after reporting an error.
  async function adoptAccountPhoto(url: string) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Account photo unavailable");
      const photo = await response.blob();
      return await upload(
        "avatar",
        new File([photo], "avatar.webp", { type: photo.type }),
      );
    } catch {
      setImageMessage("unavailable");
      return null;
    }
  }
  async function upload(
    kind: "avatar" | "cover",
    file?: File,
    crop?: AvatarCrop,
  ) {
    if (!file) return null;
    if (file.size > 5 * 1024 * 1024) {
      setImageMessage("tooLarge");
      return null;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setImageMessage("invalidFile");
      return null;
    }
    setUploading(true);
    setImageMessage(null);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("kind", kind);
      body.set("revision", String(revision));
      if (crop) body.set("crop", JSON.stringify(crop));
      const send = () => fetch("/api/images", { method: "POST", body });
      let response = await send();
      // The server handles one image at a time; wait for someone else's.
      for (let retry = 0; response.status === 429 && retry < 3; retry += 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        response = await send();
      }
      const result: { error?: string; revision?: number; url?: string | null } =
        await response.json();
      if (!response.ok || !result.revision) {
        setImageMessage(
          imageCodes.find((code) => code === result.error) ?? "unavailable",
        );
        return null;
      }
      setRevision(result.revision);
      if (kind === "avatar") setAvatar(result.url ?? null);
      setImageMessage("imageSaved");
      return result.revision;
    } catch {
      setImageMessage("unavailable");
      return null;
    } finally {
      setUploading(false);
    }
  }

  // Name, category and area are required; a photo already saved needs no skip.
  const canSkip =
    step === ABOUT || step === CONTACTS || (step === PHOTO && !avatar);
  const mediaKind = "avatar";
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-8">
      <Link
        href={`/${locale}/dashboard`}
        className="self-start text-sm underline underline-offset-4"
      >
        {p.back}
      </Link>
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {t.title}
        </h1>
      </header>
      <div
        className="flex flex-col gap-3"
        aria-label={`${t.step} ${step + 1} ${t.of} ${STEPS}`}
      >
        <p className="text-sm font-medium">
          {t.step} {step + 1} {t.of} {STEPS}
        </p>
        <progress
          className="profile-completion block h-2 w-full"
          aria-label={`${t.step} ${step + 1} ${t.of} ${STEPS}`}
          max={STEPS}
          value={step + 1}
        />
        <ol className="hidden grid-cols-6 gap-3 text-xs sm:grid">
          {t.steps.map((label, index) => (
            <li
              key={label}
              aria-current={index === step ? "step" : undefined}
              className={
                index === step
                  ? "font-semibold text-primary"
                  : "text-foreground/60"
              }
            >
              {index + 1}. {label}
            </li>
          ))}
        </ol>
      </div>
      <RecoveryNotice locale={locale} recovery={recovery} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)]">
        <form
          action={action}
          noValidate
          className="surface-card min-w-0 rounded-3xl border border-border bg-surface p-5 sm:p-8"
        >
          <fieldset disabled={busy} className="flex min-w-0 flex-col gap-6">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  ref={heading}
                  tabIndex={-1}
                  className="text-2xl font-semibold outline-none"
                >
                  {t.steps[step]}
                </h2>
              </div>
            </div>
            {step === NAME && (
              <div>
                <label htmlFor="displayName" className="text-sm font-medium">
                  {p.displayName}
                </label>
                <input
                  id="displayName"
                  name="displayName"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={100}
                  dir="auto"
                  value={fields.displayName}
                  onChange={(event) =>
                    update("displayName", event.target.value)
                  }
                  aria-invalid={Boolean(state.fields?.displayName)}
                  aria-describedby={
                    state.fields?.displayName ? "setup-name-error" : undefined
                  }
                  className={inputClass}
                />
                {state.fields?.displayName && (
                  <p id="setup-name-error" className="mt-2 text-sm text-danger">
                    {t.nameError}
                  </p>
                )}
              </div>
            )}
            {step === CATEGORY && (
              <div>
                <CategorySelect
                  locale={locale}
                  options={categories}
                  id="categoryCode"
                  name="categoryCode"
                  value={fields.categoryCode}
                  onChange={(value) => update("categoryCode", value)}
                  emptyLabel={p.choose}
                  invalid={Boolean(state.fields?.categoryCode)}
                />
                {state.fields?.categoryCode && (
                  <p
                    id="categoryCode-error"
                    role="alert"
                    className="mt-2 text-sm text-danger"
                  >
                    {t.categoryRequired}
                  </p>
                )}
              </div>
            )}
            {step === AREA && (
              <ServiceAreaEditor
                locale={locale}
                cities={cities}
                area={area}
                onChange={(next) =>
                  recovery.setValue({ ...recovery.value, area: next })
                }
                invalid={Boolean(
                  state.fields?.serviceCities ||
                  state.fields?.serviceRegions ||
                  state.fields?.serviceCountry,
                )}
              />
            )}
            {step === ABOUT && (
              <DescriptionInputs
                locale={locale}
                values={fields}
                onChange={update}
                rows={6}
                labelClass="text-sm font-medium"
                inputClass={inputClass}
                invalid={(name) => Boolean(state.fields?.[name])}
              />
            )}
            {step === PHOTO && (
              <div className="flex flex-col gap-3">
                <label htmlFor={`${mediaKind}-file`} className="sr-only">
                  {p[mediaKind]}
                </label>
                <AvatarPicker
                  kind={mediaKind}
                  currentUrl={mediaKind === "avatar" ? shownAvatar : cover}
                  locale={locale}
                  disabled={busy}
                  busy={uploading}
                  error={
                    imageMessage && imageMessage !== "imageSaved"
                      ? p[imageMessage]
                      : null
                  }
                  onSelect={() => setImageMessage(null)}
                  onSave={(file, crop) =>
                    upload(mediaKind, file, crop).then(
                      (saved) => saved !== null,
                    )
                  }
                />
                <div role="status" aria-live="polite">
                  {uploading
                    ? p.uploading
                    : imageMessage && (
                        <p
                          className={
                            imageMessage === "imageSaved"
                              ? "text-sm text-primary"
                              : "text-sm text-danger"
                          }
                        >
                          {p[imageMessage]}
                        </p>
                      )}
                </div>
              </div>
            )}
            {step === CONTACTS && (
              <div className="flex flex-col gap-5">
                {(["phone", "whatsapp"] as const).map((key) => (
                  <div key={key}>
                    <label htmlFor={key} className="text-sm font-medium">
                      {p[key]}
                    </label>
                    <input
                      id={key}
                      type="tel"
                      dir="ltr"
                      autoComplete={key === "phone" ? "tel" : "off"}
                      maxLength={40}
                      value={fields[key]}
                      onChange={(event) => update(key, event.target.value)}
                      className={inputClass}
                      aria-invalid={Boolean(state.fields?.[key])}
                      aria-describedby={
                        state.fields?.[key] ? "contacts-error" : undefined
                      }
                    />
                  </div>
                ))}
                {(state.fields?.phone || state.fields?.whatsapp) && (
                  <p id="contacts-error" className="text-sm text-danger">
                    {fields.phone.trim() || fields.whatsapp.trim()
                      ? p.phoneInvalid
                      : t.contactRequired}
                  </p>
                )}
              </div>
            )}
            {state.status === "error" && state.error && (
              <div
                role="alert"
                className="flex flex-col gap-3 text-sm text-danger"
              >
                <p>{p[state.error]}</p>
                {(state.error === "outdated" || state.error === "conflict") && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => window.location.reload()}
                  >
                    {p.reloadEditor}
                  </Button>
                )}
              </div>
            )}
            <div className="flex flex-col gap-3 border-t border-border pt-5">
              <div className="flex flex-wrap justify-between gap-3">
                {step > 0 && (
                  <Button
                    type="submit"
                    name="intent"
                    value="back"
                    variant="outline"
                    className="min-h-11"
                  >
                    {t.back}
                  </Button>
                )}
                <Button
                  type="submit"
                  name="intent"
                  value="next"
                  className="min-h-11 ms-auto"
                >
                  {pending ? p.saving : step === CONTACTS ? t.finish : t.next}
                </Button>
              </div>
              {canSkip && (
                <Button
                  type="submit"
                  name="intent"
                  value="skip"
                  variant="ghost"
                  className="min-h-11 self-center"
                >
                  {step === CONTACTS
                    ? t.later
                    : step === PHOTO && suggested
                      ? t.withoutPhoto
                      : t.skip}
                </Button>
              )}
            </div>
          </fieldset>
        </form>
        <aside aria-label={t.preview} className="min-w-0 lg:sticky lg:top-24">
          <p className="mb-3 text-xs font-medium text-foreground/60">
            {t.preview}
          </p>
          <div
            data-palette={paletteForColor(fields.themeColor).id}
            className="profile-skin profile-panel overflow-hidden rounded-3xl border border-border bg-surface"
          >
            <div className="profile-cover relative h-32 sm:h-40">
              {cover ? (
                <Image
                  src={cover}
                  alt={p.cover}
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : (
                <CoverPattern category={fields.categoryCode} />
              )}
            </div>
            <div className="px-5 pb-6">
              <div className="relative -mt-10 mb-4 flex size-20 items-center justify-center overflow-hidden rounded-full border-4 border-surface bg-background text-2xl font-semibold text-primary">
                {shownAvatar ? (
                  <Image
                    src={shownAvatar}
                    alt={p.avatar}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <span aria-hidden="true">
                    {[...fields.displayName.trim()][0] ?? "M"}
                  </span>
                )}
              </div>
              <p dir="auto" className="break-words text-xl font-semibold">
                {fields.displayName || p.placeholderName}
              </p>
              <p className="mt-3 text-xs text-foreground/60">{p.draftStatus}</p>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
