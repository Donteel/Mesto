"use client";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { saveSiteTheme } from "./actions";
import { siteThemeMessages } from "./messages";
import { ThemePreview } from "./preview";
import type { SiteTheme } from "./registry";
import {
  ranges,
  themeModes,
  type SiteThemeSettings,
  type ThemeFormState,
  type ThemeMode,
} from "./settings";

const box = "rounded-xl border border-border bg-surface p-5";
const field =
  "mt-2 w-full min-w-0 rounded-md border border-border bg-background p-3";

/** Settings of one theme beside a live preview; nothing is public until saved. */
export function SiteThemeForm({
  locale,
  theme,
  initial,
}: {
  locale: Locale;
  theme: SiteTheme;
  initial: {
    mode: ThemeMode;
    starts_on: string;
    ends_on: string;
    settings: SiteThemeSettings;
  };
}) {
  const t = siteThemeMessages[locale];
  // Kept in state, so an error never wipes what was chosen.
  const [mode, setMode] = useState(initial.mode);
  const [dates, setDates] = useState({
    starts_on: initial.starts_on,
    ends_on: initial.ends_on,
  });
  const [settings, setSettings] = useState(initial.settings);
  const set = (patch: Partial<SiteThemeSettings>) =>
    setSettings((current) => ({ ...current, ...patch }));
  const [state, action, pending] = useActionState<ThemeFormState, FormData>(
    saveSiteTheme.bind(null, locale, theme.id),
    { error: null, count: 0 },
  );
  const check = (
    name: "colors" | "logo" | "decor" | "snow" | "snowOnPhones",
  ) => (
    <label className="flex min-h-11 items-center gap-2.5 text-sm">
      <input
        type="checkbox"
        name={name}
        value="yes"
        checked={settings[name]}
        onChange={(event) => set({ [name]: event.target.checked })}
        className="size-4 accent-primary"
      />
      {t.switches[name]}
    </label>
  );
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <form
        action={action}
        // React clears the fields after an action; the state puts them back.
        key={state.count}
        className="space-y-5"
      >
        <fieldset className={`min-w-0 space-y-1 ${box}`}>
          <legend className="sr-only">{t.mode}</legend>
          <p aria-hidden="true" className="font-semibold">
            {t.mode}
          </p>
          {themeModes.map((value) => (
            <label
              key={value}
              className="flex min-h-11 items-center gap-2.5 text-sm"
            >
              <input
                type="radio"
                name="mode"
                value={value}
                checked={mode === value}
                onChange={() => setMode(value)}
                className="size-4 accent-primary"
              />
              {t.modes[value]}
            </label>
          ))}
          {/* Hidden, not removed: the dates stay for the next time. */}
          <div
            className={mode === "auto" ? "grid grid-cols-2 gap-3" : "hidden"}
          >
            {(["starts_on", "ends_on"] as const).map((name) => (
              <label key={name} className="min-w-0 text-sm">
                {name === "starts_on" ? t.from : t.to}
                <input
                  type="date"
                  name={name}
                  value={dates[name]}
                  onChange={(event) =>
                    setDates((current) => ({
                      ...current,
                      [name]: event.target.value,
                    }))
                  }
                  className={field}
                />
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className={`min-w-0 ${box}`}>
          <legend className="sr-only">{t.parts}</legend>
          <p aria-hidden="true" className="font-semibold">
            {t.parts}
          </p>
          {check("colors")}
          {check("logo")}
          {check("decor")}
        </fieldset>
        <fieldset className={`min-w-0 space-y-1 ${box}`}>
          <legend className="sr-only">{t.snowTitle}</legend>
          <p aria-hidden="true" className="font-semibold">
            {t.snowTitle}
          </p>
          {check("snow")}
          {check("snowOnPhones")}
          {ranges.map((name) => (
            <label key={name} className="block py-1.5 text-sm">
              <span className="flex justify-between">
                {t.ranges[name]}
                <span aria-hidden="true">{settings[name]}</span>
              </span>
              <input
                type="range"
                name={name}
                min={1}
                max={100}
                value={settings[name]}
                onChange={(event) =>
                  set({ [name]: Number(event.target.value) })
                }
                className="mt-1 h-8 w-full accent-primary"
              />
            </label>
          ))}
        </fieldset>
        {state.error && (
          <p role="alert" className="text-sm text-danger">
            {t.errors[state.error]}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? t.saving : t.save}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setSettings(theme.defaults)}
          >
            {t.defaults}
          </Button>
        </div>
      </form>
      <div className="order-first min-w-0 lg:sticky lg:top-6 lg:order-none">
        <ThemePreview locale={locale} theme={theme} settings={settings} />
      </div>
    </div>
  );
}
