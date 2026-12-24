"use client";
import { palettes, paletteForColor } from "@/features/appearance/palettes";

import {
  useActionState,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SaveToast } from "@/components/ui/save-toast";
import type { Locale } from "@/i18n/config";
import { saveProfileSection } from "./section-actions";
import { EditTargetProvider, editorApi } from "./edit-target";
import {
  mergeProfileSection,
  sectionPayload,
  createSettingsNavigationStore,
  settingsSections,
  type SettingsSection,
} from "./settings-sections";
import { profileSaveError } from "./save-error";
import { profileMessages } from "./messages";
import { normalizeSlug, slugProblem } from "./slug";
import type { Draft, DraftState, ReferenceOption } from "./schema";
import { PublicationPanel } from "./publication-panel";
import { publicationGaps } from "./publication-schema";
import { WorksEditor } from "@/features/works/editor";
import type { WorkItem } from "@/features/works/schema";
import { loadCityField, ServiceAreaEditor } from "@/features/locations/editor";
import { CategorySelect } from "@/features/categories/select";
import type { ServiceArea } from "@/features/locations/schema";
import { HoursEditor, loadWeekFields } from "@/features/hours/editor";
import type { WorkingHours } from "@/features/hours/schema";
import { ProductsEditor } from "@/features/products/editor";
import type { ProductItem } from "@/features/products/schema";
import { useTabDraft } from "@/components/forms/use-tab-draft";
import { RecoveryNotice } from "@/components/forms/recovery-notice";
import { profileRecoverySchema, type ProfileValues } from "./recovery-schema";
import { profileCompleteness } from "./onboarding";
import { setupMessages } from "./setup-messages";
import { photoErrorCodes } from "@/features/uploads/messages";
import { AvatarPicker } from "./avatar-picker";
import type { AvatarCrop } from "./avatar-crop";

type Fields = ProfileValues["fields"];
const uploadCodes = [
  ...photoErrorCodes,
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
const subscribeSection = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  window.addEventListener("popstate", listener);
  return () => {
    window.removeEventListener("hashchange", listener);
    window.removeEventListener("popstate", listener);
  };
};
const readSectionHash = () => window.location.hash;
// Fields that show their own error, in page order.
const errorFields = [
  "displayName",
  "slug",
  "description",
  "descriptionExtra",
  "phone",
  "whatsapp",
  "categoryCode",
] as const;
// Reaching for a section starts its download a moment before it opens.
const preload: Partial<Record<SettingsSection, () => Promise<unknown>>> = {
  contacts: loadCityField,
  hours: loadWeekFields,
};
const warmUp = (name: SettingsSection) => {
  preload[name]?.().catch(() => {});
};
const initialSection = () => "appearance" as const;

export function ProfileEditor({
  ownerId,
  locale,
  draft,
  cities,
  categories,
  works,
  products,
  editOwner = null,
}: {
  ownerId: string;
  /** Set when an administrator edits another specialist's profile. */
  editOwner?: string | null;
  locale: Locale;
  draft: Draft | null;
  cities: ReferenceOption[];
  categories: ReferenceOption[];
  works: WorkItem[];
  products: ProductItem[];
}) {
  const t = profileMessages[locale];
  const [navigation] = useState(() =>
    createSettingsNavigationStore(readSectionHash, subscribeSection),
  );
  const section = useSyncExternalStore(
    navigation.subscribe,
    navigation.getSnapshot,
    initialSection,
  );
  const [resultSection, setResultSection] = useState<SettingsSection | null>(
    null,
  );
  const ready = useSyncExternalStore(subscribeReady, clientReady, serverReady);
  const [savedValues, setSavedValues] = useState(() => ({
    fields: {
      slug: draft?.slug ?? "",
      displayName: draft?.displayName ?? "",
      description: draft?.description ?? "",
      categoryCode: draft?.categoryCode ?? "",
      descriptionExtra: draft?.descriptionExtra ?? "",
      extraCategories: (draft?.extraCategories ?? []).join(","),
      byAppointment: draft?.byAppointment ? "true" : "",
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
  const fields = recovery.value.fields;
  const [publishedSlug, setPublishedSlug] = useState(
    draft?.publishedSlug ?? null,
  );
  const sectionChanged = (name: SettingsSection) =>
    JSON.stringify(
      mergeProfileSection(savedValues, { fields, hours, area }, name),
    ) !== JSON.stringify(savedValues);
  const dirty = recovery.conflict || settingsSections.some(sectionChanged);
  const [mediaStaged, setMediaStaged] = useState(
    draft?.pendingSections
      ? draft.pendingSections.includes("appearance")
      : Boolean(
          draft?.publishedSlug && draft.publishedRevision !== draft.revision,
        ),
  );
  const [catalogStaged, setCatalogStaged] = useState(
    draft?.pendingSections
      ? draft.pendingSections.includes("catalog")
      : Boolean(
          draft?.publishedSlug && draft.publishedRevision !== draft.revision,
        ),
  );
  const [worksDirty, setWorksDirty] = useState(false);
  const [productDirty, setProductDirty] = useState(false);
  // Sections whose edits are not saved yet; publishing waits for all of them.
  const unsavedSections = settingsSections.filter(
    (name) =>
      sectionChanged(name) ||
      (name === "appearance" && mediaStaged) ||
      (name === "catalog" && (catalogStaged || worksDirty || productDirty)),
  );
  const activeDirty =
    recovery.conflict ||
    sectionChanged(section) ||
    (section === "appearance" && mediaStaged) ||
    (section === "catalog" && catalogStaged);
  const [uploading, setUploading] = useState(false);
  const [workBusy, setWorkBusy] = useState(false);
  const [productBusy, setProductBusy] = useState(false);
  const [imageMessage, setImageMessage] = useState<ImageMessage | null>(null);
  // On a visible page a new photo, work or service goes live at once, as on
  // the owner's own page; form fields still wait for "Save changes".
  async function applyToPublic(
    name: "appearance" | "catalog",
    nextRevision: number,
  ) {
    if (!publishedSlug) return;
    const form = new FormData();
    form.set("section", name);
    form.set("revision", String(nextRevision));
    if (name === "appearance") {
      form.set("slug", savedValues.fields.slug);
      form.set("displayName", savedValues.fields.displayName);
      form.set("description", savedValues.fields.description);
      form.set("themeColor", savedValues.fields.themeColor);
    } else form.set("categoryCode", savedValues.fields.categoryCode);
    if (editOwner) form.set("editOwner", editOwner);
    try {
      const result = await saveProfileSection(locale, { status: "idle" }, form);
      if (result.status !== "saved" || !result.revision) return;
      setRevision(result.revision);
      if (name === "appearance") setMediaStaged(false);
      else setCatalogStaged(false);
    } catch {
      /* Stays marked unsaved; "Save changes" applies it. */
    }
  }
  const [avatarUrl, setAvatarUrl] = useState(draft?.avatarUrl ?? null);
  const [coverUrl, setCoverUrl] = useState(draft?.coverUrl ?? null);
  // Fields changed since the last save: their old error no longer applies.
  const [edited, setEdited] = useState<(keyof Fields)[]>([]);
  const [state, action, pending] = useActionState(
    async (previous: DraftState, data: FormData) => {
      let result: DraftState;
      try {
        setResultSection(section);
        setEdited([]);
        const payload = sectionPayload(data, section);
        if (editOwner) payload.set("editOwner", editOwner);
        result = await saveProfileSection(locale, previous, payload);
      } catch (error) {
        return profileSaveError(error);
      }
      if (result.revision) setRevision(result.revision);
      if (result.status === "saved" && result.saved) {
        const nextSaved = mergeProfileSection(
          savedValues,
          result.saved,
          section,
        );
        const nextLocal = mergeProfileSection(
          { fields, hours, area },
          result.saved,
          section,
        );
        setSavedValues(nextSaved);
        recovery.setValue(nextLocal, JSON.stringify(nextSaved));
        if (section === "appearance") {
          setMediaStaged(false);
          // A visible profile moves to its new address on Save.
          setPublishedSlug((current) =>
            current ? (result.saved?.fields.slug ?? current) : current,
          );
        }
        if (section === "catalog") setCatalogStaged(false);
      }
      return result;
    },
    { status: "idle" } satisfies DraftState,
  );
  const idle = ready && !pending && !uploading && !workBusy && !productBusy;
  useEffect(() => {
    if (!idle || !publishedSlug) return;
    const name = mediaStaged
      ? "appearance"
      : catalogStaged && !worksDirty && !productDirty
        ? "catalog"
        : null;
    if (name) void Promise.resolve().then(() => applyToPublic(name, revision));
    // applyToPublic reads the latest saved values when it runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    idle,
    publishedSlug,
    mediaStaged,
    catalogStaged,
    worksDirty,
    productDirty,
  ]);
  const completeness = profileCompleteness({
    ...fields,
    ...area,
    avatarUrl,
    coverUrl,
  });
  // Publication reads the saved profile, so check saved values, not edits.
  const savedGaps = publicationGaps({
    display_name: savedValues.fields.displayName,
    description: savedValues.fields.description,
    category_code: savedValues.fields.categoryCode,
    categoryActive: true,
    service_country: savedValues.area.serviceCountry,
    service_city_codes: savedValues.area.serviceCities,
    service_region_codes: savedValues.area.serviceRegions,
    phone: savedValues.fields.phone,
    whatsapp: savedValues.fields.whatsapp,
  });
  const inputClass =
    "mt-2 w-full rounded-md border border-border bg-surface px-3 py-2.5 focus-visible:outline-2 focus-visible:outline-primary aria-invalid:border-danger";
  const update = (name: keyof Fields, value: string) => {
    setEdited((names) => (names.includes(name) ? names : [...names, name]));
    recovery.setValue({
      ...recovery.value,
      fields: { ...fields, [name]: value },
    });
  };
  const failed = (name: keyof Fields) =>
    resultSection === section && Boolean(state.fields?.[name]);
  // What is wrong with a field now. It replaces the field's hint.
  const problemOf = (name: keyof Fields): string | null => {
    if (name === "slug") {
      const problem = slugProblem(fields.slug);
      // Wrong characters show while typing; the rest waits for Save.
      const typing = problem === "characters" || problem === "link";
      if (problem && (failed(name) || (typing && fields.slug !== "")))
        return t.slugProblems[problem];
      return failed(name) && !edited.includes(name) ? t.slugTaken : null;
    }
    if (!failed(name) || edited.includes(name)) return null;
    if (name === "phone" || name === "whatsapp")
      return noContacts ? null : t.phoneInvalid;
    if (name === "categoryCode") return t.categoryInvalid;
    if (name === "displayName") return setupMessages[locale].nameError;
    if (name === "description" && !fields.description.trim())
      return t.descriptionRequired;
    return t.fieldError;
  };
  const noContacts = !fields.phone.trim() && !fields.whatsapp.trim();
  const contactMissing = failed("phone") && failed("whatsapp") && noContacts;
  const errorFor = (name: keyof Fields) => {
    const problem = problemOf(name);
    return problem ? (
      <p id={`${name}-error`} role="alert" className="mt-2 text-sm text-danger">
        {problem}
      </p>
    ) : null;
  };
  // Save sits below the form: bring the first wrong field into view.
  useEffect(() => {
    if (state.status !== "error" || !state.fields) return;
    const field = errorFields.find((name) => state.fields?.[name]);
    const element = field && document.getElementById(field);
    if (!element) return;
    element.scrollIntoView({ block: "center" });
    element.focus({ preventScroll: true });
  }, [state]);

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
      const response = await fetch(editorApi("/api/images", editOwner), {
        method: "POST",
        body,
      });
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
      setMediaStaged(true);
      setImageMessage(publishedSlug ? null : "imageSaved");
      return true;
    } catch {
      setImageMessage("unavailable");
      return false;
    } finally {
      setUploading(false);
    }
  }

  return (
    <EditTargetProvider value={editOwner}>
      <section className="profile-editor pb-8">
        <Link
          href={
            editOwner ? `/${locale}/admin/profiles` : `/${locale}/dashboard`
          }
          className="text-sm underline underline-offset-4"
        >
          {editOwner ? t.adminBack : t.back}
        </Link>
        <h1 className="mt-5 text-3xl font-semibold">
          {editOwner ? t.adminEdit : draft ? t.settingsTitle : t.create}
        </h1>
        <p className="mt-3 max-w-2xl leading-relaxed text-foreground/70">
          {editOwner ? t.adminIntro : t.intro}
        </p>
        {completeness.percent < 100 && (
          <div className="mt-5 max-w-2xl space-y-2" aria-label={t.completion}>
            <p className="text-sm font-medium">
              {t.completion}: {completeness.percent}%
            </p>
            <progress
              className="profile-completion block h-2 w-full"
              aria-label={t.completion}
              max={100}
              value={completeness.percent}
            />
            <p className="text-sm text-foreground/70">
              {`${t.remaining} ${completeness.missing.map((key) => setupMessages[locale].sections[key]).join(", ")}.`}
            </p>
            {dirty && !recovery.unavailable && (
              <p className="text-xs text-foreground/70">{t.tabDraft}</p>
            )}
          </div>
        )}
        <RecoveryNotice locale={locale} recovery={recovery} />
        <div className="editor-layout mt-8 grid items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <nav
            aria-label={t.settingsNavigation}
            className="grid grid-cols-2 gap-2 lg:sticky lg:top-6 lg:grid-cols-1"
          >
            {settingsSections.map((name) => (
              <a
                key={name}
                href={`#${name}`}
                onPointerEnter={() => warmUp(name)}
                onFocus={() => warmUp(name)}
                aria-current={section === name ? "page" : undefined}
                className={`flex min-h-11 items-center rounded-xl px-4 py-3 text-sm ${section === name ? "bg-primary/10 font-semibold text-primary" : "text-foreground/70 hover:bg-surface"}`}
              >
                {t.sections[name]}
                {unsavedSections.includes(name) && (
                  <span
                    className="ms-2 inline-block size-2 shrink-0 rounded-full bg-danger"
                    aria-label={t.unsavedSection}
                  />
                )}
              </a>
            ))}
          </nav>
          <div className="min-w-0 space-y-6">
            <form
              id="profile-section-form"
              action={action}
              noValidate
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
                  (section === "catalog" && (productDirty || worksDirty))
                }
                className="min-w-0 space-y-5"
              >
                <input type="hidden" name="revision" value={revision} />
                <h2 id="settings-heading" className="editor-section-title">
                  {t.sections[section]}
                </h2>
                <fieldset
                  id="appearance"
                  data-settings-panel="appearance"
                  hidden={section !== "appearance"}
                  disabled={section !== "appearance"}
                  aria-labelledby="settings-heading"
                  className="min-w-0 space-y-5"
                >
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
                        onBlur={
                          name === "slug"
                            ? () => {
                                const slug = normalizeSlug(fields.slug);
                                if (slug !== fields.slug) update(name, slug);
                              }
                            : undefined
                        }
                        maxLength={max}
                        dir={name === "slug" ? "ltr" : "auto"}
                        autoComplete={name === "displayName" ? "name" : "off"}
                        placeholder={name === "slug" ? "anna_haifa" : undefined}
                        autoCapitalize={name === "slug" ? "none" : undefined}
                        spellCheck={name === "slug" ? false : undefined}
                        className={`${inputClass} ${name === "slug" ? "lowercase" : ""}`}
                        aria-invalid={Boolean(problemOf(name))}
                        aria-describedby={
                          problemOf(name)
                            ? `${name}-error`
                            : name === "slug"
                              ? "slug-hint"
                              : undefined
                        }
                      />
                      {name === "slug" && !problemOf(name) && (
                        <p
                          id="slug-hint"
                          className="mt-2 text-sm text-foreground/70"
                        >
                          {t.slugHint}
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
                      onChange={(event) =>
                        update("description", event.target.value)
                      }
                      rows={6}
                      maxLength={3000}
                      dir="auto"
                      className={inputClass}
                      aria-invalid={Boolean(problemOf("description"))}
                      aria-describedby={
                        problemOf("description")
                          ? "description-error"
                          : undefined
                      }
                    />
                    {errorFor("description")}
                  </div>
                  <div>
                    <label htmlFor="descriptionExtra" className="font-medium">
                      {t.descriptionExtra}
                    </label>
                    <textarea
                      id="descriptionExtra"
                      name="descriptionExtra"
                      value={fields.descriptionExtra}
                      onChange={(event) =>
                        update("descriptionExtra", event.target.value)
                      }
                      rows={4}
                      maxLength={3000}
                      dir="auto"
                      className={inputClass}
                      aria-invalid={Boolean(problemOf("descriptionExtra"))}
                      aria-describedby={
                        problemOf("descriptionExtra")
                          ? "descriptionExtra-error"
                          : undefined
                      }
                    />
                    {errorFor("descriptionExtra")}
                  </div>
                  <div className="editor-media space-y-5">
                    <h2 className="editor-section-title">
                      {locale === "ru" ? "Фото и обложка" : "תמונות הפרופיל"}
                    </h2>
                    {!revision && (
                      <p className="text-sm text-foreground/70">
                        {t.saveFirst}
                      </p>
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
                    {(!imageMessage || imageMessage === "imageSaved") && (
                      <p
                        id="image-hint"
                        className="text-xs leading-relaxed text-foreground/70"
                      >
                        {t.imageHint}
                      </p>
                    )}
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
                              checked={
                                paletteForColor(fields.themeColor).id === p.id
                              }
                              onChange={() => update("themeColor", p.color)}
                            />
                            <span>{p.name[locale]}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    {errorFor("themeColor")}
                  </div>
                </fieldset>
                <fieldset
                  id="contacts"
                  data-settings-panel="contacts"
                  hidden={section !== "contacts"}
                  disabled={section !== "contacts"}
                  aria-labelledby="settings-heading"
                  className="min-w-0 space-y-5"
                >
                  <ServiceAreaEditor
                    active={section === "contacts"}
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
                          aria-invalid={
                            contactMissing || Boolean(problemOf(name))
                          }
                          aria-describedby={
                            problemOf(name) ? `${name}-error` : "contact-hint"
                          }
                        />
                        {errorFor(name)}
                      </div>
                    ))}
                  </div>
                  {contactMissing ? (
                    <p
                      id="contact-hint"
                      role="alert"
                      className="text-sm text-danger"
                    >
                      {setupMessages[locale].contactRequired}
                    </p>
                  ) : (
                    !problemOf("phone") &&
                    !problemOf("whatsapp") && (
                      <p
                        id="contact-hint"
                        className="text-xs leading-relaxed text-foreground/70"
                      >
                        {t.contactHint}
                      </p>
                    )
                  )}
                </fieldset>
                <fieldset
                  id="hours"
                  data-settings-panel="hours"
                  hidden={section !== "hours"}
                  disabled={section !== "hours"}
                  aria-labelledby="settings-heading"
                  className="min-w-0 space-y-5"
                >
                  <HoursEditor
                    active={section === "hours"}
                    locale={locale}
                    value={hours}
                    onChange={(next) => {
                      recovery.setValue({ ...recovery.value, hours: next });
                    }}
                    invalid={Boolean(state.fields?.workingHours)}
                  />
                  <input
                    type="hidden"
                    name="byAppointment"
                    value={fields.byAppointment === "true" ? "true" : "false"}
                  />
                  <label className="flex min-h-11 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={fields.byAppointment === "true"}
                      onChange={(event) =>
                        update(
                          "byAppointment",
                          event.target.checked ? "true" : "",
                        )
                      }
                      className="size-5 shrink-0"
                    />
                    <span>{t.byAppointment}</span>
                  </label>
                </fieldset>
                <fieldset
                  id="catalog"
                  data-settings-panel="catalog"
                  hidden={section !== "catalog"}
                  disabled={section !== "catalog"}
                  aria-labelledby="settings-heading"
                  className="min-w-0 space-y-5"
                >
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
                      invalid={Boolean(problemOf("categoryCode"))}
                    />
                    {errorFor("categoryCode")}
                  </div>
                  <input
                    type="hidden"
                    name="extraCategories"
                    value={fields.extraCategories}
                  />
                  {[0, 1].map((index) => {
                    const extras = fields.extraCategories
                      .split(",")
                      .filter(Boolean);
                    if (index > extras.length) return null;
                    return (
                      <div key={index}>
                        <label
                          htmlFor={`extraCategory${index}`}
                          className="font-medium"
                        >
                          {t.extraCategory}
                        </label>
                        <CategorySelect
                          locale={locale}
                          options={categories.filter(
                            (option) =>
                              option.code !== fields.categoryCode &&
                              (option.code === extras[index] ||
                                !extras.includes(option.code)),
                          )}
                          id={`extraCategory${index}`}
                          name={`extraCategory${index}`}
                          value={extras[index] ?? ""}
                          onChange={(value) => {
                            const next = [...extras];
                            if (value) next[index] = value;
                            else next.splice(index, 1);
                            update(
                              "extraCategories",
                              next.filter(Boolean).slice(0, 2).join(","),
                            );
                          }}
                          emptyLabel={t.choose}
                          invalid={Boolean(state.fields?.extraCategories)}
                        />
                      </div>
                    );
                  })}
                </fieldset>
              </fieldset>
            </form>
            <div hidden={section !== "catalog"} className="space-y-6">
              <WorksEditor
                recoveryKey={`${recoveryKey}:works`}
                locale={locale}
                initial={works}
                revision={revision}
                disabled={
                  !ready || pending || uploading || productBusy || productDirty
                }
                dirty={false}
                onChange={(next) => {
                  setRevision(next);
                  setCatalogStaged(true);
                }}
                onBusy={setWorkBusy}
                onDirty={setWorksDirty}
              />
              <ProductsEditor
                recoveryKey={`${recoveryKey}:products`}
                locale={locale}
                initial={products}
                revision={revision}
                disabled={!ready || pending || uploading || workBusy}
                dirty={worksDirty}
                onChange={(next) => {
                  setRevision(next);
                  // A hidden page has nothing public to update.
                  if (publishedSlug) setCatalogStaged(true);
                }}
                onBusy={setProductBusy}
                onDirty={setProductDirty}
              />
            </div>
            <div
              className="space-y-4 border-t border-border pt-5"
              aria-label={t.sections[section]}
            >
              {!pending &&
                !(resultSection === section && state.status === "error") &&
                (activeDirty ||
                  resultSection !== section ||
                  state.status !== "saved") && (
                  <p className="text-sm text-foreground/70" role="status">
                    {activeDirty ? t.unsavedSection : t.noChanges}
                  </p>
                )}
              <SaveToast
                message={
                  resultSection === section &&
                  state.status === "saved" &&
                  !activeDirty
                    ? publishedSlug
                      ? t.savedPublished
                      : t.saved
                    : null
                }
                trigger={state}
              />
              <div role="status" aria-live="polite">
                {resultSection === section &&
                  state.status === "error" &&
                  state.error &&
                  !errorFields.some((name) => state.fields?.[name]) && (
                    <p className="text-sm text-danger">{t[state.error]}</p>
                  )}
                {resultSection === section &&
                  state.error === "outdated" &&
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
              {settingsSections.map((name) => (
                <div key={name} hidden={section !== name}>
                  <Button
                    form="profile-section-form"
                    type="submit"
                    aria-label={t.save + ": " + t.sections[name]}
                    disabled={
                      !ready ||
                      recovery.conflict ||
                      section !== name ||
                      pending ||
                      uploading ||
                      workBusy ||
                      productBusy ||
                      (section === "catalog" && (productDirty || worksDirty)) ||
                      (revision > 0 && !activeDirty)
                    }
                    className="w-full sm:w-auto"
                  >
                    {pending ? t.saving : t.save}
                  </Button>
                </div>
              ))}
            </div>
            <div className="mt-8">
              <PublicationPanel
                locale={locale}
                revision={revision}
                publishedSlug={publishedSlug}
                section={section}
                missing={savedGaps}
                unsaved={unsavedSections.map((name) => ({
                  name,
                  label: t.sections[name],
                }))}
                blocked={draft?.moderationBlocked ?? false}
                dirty={
                  dirty ||
                  worksDirty ||
                  productDirty ||
                  mediaStaged ||
                  catalogStaged
                }
                busy={!ready || pending || uploading || workBusy || productBusy}
                onResult={(result) => {
                  setPublishedSlug(result.publishedSlug ?? null);
                  if (result.status === "published") {
                    setMediaStaged(false);
                    setCatalogStaged(false);
                  }
                }}
              />
            </div>
          </div>
        </div>
      </section>
    </EditTargetProvider>
  );
}
