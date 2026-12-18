"use client";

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
import { palettes, paletteForColor } from "@/features/appearance/palettes";
import { HoursEditor } from "@/features/hours/editor";
import { saveDraft } from "./actions";
import { profileSaveError } from "./save-error";
import type { Draft, DraftState } from "./schema";
import { profileRecoverySchema, type ProfileValues } from "./recovery-schema";
import { profileMessages } from "./messages";
import { setupMessages } from "./setup-messages";
import { AvatarPicker } from "./avatar-picker";
import type { AvatarCrop } from "./avatar-crop";

const subscribe = () => () => {};
const imageCodes = [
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
}: {
  locale: Locale;
  ownerId: string;
  draft: Draft | null;
}) {
  const t = setupMessages[locale];
  const p = profileMessages[locale];
  const router = useRouter();
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [step, setStep] = useState(draft?.onboardingStep ?? 0);
  const heading = useRef<HTMLHeadingElement>(null);
  const [saved, setSaved] = useState<ProfileValues>(() => ({
    fields: {
      displayName: draft?.displayName ?? "",
      slug: draft?.slug ?? "",
      description: draft?.description ?? "",
      categoryCode: draft?.categoryCode ?? "",
      phone: draft?.phone ?? "",
      whatsapp: draft?.whatsapp ?? "",
      themeColor: draft?.themeColor ?? "#245C46",
    },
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
  const { fields, hours } = recovery.value;
  const [revision, setRevision] = useState(draft?.revision ?? 0);
  const [avatar, setAvatar] = useState(draft?.avatarUrl ?? null);
  const [cover, setCover] = useState(draft?.coverUrl ?? null);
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
      if (!goingBack && !skipping) {
        if (step === 0) submitted.add("displayName");
        if (step === 2) submitted.add("themeColor");
        if (step === 5) {
          submitted.add("phone");
          submitted.add("whatsapp");
        }
      }
      const values = { ...saved, fields: { ...saved.fields } };
      for (const key of submitted) values.fields[key] = fields[key];
      const submitHours = step === 4 && !goingBack && !skipping;
      if (submitHours) values.hours = hours;
      if ([...values.fields.displayName.trim()].length < 2)
        return {
          status: "error",
          error: "invalid",
          fields: { displayName: true },
        };
      const target = intent === "back" ? Math.max(0, step - 1) : step + 1;
      const body = new FormData();
      for (const [key, value] of Object.entries(values.fields))
        body.set(key, value);
      body.set("revision", String(revision));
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
        setSaved(result.saved);
        const retained = {
          ...result.saved,
          fields: { ...result.saved.fields },
        };
        for (const key of Object.keys(fields) as (keyof typeof fields)[]) {
          const skipField =
            skipping &&
            ((step === 2 && key === "themeColor") ||
              (step === 5 && (key === "phone" || key === "whatsapp")));
          if (
            !submitted.has(key) &&
            !skipField &&
            fields[key] !== saved.fields[key]
          )
            retained.fields[key] = fields[key];
        }
        if (
          !submitHours &&
          !(skipping && step === 4) &&
          JSON.stringify(hours) !== JSON.stringify(saved.hours)
        )
          retained.hours = hours;
        recovery.setValue(retained, JSON.stringify(result.saved));
        setImageMessage(null);
        if (target === 6) {
          recovery.clear();
          startNavigationProgress();
          router.push(`/${locale}/dashboard`);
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

  async function upload(
    kind: "avatar" | "cover",
    file?: File,
    crop?: AvatarCrop,
  ) {
    if (!file) return false;
    if (file.size > 5 * 1024 * 1024) {
      setImageMessage("tooLarge");
      return false;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setImageMessage("invalidFile");
      return false;
    }
    setUploading(true);
    setImageMessage(null);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("kind", kind);
      body.set("revision", String(revision));
      if (crop) body.set("crop", JSON.stringify(crop));
      const response = await fetch("/api/images", { method: "POST", body });
      const result: { error?: string; revision?: number; url?: string | null } =
        await response.json();
      if (!response.ok || !result.revision) {
        setImageMessage(
          imageCodes.find((code) => code === result.error) ?? "unavailable",
        );
        return false;
      }
      setRevision(result.revision);
      if (kind === "avatar") setAvatar(result.url ?? null);
      else setCover(result.url ?? null);
      setImageMessage("imageSaved");
      return true;
    } catch {
      setImageMessage("unavailable");
      return false;
    } finally {
      setUploading(false);
    }
  }

  const mediaKind = step === 1 ? "avatar" : "cover";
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
        <p className="max-w-2xl text-foreground/70">{t.intro}</p>
      </header>
      <div
        className="flex flex-col gap-3"
        aria-label={`${t.step} ${step + 1} ${t.of} 6`}
      >
        <p className="text-sm font-medium">
          {t.step} {step + 1} {t.of} 6
        </p>
        <progress
          className="profile-completion block h-2 w-full"
          aria-label={`${t.step} ${step + 1} ${t.of} 6`}
          max={6}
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
                {step > 0 && (
                  <span className="text-xs text-foreground/60">
                    {t.optional}
                  </span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-foreground/70">
                {t.hints[step]}
              </p>
            </div>
            {step === 0 && (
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
            {(step === 1 || step === 3) && (
              <div className="flex flex-col gap-3">
                <label
                  htmlFor={`${mediaKind}-file`}
                  className="text-sm font-medium"
                >
                  {p[mediaKind]}
                </label>
                <AvatarPicker
                  kind={mediaKind}
                  currentUrl={mediaKind === "avatar" ? avatar : cover}
                  locale={locale}
                  disabled={busy}
                  busy={uploading}
                  error={
                    imageMessage && imageMessage !== "imageSaved"
                      ? p[imageMessage]
                      : null
                  }
                  describedBy="setup-image-hint"
                  onSelect={() => setImageMessage(null)}
                  onSave={(file, crop) => upload(mediaKind, file, crop)}
                />
                <p
                  id="setup-image-hint"
                  className="text-sm leading-relaxed text-foreground/70"
                >
                  {mediaKind === "avatar" ? p.avatarHint : p.coverHint}{" "}
                  {p.imageHint}
                </p>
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
            {step === 2 && (
              <fieldset id="themeColor" className="min-w-0">
                <legend className="sr-only">{p.themeColor}</legend>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {palettes.map((palette) => (
                    <label
                      key={palette.id}
                      data-palette={palette.id}
                      className="palette-choice flex min-h-14 cursor-pointer items-center gap-2 p-3 text-sm"
                    >
                      <input
                        type="radio"
                        name="themeColor"
                        value={palette.color}
                        checked={
                          paletteForColor(fields.themeColor).id === palette.id
                        }
                        onChange={() => update("themeColor", palette.color)}
                        className="size-4 shrink-0"
                      />
                      <span>{palette.name[locale]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {step === 4 && (
              <HoursEditor
                locale={locale}
                value={hours}
                onChange={(value) =>
                  recovery.setValue({ ...recovery.value, hours: value })
                }
                invalid={Boolean(state.fields?.workingHours)}
                showTitle={false}
              />
            )}
            {step === 5 && (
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
                        state.fields?.[key]
                          ? `${key}-error`
                          : "setup-contact-hint"
                      }
                    />
                    {state.fields?.[key] && (
                      <p
                        id={`${key}-error`}
                        className="mt-2 text-sm text-danger"
                      >
                        {p.phoneInvalid}
                      </p>
                    )}
                  </div>
                ))}
                <p
                  id="setup-contact-hint"
                  className="text-xs leading-relaxed text-foreground/70"
                >
                  {p.contactHint}
                </p>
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
                  {pending ? p.saving : step === 5 ? t.finish : t.next}
                </Button>
              </div>
              {step > 0 && (
                <Button
                  type="submit"
                  name="intent"
                  value="skip"
                  variant="ghost"
                  className="min-h-11 self-center"
                >
                  {step === 5 ? t.later : t.skip}
                </Button>
              )}
            </div>
          </fieldset>
          <p className="mt-5 text-xs leading-relaxed text-foreground/60">
            {t.saved}
          </p>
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
              {cover && (
                <Image
                  src={cover}
                  alt={p.cover}
                  fill
                  unoptimized
                  className="object-cover"
                />
              )}
            </div>
            <div className="px-5 pb-6">
              <div className="relative -mt-10 mb-4 flex size-20 items-center justify-center overflow-hidden rounded-full border-4 border-surface bg-background text-2xl font-semibold text-primary">
                {avatar ? (
                  <Image
                    src={avatar}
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
