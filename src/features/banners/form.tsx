"use client";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { SaveToast } from "@/components/ui/save-toast";
import { direction, type Locale } from "@/i18n/config";
import type { Database } from "@/types/database";
import { saveBanner } from "./actions";
import { SideBanner } from "./card";
import { BannerImageField } from "./image-field";
import { FeedBanner } from "./feed-card";
import { bannerMessages } from "./messages";
import {
  bannerIcons,
  bannerImage,
  BODY_LIMIT,
  BUTTON_LIMIT,
  TITLE_LIMIT,
  type BannerIcon,
} from "./presentation";
import type { BannerFormState } from "./schema";

export type BannerRow = Database["public"]["Tables"]["site_banners"]["Row"];
const field = "mt-2 w-full rounded-md border border-border bg-background p-3";
const box = "rounded-xl border border-border bg-surface p-5";

/** New banner (no `banner`) or an existing one, with a live preview. */
export function BannerForm({
  locale,
  banner,
  today,
}: {
  locale: Locale;
  banner?: BannerRow;
  /** Date line of the feed preview. */
  today: { iso: string; ru: string; he: string };
}) {
  const t = bannerMessages[locale];
  // Kept in state, so an error never wipes what was typed.
  const [value, setValue] = useState({
    title_ru: banner?.title_ru ?? "",
    title_he: banner?.title_he ?? "",
    body_ru: banner?.body_ru ?? "",
    body_he: banner?.body_he ?? "",
    button_ru: banner?.button_ru ?? "",
    button_he: banner?.button_he ?? "",
    image_ru: banner?.image_ru ?? "",
    image_he: banner?.image_he ?? "",
    url: banner?.url ?? "",
    icon: (banner?.icon ?? "news") as BannerIcon,
    show_sides: banner?.show_sides ?? true,
    show_feed: banner?.show_feed ?? true,
    active: banner?.active ?? true,
    starts_on: banner?.starts_on ?? "",
    ends_on: banner?.ends_on ?? "",
  });
  const set = (patch: Partial<typeof value>) =>
    setValue((current) => ({ ...current, ...patch }));
  const [state, action, pending] = useActionState(
    saveBanner.bind(null, locale),
    { status: "idle", count: 0 } satisfies BannerFormState as BannerFormState,
  );
  const [uploads, setUploads] = useState(0);
  const picture = value.image_ru || value.image_he;
  const languages = [
    ["ru", t.russian],
    ["he", t.hebrew],
  ] as const;
  const check = (
    name: "show_sides" | "show_feed" | "active",
    label: string,
  ) => (
    <label className="flex items-center gap-2.5 text-sm">
      <input
        type="checkbox"
        name={name}
        value="yes"
        checked={value[name]}
        onChange={(event) => set({ [name]: event.target.checked })}
        className="size-4 accent-primary"
      />
      {label}
    </label>
  );
  return (
    <div className="space-y-8">
      <form
        action={action}
        // React clears checkboxes after an action; the state puts them back.
        key={state.count}
        className="space-y-5"
      >
        {banner && <input type="hidden" name="id" value={banner.id} />}
        <div className="grid gap-5 lg:grid-cols-2">
          {languages.map(([language, label]) => (
            <fieldset
              key={language}
              lang={language}
              dir={direction(language)}
              className={`min-w-0 space-y-4 ${box}`}
            >
              <legend className="sr-only">{label}</legend>
              <p aria-hidden="true" className="font-semibold">
                {label}
              </p>
              <label className="block text-sm">
                {t.heading}
                <input
                  name={`title_${language}`}
                  required
                  maxLength={TITLE_LIMIT}
                  value={value[`title_${language}`]}
                  onChange={(event) =>
                    set({ [`title_${language}`]: event.target.value })
                  }
                  className={field}
                />
              </label>
              <label className="block text-sm">
                {t.text}
                <textarea
                  name={`body_${language}`}
                  required={!picture}
                  rows={4}
                  maxLength={BODY_LIMIT}
                  value={value[`body_${language}`]}
                  onChange={(event) =>
                    set({ [`body_${language}`]: event.target.value })
                  }
                  className={field}
                />
              </label>
              <label className="block text-sm">
                {t.button}
                <input
                  name={`button_${language}`}
                  maxLength={BUTTON_LIMIT}
                  required={Boolean(value.url.trim())}
                  value={value[`button_${language}`]}
                  onChange={(event) =>
                    set({ [`button_${language}`]: event.target.value })
                  }
                  className={field}
                />
              </label>
              <BannerImageField
                locale={locale}
                name={`image_${language}`}
                value={value[`image_${language}`]}
                onChange={(name) => set({ [`image_${language}`]: name })}
                onBusy={(busy) =>
                  setUploads((count) => count + (busy ? 1 : -1))
                }
              />
            </fieldset>
          ))}
        </div>
        <div className={`grid gap-5 sm:grid-cols-2 ${box}`}>
          <label className="min-w-0 text-sm">
            {t.url}
            <input
              name="url"
              dir="ltr"
              inputMode="url"
              maxLength={500}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={value.url}
              onChange={(event) => set({ url: event.target.value })}
              className={`${field} text-start`}
            />
          </label>
          <label className="min-w-0 text-sm">
            {t.icon}
            <select
              name="icon"
              value={value.icon}
              onChange={(event) =>
                set({ icon: event.target.value as BannerIcon })
              }
              className={field}
            >
              {bannerIcons.map((icon) => (
                <option key={icon} value={icon}>
                  {t.icons[icon]}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0 text-sm">
            {t.from}
            <input
              type="date"
              name="starts_on"
              value={value.starts_on}
              onChange={(event) => set({ starts_on: event.target.value })}
              className={field}
            />
          </label>
          <label className="min-w-0 text-sm">
            {t.to}
            <input
              type="date"
              name="ends_on"
              value={value.ends_on}
              onChange={(event) => set({ ends_on: event.target.value })}
              className={field}
            />
          </label>
          <fieldset className="space-y-3">
            <legend className="mb-3 text-sm font-medium">{t.places}</legend>
            {check("show_sides", t.sides)}
            {check("show_feed", t.feed)}
          </fieldset>
          <div className="self-end">{check("active", t.active)}</div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={pending || uploads > 0}>
            {pending ? t.saving : t.save}
          </Button>
          {state.status === "error" && state.error && (
            <p role="alert" className="text-sm text-danger">
              {t.errors[state.error]}
            </p>
          )}
          <SaveToast
            message={state.status === "saved" ? t.saved : null}
            trigger={state.count}
          />
        </div>
      </form>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{t.preview}</h2>
        {/* Buttons are only drawn here: `inert` keeps them from being used. */}
        <div inert className="grid gap-5 lg:grid-cols-2">
          {languages.map(([language]) => {
            const view = {
              code: "00000000",
              icon: value.icon,
              title: value[`title_${language}`] || t.heading,
              body: value[`body_${language}`] || (picture ? "" : t.text),
              image: bannerImage(value[`image_${language}`] || picture),
              link: value.url.trim()
                ? {
                    href: "#",
                    label: value[`button_${language}`] || t.button,
                    external: true,
                  }
                : null,
              since: today.iso,
            };
            return (
              <div
                key={language}
                lang={language}
                dir={direction(language)}
                className="flex min-w-0 flex-wrap items-start gap-4"
              >
                {value.show_sides && (
                  <div className="w-44 shrink-0">
                    <SideBanner locale={language} banner={view} />
                  </div>
                )}
                {value.show_feed && (
                  <div className="min-w-64 flex-1">
                    <FeedBanner
                      locale={language}
                      banner={view}
                      date={today[language]}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
