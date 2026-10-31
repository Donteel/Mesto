"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Locale } from "@/i18n/config";
import type { LocationOption } from "./schema";
import { LocationSelect } from "./select";
import { saveVisitorCity } from "./visitor-actions";
import { automaticCity } from "./automatic-city";
import { DEFAULT_VISITOR_CITY } from "./visitor";

const messages = {
  ru: {
    city: "Ваш город",
    title: "Выберите город",
    question: "Это ваш город?",
    detected: "Мы определили ваше местоположение",
    yes: "Да, всё верно",
    no: "Нет, изменить",
    apply: "Применить",
    close: "Закрыть",
    waiting: "Определяем город…",
    hint: "Покажем специалистов, которые работают в выбранном городе.",
    privacy: "Точные координаты не сохраняются и не передаются на сервер.",
    saveFailed: "Не удалось сохранить город. Попробуйте ещё раз.",
  },
  he: {
    city: "העיר שלכם",
    title: "בחירת יישוב",
    question: "זה היישוב שלכם?",
    detected: "זיהינו את המיקום שלכם",
    yes: "כן, נכון",
    no: "לא, לשנות",
    apply: "החלה",
    close: "סגירה",
    waiting: "מזהים את היישוב…",
    hint: "נציג אנשי מקצוע שנותנים שירות ביישוב שנבחר.",
    privacy: "המיקום המדויק אינו נשמר ואינו נשלח לשרת.",
    saveFailed: "לא הצלחנו לשמור את היישוב. נסו שוב.",
  },
};
type Mode = "locating" | "confirm" | "manual" | "fallback" | "closed";

export function VisitorCityControl({
  locale,
  code,
  options,
  hasPreference,
}: {
  locale: Locale;
  code: string;
  options: LocationOption[];
  hasPreference: boolean;
}) {
  const t = messages[locale];
  const [state, setState] = useState<{
    mode: Mode;
    chosen: string;
    error: string;
  }>({ mode: hasPreference ? "closed" : "locating", chosen: code, error: "" });
  const [pending, startTransition] = useTransition();
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  useEffect(() => {
    if (hasPreference) return;
    let active = true;
    void automaticCity(options.map((option) => option.code)).then((city) => {
      if (active)
        setState((current) =>
          current.mode !== "locating"
            ? current
            : {
                mode: city ? "confirm" : "fallback",
                chosen: city ?? DEFAULT_VISITOR_CITY,
                error: "",
              },
        );
    });
    return () => {
      active = false;
    };
  }, [hasPreference, options]);
  useEffect(() => {
    if (state.mode !== "fallback") return;
    let active = true;
    void saveVisitorCity(DEFAULT_VISITOR_CITY)
      .then(() => {
        if (active) {
          setState({ mode: "closed", chosen: DEFAULT_VISITOR_CITY, error: "" });
        }
      })
      .catch(() => {
        if (active)
          setState({ mode: "closed", chosen: DEFAULT_VISITOR_CITY, error: "" });
      });
    return () => {
      active = false;
    };
  }, [state.mode]);
  const save = (value: string) =>
    startTransition(async () => {
      try {
        if (!(await saveVisitorCity(value))) throw new Error("city");
        setState({ mode: "closed", chosen: value, error: "" });
        if (pathname === `/${locale}`) {
          const query = new URLSearchParams(params.toString());
          query.set("view", "catalog");
          query.set("city", value);
          query.delete("page");
          router.replace(`${pathname}?${query}`, { scroll: false });
        } else router.refresh();
      } catch {
        setState((current) => ({ ...current, error: t.saveFailed }));
      }
    });
  const opened = state.mode === "confirm" || state.mode === "manual";
  const close = () =>
    hasPreference
      ? setState({ mode: "closed", chosen: code, error: "" })
      : save(DEFAULT_VISITOR_CITY);
  return (
    <div
      className="relative text-sm"
      onKeyDown={(event) => {
        if (event.key === "Escape" && opened) {
          event.preventDefault();
          close();
        }
      }}
    >
      <button
        type="button"
        data-visitor-city-toggle
        aria-haspopup="dialog"
        aria-expanded={opened}
        aria-controls="visitor-city-dialog"
        aria-label={`${t.city}: ${options.find((option) => option.code === code)?.label ?? ""}`}
        disabled={pending || state.mode === "fallback"}
        onClick={() =>
          opened
            ? close()
            : setState({ mode: "manual", chosen: code, error: "" })
        }
        className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-xs font-medium"
      >
        <span aria-hidden="true">⌖</span>
        <span className="max-w-40 truncate">
          {options.find((option) => option.code === code)?.label}
        </span>
        <span aria-hidden="true">⌄</span>
      </button>
      {state.mode === "locating" && (
        <span aria-live="polite" className="sr-only">
          {t.waiting}
        </span>
      )}
      {opened && (
        <div
          id="visitor-city-dialog"
          role="dialog"
          aria-label={state.mode === "confirm" ? t.question : t.title}
          className="fixed inset-x-4 top-24 z-50 max-h-[75dvh] overflow-y-auto rounded-2xl border border-border bg-surface p-4 shadow-xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-80"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">
              {state.mode === "confirm" ? t.question : t.title}
            </h2>
            <button
              type="button"
              aria-label={t.close}
              disabled={pending}
              onClick={close}
              className="size-9 rounded-lg hover:bg-muted"
            >
              ×
            </button>
          </div>
          {state.mode === "confirm" ? (
            <>
              <p className="mt-2 text-xs text-foreground/70">{t.detected}</p>
              <p className="mt-3 text-xl font-semibold">
                {options.find((option) => option.code === state.chosen)?.label}
              </p>
              <button
                type="button"
                disabled={pending}
                onClick={() => save(state.chosen)}
                className="mt-4 min-h-11 w-full rounded-xl bg-primary px-3 py-2 text-primary-foreground"
              >
                {t.yes}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  setState((current) => ({
                    ...current,
                    mode: "manual",
                    error: "",
                  }))
                }
                className="mt-2 min-h-11 w-full rounded-xl border border-border px-3 py-2"
              >
                {t.no}
              </button>
            </>
          ) : (
            <>
              <p className="mt-2 text-xs leading-5 text-foreground/70">
                {t.hint}
              </p>
              <fieldset disabled={pending} className="mt-3 min-w-0">
                <label htmlFor="visitor-city" className="text-xs font-medium">
                  {t.city}
                </label>
                <LocationSelect
                  locale={locale}
                  id="visitor-city"
                  name="visitorCity"
                  options={options}
                  value={state.chosen}
                  onChange={(chosen) =>
                    setState((current) => ({ ...current, chosen }))
                  }
                  emptyLabel={t.title}
                />
                <button
                  type="button"
                  disabled={
                    !options.some((option) => option.code === state.chosen)
                  }
                  onClick={() => save(state.chosen)}
                  className="mt-3 min-h-11 w-full rounded-xl bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50"
                >
                  {t.apply}
                </button>
              </fieldset>
            </>
          )}
          {state.error && (
            <p role="alert" className="mt-3 text-xs text-danger">
              {state.error}
            </p>
          )}
          <p className="mt-3 text-xs leading-5 text-foreground/60">
            {t.privacy}
          </p>
        </div>
      )}
    </div>
  );
}
