"use client";
import { palettes, paletteForColor } from "@/features/appearance/palettes";

import { useActionState, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { saveDraft } from "./actions";
import { profileSaveError } from "./save-error";
import { profileMessages } from "./messages";
import type { Draft, DraftState, ReferenceOption } from "./schema";
import { PublicationPanel } from "./publication-panel";
import { WorksEditor } from "@/features/works/editor";
import type { WorkItem } from "@/features/works/schema";
import { ServiceAreaEditor } from "@/features/locations/editor";
import { CategorySelect } from "@/features/categories/select";
import type { ServiceArea } from "@/features/locations/schema";
import { HoursEditor } from "@/features/hours/editor";
import type { WorkingHours } from "@/features/hours/schema";
import { ProductsEditor } from "@/features/products/editor";
import type { ProductItem } from "@/features/products/schema";
import { useTabDraft } from "@/components/forms/use-tab-draft";
import { RecoveryNotice } from "@/components/forms/recovery-notice";
import { profileRecoverySchema } from "./recovery-schema";
import { profileCompletion } from "./onboarding";
import { AvatarPicker } from "./avatar-picker";
import type { AvatarCrop } from "./avatar-crop";

type Fields = Pick<
  Draft,
  | "slug"
  | "displayName"
  | "description"
  | "categoryCode"
  | "phone"
  | "whatsapp"
  | "themeColor"
>;
const uploadCodes = [
  "invalidFile",
  "tooLarge",
  "busy",
  "conflict",
  "saveFirst",
  "unavailable",
  "unauthorized",
  "forbidden",
] as const;
type ImageMessage = (typeof uploadCodes)[number] | "imageSaved";
const subscribeReady = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function ProfileEditor({
  ownerId,
  locale,
  draft,
  cities,
  categories,
  works,
  products,
}: {
  ownerId: string;
  locale: Locale;
  draft: Draft | null;
  cities: ReferenceOption[];
  categories: ReferenceOption[];
  works: WorkItem[];
  products: ProductItem[];
}) {
  const t = profileMessages[locale];
  const ready = useSyncExternalStore(subscribeReady, clientReady, serverReady);
  const [savedValues, setSavedValues] = useState(() => ({
    fields: {
      slug: draft?.slug ?? "",
      displayName: draft?.displayName ?? "",
      description: draft?.description ?? "",
      categoryCode: draft?.categoryCode ?? "",
      phone: draft?.phone ?? "",
      whatsapp: draft?.whatsapp ?? "",
      themeColor: draft?.themeColor ?? "#245C46",
    } satisfies Fields,
    hours: draft?.workingHours ?? (null as WorkingHours),
    area: {
      serviceCountry: draft?.serviceCountry ?? false,
      serviceCities: draft?.serviceCities ?? [],
      serviceRegions: draft?.serviceRegions ?? [],
    } satisfies ServiceArea,
  }));
  const recoveryKey = `mesto:profile-draft:${ownerId}`;
  const recovery = useTabDraft(recoveryKey, savedValues, profileRecoverySchema);
  const { hours, area } = recovery.value;
  const [revision, setRevision] = useState(draft?.revision ?? 0);
  const [slugLocked, setSlugLocked] = useState(draft?.slugLocked ?? false);
  // Another tab can publish while local text is unsaved. Keep the newly locked
  // server address while recovering every other field.
  const fields = {
    ...recovery.value.fields,
    slug: slugLocked ? savedValues.fields.slug : recovery.value.fields.slug,
  };
  const [publishedSlug, setPublishedSlug] = useState(
    draft?.publishedSlug ?? null,
  );
  const [publishedRevision, setPublishedRevision] = useState(
    draft?.publishedRevision ?? null,
  );
  const fingerprint = JSON.stringify({
    fields,
    hours,
    area: {
      ...area,
      serviceCities: [...area.serviceCities].sort(),
      serviceRegions: [...area.serviceRegions].sort(),
    },
  });
  const dirty =
    recovery.conflict ||
    fingerprint !==
      JSON.stringify({
        ...savedValues,
        area: {
          ...savedValues.area,
          serviceCities: [...savedValues.area.serviceCities].sort(),
          serviceRegions: [...savedValues.area.serviceRegions].sort(),
        },
      });
  const [uploading, setUploading] = useState(false);
  const [workBusy, setWorkBusy] = useState(false);
  const [worksDirty, setWorksDirty] = useState(false);
  const [productBusy, setProductBusy] = useState(false);
  const [productDirty, setProductDirty] = useState(false);
  const [imageMessage, setImageMessage] = useState<ImageMessage | null>(null);
  const [avatarUrl, setAvatarUrl] = useState(draft?.avatarUrl ?? null);
  const [coverUrl, setCoverUrl] = useState(draft?.coverUrl ?? null);
  const [state, action, pending] = useActionState(
    async (previous: DraftState, data: FormData) => {
      let result: DraftState;
      try {
        result = await saveDraft(locale, previous, data);
      } catch (error) {
        return profileSaveError(error);
      }
      if (result.revision) setRevision(result.revision);
      if (result.status === "saved" && result.saved) {
        setSavedValues(result.saved);
        recovery.clear();
      }
      return result;
    },
    { status: "idle" } satisfies DraftState,
  );
  const completed = profileCompletion({ ...fields, ...area });
  const completedCount = completed.filter(Boolean).length;
  const inputClass =
    "mt-2 w-full rounded-md border border-border bg-surface px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-primary aria-invalid:border-danger";
  const update = (name: keyof Fields, value: string) => {
    recovery.setValue({
      ...recovery.value,
      fields: { ...fields, [name]: value },
    });
  };
  const errorFor = (name: keyof Fields) =>
    state.fields?.[name] ? (
      <p id={`${name}-error`} className="mt-2 text-sm text-danger">
        {name === "slug"
          ? state.error === "slugTaken"
            ? t.slugTaken
            : slugLocked
              ? t.slugLocked
              : t.slugInvalid
          : name === "phone" || name === "whatsapp"
            ? t.phoneInvalid
            : name === "categoryCode"
              ? t.categoryInvalid
              : t.fieldError}
      </p>
    ) : null;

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
      const data: { error?: string; revision?: number; url?: string | null } =
        await response.json();
      if (!response.ok || !data.revision) {
        setImageMessage(
          uploadCodes.find((code) => code === data.error) ?? "unavailable",
        );
        return false;
      }
      setRevision(data.revision);
      if (kind === "avatar") setAvatarUrl(data.url ?? null);
      else setCoverUrl(data.url ?? null);
      setImageMessage("imageSaved");
      return true;
    } catch {
      setImageMessage("unavailable");
      return false;
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="profile-editor pb-8">
      <Link
        href={`/${locale}/dashboard`}
        className="text-sm underline underline-offset-4"
      >
        {t.back}
      </Link>
      <h1 className="mt-5 text-3xl font-semibold">
        {draft ? t.edit : t.create}
      </h1>
      <p className="mt-3 max-w-2xl leading-relaxed text-foreground/70">
        {t.intro}
      </p>
      <div className="mt-5 max-w-2xl space-y-2" aria-label={t.completion}>
        <p className="text-sm font-medium">
          {t.completion}: {completedCount} / 4
        </p>
        <progress
          className="profile-completion block h-2 w-full"
          aria-label={t.completion}
          max={4}
          value={completedCount}
        />
        <p className="text-sm text-foreground/70">
          {completed.every(Boolean)
            ? t.readyToPublish
            : `${t.remaining} ${[t.displayName, t.description, t.categoryCode, t.serviceArea].filter((_, i) => !completed[i]).join(", ")}.`}
        </p>
        {dirty && !recovery.unavailable && (
          <p className="text-xs text-foreground/70">{t.tabDraft}</p>
        )}
      </div>
      <RecoveryNotice locale={locale} recovery={recovery} />
      <div className="editor-layout mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
        <form
          action={action}
          className="space-y-5 surface-card rounded-[1.5rem] border border-border bg-surface p-5 sm:p-7"
        >
          <fieldset
            disabled={
              !ready ||
              recovery.conflict ||
              pending ||
              uploading ||
              workBusy ||
              productBusy ||
              productDirty
            }
            className="min-w-0 space-y-5"
          >
            <input type="hidden" name="revision" value={revision} />
            <h2 className="editor-section-title">
              {locale === "ru" ? "Основная информация" : "פרטים בסיסיים"}
            </h2>
            {(
              [
                { name: "displayName", max: 100 },
                { name: "slug", max: 60 },
              ] as const
            ).map(({ name, max }) => (
              <div key={name}>
                <label htmlFor={name} className="font-medium">
                  {t[name]}
                </label>
                <input
                  id={name}
                  name={name}
                  value={fields[name]}
                  onChange={(event) => update(name, event.target.value)}
                  maxLength={max}
                  minLength={name === "slug" ? 3 : undefined}
                  readOnly={name === "slug" && slugLocked}
                  dir={name === "slug" ? "ltr" : "auto"}
                  autoComplete={name === "displayName" ? "name" : "off"}
                  placeholder={name === "slug" ? "my-profile" : undefined}
                  autoCapitalize={name === "slug" ? "none" : undefined}
                  spellCheck={name === "slug" ? false : undefined}
                  className={inputClass}
                  aria-invalid={Boolean(state.fields?.[name])}
                  aria-describedby={
                    state.fields?.[name]
                      ? `${name}-error`
                      : name === "slug"
                        ? "slug-hint"
                        : undefined
                  }
                />
                {name === "slug" && (
                  <p
                    id="slug-hint"
                    className="mt-2 text-xs leading-relaxed text-foreground/70"
                  >
                    {slugLocked
                      ? t.slugLocked
                      : `${t.slugOptional} ${t.slugHint}`}
                  </p>
                )}
                {errorFor(name)}
              </div>
            ))}
            <div>
              <label htmlFor="description" className="font-medium">
                {t.description}
              </label>
              <textarea
                id="description"
                name="description"
                value={fields.description}
                onChange={(event) => update("description", event.target.value)}
                rows={6}
                maxLength={3000}
                dir="auto"
                className={inputClass}
                aria-invalid={Boolean(state.fields?.description)}
                aria-describedby={
                  state.fields?.description ? "description-error" : undefined
                }
              />
              {errorFor("description")}
            </div>
            <div className="editor-media space-y-5">
              <h2 className="editor-section-title">
                {locale === "ru" ? "Фото и обложка" : "תמונות הפרופיל"}
              </h2>
              {!revision && (
                <p className="text-sm text-foreground/70">{t.saveFirst}</p>
              )}
              {(["avatar", "cover"] as const).map((kind) => (
                <div key={kind}>
                  <label htmlFor={`${kind}-file`} className="font-medium">
                    {t[kind]}
                  </label>
                  <AvatarPicker
                    kind={kind}
                    currentUrl={kind === "avatar" ? avatarUrl : coverUrl}
                    locale={locale}
                    disabled={
                      !ready ||
                      !revision ||
                      pending ||
                      uploading ||
                      workBusy ||
                      productBusy ||
                      productDirty
                    }
                    busy={uploading}
                    error={
                      imageMessage && imageMessage !== "imageSaved"
                        ? t[imageMessage]
                        : null
                    }
                    describedBy={`${kind}-hint image-hint`}
                    onSelect={() => setImageMessage(null)}
                    onSave={(file, crop) => upload(kind, file, crop)}
                  />
                  <p
                    id={`${kind}-hint`}
                    className="mt-2 text-sm leading-relaxed text-foreground/70"
                  >
                    {kind === "avatar" ? t.avatarHint : t.coverHint}
                  </p>
                </div>
              ))}
              <p
                id="image-hint"
                className="text-xs leading-relaxed text-foreground/70"
              >
                {t.imageHint}
              </p>
              <div role="status" aria-live="polite">
                {uploading && <p className="text-sm">{t.uploading}</p>}
                {imageMessage && (
                  <p
                    className={`text-sm ${imageMessage === "imageSaved" ? "text-primary" : "text-danger"}`}
                  >
                    {t[imageMessage]}
                  </p>
                )}
              </div>
            </div>
            <h2 className="editor-section-title">
              {locale === "ru"
                ? "Услуги и территория работы"
                : "שירותים ואזורי שירות"}
            </h2>
            <div>
              <label htmlFor="categoryCode" className="font-medium">
                {t.categoryCode}
              </label>
              <CategorySelect
                locale={locale}
                options={categories}
                id="categoryCode"
                name="categoryCode"
                value={fields.categoryCode}
                onChange={(value) => update("categoryCode", value)}
                emptyLabel={t.choose}
                invalid={Boolean(state.fields?.categoryCode)}
              />
              {errorFor("categoryCode")}
            </div>
            <HoursEditor
              locale={locale}
              value={hours}
              onChange={(next) => {
                recovery.setValue({ ...recovery.value, hours: next });
              }}
              invalid={Boolean(state.fields?.workingHours)}
            />
            <ServiceAreaEditor
              locale={locale}
              cities={cities}
              area={area}
              onChange={(next) => {
                recovery.setValue({ ...recovery.value, area: next });
              }}
              invalid={Boolean(
                state.fields?.serviceCities ||
                state.fields?.serviceRegions ||
                state.fields?.serviceCountry,
              )}
            />
            <h2 className="editor-section-title">
              {locale === "ru" ? "Контакты" : "פרטי קשר"}
            </h2>
            <div className="grid gap-5 sm:grid-cols-2">
              {(["phone", "whatsapp"] as const).map((name) => (
                <div key={name}>
                  <label htmlFor={name} className="font-medium">
                    {t[name]}
                  </label>
                  <input
                    id={name}
                    name={name}
                    type="tel"
                    autoComplete={name === "phone" ? "tel" : "off"}
                    value={fields[name]}
                    onChange={(event) => update(name, event.target.value)}
                    maxLength={40}
                    dir="ltr"
                    className={inputClass}
                    aria-invalid={Boolean(state.fields?.[name])}
                    aria-describedby={
                      state.fields?.[name] ? `${name}-error` : "contact-hint"
                    }
                  />
                  {errorFor(name)}
                </div>
              ))}
            </div>
            <p
              id="contact-hint"
              className="text-xs leading-relaxed text-foreground/70"
            >
              {t.contactHint}
            </p>
            <div>
              <fieldset id="themeColor">
                <legend className="font-medium">
                  {locale === "ru" ? "Стиль профиля" : "סגנון הפרופיל"}
                </legend>
                <p className="mt-1 text-sm text-foreground/70">
                  {locale === "ru"
                    ? "Фон, карточки и оформление профиля. Светлый и тёмный режим подстраиваются под выбор посетителя."
                    : "הרקע, הכרטיסים ועיצוב הפרופיל. מצב בהיר או כהה לפי בחירת המבקר."}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {palettes.map((p) => (
                    <label
                      key={p.id}
                      data-palette={p.id}
                      className="palette-choice flex cursor-pointer items-center gap-2 p-4 text-sm"
                    >
                      <input
                        type="radio"
                        name="themeColor"
                        value={p.color}
                        checked={paletteForColor(fields.themeColor).id === p.id}
                        onChange={() => update("themeColor", p.color)}
                      />
                      <span>{p.name[locale]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {errorFor("themeColor")}
            </div>
            <div role="status" aria-live="polite">
              {state.status === "saved" && !dirty && (
                <p className="text-sm text-primary">
                  {publishedSlug ? t.savedPublished : t.saved}
                </p>
              )}
              {state.status === "error" && state.error && (
                <p className="text-sm text-danger">{t[state.error]}</p>
              )}
              {state.error === "outdated" &&
                (recovery.unavailable ? (
                  <p className="text-sm text-danger">{t.copyBeforeReload}</p>
                ) : (
                  <Button
                    type="button"
                    onClick={() => window.location.reload()}
                  >
                    {t.reloadEditor}
                  </Button>
                ))}
            </div>
            <Button
              type="submit"
              disabled={
                pending ||
                uploading ||
                workBusy ||
                productBusy ||
                productDirty ||
                (revision > 0 && !dirty)
              }
              className="w-full sm:w-auto"
            >
              {pending ? t.saving : t.save}
            </Button>
          </fieldset>
        </form>
        <aside className="space-y-6">
          <div
            className="profile-skin profile-panel overflow-hidden surface-card rounded-[1.5rem] border border-border bg-surface"
            data-palette={paletteForColor(fields.themeColor).id}
            aria-label={t.preview}
          >
            <div className="profile-cover relative h-36">
              {coverUrl && (
                <Image
                  src={coverUrl}
                  alt={t.cover}
                  fill
                  unoptimized
                  className="object-cover"
                />
              )}
            </div>
            <div className="relative px-6 pb-7">
              <div className="relative -mt-10 mb-5 size-20 overflow-hidden rounded-full border-4 border-surface bg-background">
                {avatarUrl && (
                  <Image
                    src={avatarUrl}
                    alt={t.avatar}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                )}
              </div>
              <p className="text-xs font-medium text-foreground/70">
                {t.preview}
              </p>
              <h2
                dir="auto"
                className="mt-2 text-2xl font-semibold break-words"
              >
                {fields.displayName || t.placeholderName}
              </h2>
              <p className="mt-2 text-sm text-foreground/70">
                {[
                  categories.find(
                    (category) => category.code === fields.categoryCode,
                  )?.label,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <p
                dir="auto"
                className="mt-5 whitespace-pre-wrap break-words text-foreground/80"
              >
                {fields.description || t.placeholderDescription}
              </p>
              {(fields.phone || fields.whatsapp) && (
                <div className="mt-5 space-y-2 text-sm">
                  <p dir="ltr">{fields.phone}</p>
                  <p dir="ltr">
                    {fields.whatsapp && `WhatsApp: ${fields.whatsapp}`}
                  </p>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
      <WorksEditor
        recoveryKey={`${recoveryKey}:works`}
        locale={locale}
        initial={works}
        revision={revision}
        disabled={!ready || pending || uploading || productBusy || productDirty}
        dirty={dirty}
        onChange={setRevision}
        onBusy={setWorkBusy}
        onDirty={setWorksDirty}
      />
      <ProductsEditor
        recoveryKey={`${recoveryKey}:products`}
        locale={locale}
        initial={products}
        revision={revision}
        disabled={!ready || pending || uploading || workBusy}
        dirty={dirty || worksDirty}
        onChange={setRevision}
        onBusy={setProductBusy}
        onDirty={setProductDirty}
      />
      <div className="mt-8">
        <PublicationPanel
          locale={locale}
          revision={revision}
          publishedRevision={publishedRevision}
          publishedSlug={publishedSlug}
          blocked={draft?.moderationBlocked ?? false}
          dirty={dirty || worksDirty || productDirty}
          busy={!ready || pending || uploading || workBusy || productBusy}
          onResult={(result) => {
            setPublishedSlug(result.publishedSlug ?? null);
            setPublishedRevision(result.publishedRevision ?? null);
            setSlugLocked(Boolean(result.slugLocked));
          }}
        />
      </div>
    </section>
  );
}
