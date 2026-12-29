"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { startNavigationProgress } from "@/components/layout/navigation-progress";
import type { Locale } from "@/i18n/config";
import type { LocationOption } from "./schema";
import { LocationSelect } from "./select";
import { saveVisitorCity } from "./visitor-actions";
import { automaticCity } from "./automatic-city";
import {
  loadLocationOptions,
  useLocationOptions,
} from "./use-location-options";
import { DEFAULT_VISITOR_CITY } from "./visitor";
import { BUSY_RETRY_MS, cityPromptDelay, visitorBusy } from "./city-prompt";
import { useCookieState } from "@/features/cookies/store";
import {
  beginBackgroundCityDefault,
  manualCityPreferred,
  preferManualCity,
} from "./visitor-preference";
import { Dialog } from "@base-ui/react/dialog";
import styles from "./visitor-control.module.css";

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
    saving: "Сохраняем…",
    saveFailed: "Не удалось сохранить город. Попробуйте ещё раз.",
  },
  he: {
    city: "העיר שלכם",
    title: "בחירת יישוב",
    question: "זה היישוב שלכם?",
    detected: "זיהינו את המיקום שלכם",
    yes: "כן, נכון",
    no: "לא, לשנות",
    apply: "שמירה",
    close: "סגירה",
    waiting: "מזהים את היישוב…",
    saving: "שומרים…",
    saveFailed: "לא הצלחנו לשמור את היישוב. נסו שוב.",
  },
};
type Mode =
  "waiting" | "locating" | "confirm" | "manual" | "fallback" | "closed";

export function VisitorCityControl({
  locale,
  code,
  options: initialOptions,
  hasPreference,
}: {
  locale: Locale;
  code: string;
  options: LocationOption[];
  hasPreference: boolean;
}) {
  const t = messages[locale];
  // The page sends only the chosen city; the full list arrives when idle.
  const options = useLocationOptions(locale, initialOptions);
  const popup = useRef<HTMLDivElement>(null);
  const [instant, setInstant] = useState(false);
  const [state, setState] = useState<{
    mode: Mode;
    chosen: string;
    error: string;
  }>({ mode: hasPreference ? "closed" : "waiting", chosen: code, error: "" });
  const cookies = useCookieState();
  const [pending, startTransition] = useTransition();
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  useEffect(() => {
    if (hasPreference) return;
    const delay = cityPromptDelay(cookies, Date.now());
    if (delay === null) return;
    let active = true;
    let timer = setTimeout(ask, delay);
    function ask() {
      if (manualCityPreferred()) return;
      if (visitorBusy()) {
        timer = setTimeout(ask, BUSY_RETRY_MS);
        return;
      }
      setState((current) =>
        current.mode === "waiting" ? { ...current, mode: "locating" } : current,
      );
      locate();
    }
    function locate() {
      void loadLocationOptions(locale)
        .catch(() => initialOptions)
        .then((list) => automaticCity(list.map((option) => option.code)))
        .then((city) => {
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
    }
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [hasPreference, locale, initialOptions, cookies]);
  useEffect(() => {
    if (state.mode !== "fallback") return;
    let active = true;
    const controller = beginBackgroundCityDefault();
    if (!controller) return;
    // A background preference must not trigger a Server Action layout refresh
    // while the visitor is opening the picker or filling another form.
    void fetch("/api/visitor-city/default", {
      method: "POST",
      signal: controller.signal,
    })
      .then(() => {
        if (active) {
          setState((current) =>
            current.mode === "fallback"
              ? { mode: "closed", chosen: DEFAULT_VISITOR_CITY, error: "" }
              : current,
          );
        }
      })
      .catch(() => {
        if (active)
          setState((current) =>
            current.mode === "fallback"
              ? { mode: "closed", chosen: DEFAULT_VISITOR_CITY, error: "" }
              : current,
          );
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [state.mode]);
  const save = (value: string) =>
    startTransition(async () => {
      preferManualCity();
      try {
        if (!(await saveVisitorCity(value))) throw new Error("city");
        setState({ mode: "closed", chosen: value, error: "" });
        if (pathname === `/${locale}`) {
          const query = new URLSearchParams(params.toString());
          query.set("view", "catalog");
          query.set("city", value);
          query.delete("page");
          if (query.toString() !== params.toString()) startNavigationProgress();
          router.replace(`${pathname}?${query}`, { scroll: false });
        } else router.refresh();
      } catch {
        setState((current) => ({ ...current, error: t.saveFailed }));
      }
    });
  const label = options.find((option) => option.code === code)?.label ?? "";
  const [name, ...rest] = label.split(" — ");
  const opened = state.mode === "confirm" || state.mode === "manual";
  // Dismissing the picker is a local action. Only an explicit confirmation
  // should save a preference or depend on the availability of the backend.
  const close = () => setState({ mode: "closed", chosen: code, error: "" });
  return (
    <Dialog.Root
      open={opened}
      onOpenChange={(open, event) => {
        if (pending) {
          event.cancel();
          return;
        }
        setInstant(
          event.event.type.startsWith("key") ||
            (event.event.type === "click" &&
              "detail" in event.event &&
              event.event.detail === 0),
        );
        if (open) {
          preferManualCity();
          setState({ mode: "manual", chosen: code, error: "" });
        } else close();
      }}
    >
      <Dialog.Trigger
        data-visitor-city-toggle
        aria-label={t.city + ": " + label}
        disabled={pending}
        className={styles.trigger}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="size-4 shrink-0"
        >
          <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
        <span className="max-w-40 truncate">
          {name}
          {/* Phones have room for «Тель-Авив» only, not «Тель-Авив — Яффо». */}
          {rest.length > 0 && (
            <span className="max-sm:hidden"> — {rest.join(" — ")}</span>
          )}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          className="size-4 shrink-0"
        >
          <path d="m7 10 5 5 5-5" />
        </svg>
      </Dialog.Trigger>
      {state.mode === "locating" && (
        <span aria-live="polite" className="sr-only">
          {t.waiting}
        </span>
      )}
      <Dialog.Portal>
        <Dialog.Backdrop
          data-instant={instant || undefined}
          className={styles.backdrop}
        />
        <Dialog.Viewport className={styles.viewport}>
          <Dialog.Popup
            ref={popup}
            data-instant={instant || undefined}
            initialFocus={popup}
            dir={locale === "he" ? "rtl" : "ltr"}
            aria-busy={pending}
            className={styles.popup}
          >
            <div className="flex items-start justify-between gap-4">
              <Dialog.Title className="pt-2 text-xl font-semibold tracking-tight">
                {state.mode === "confirm" ? t.question : t.title}
              </Dialog.Title>
              <Dialog.Close
                aria-label={t.close}
                disabled={pending}
                className={styles.close}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  className="size-5"
                >
                  <path d="m6 6 12 12M6 18 18 6" />
                </svg>
              </Dialog.Close>
            </div>
            {state.mode === "confirm" && (
              <Dialog.Description className={styles.description}>
                {t.detected}
              </Dialog.Description>
            )}
            {state.mode === "confirm" ? (
              <>
                <p className="mt-5 text-3xl font-semibold leading-tight tracking-tight">
                  {
                    options.find((option) => option.code === state.chosen)
                      ?.label
                  }
                </p>
                <div className="mt-6 space-y-2">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => save(state.chosen)}
                    className={styles.primary}
                  >
                    {pending ? t.saving : t.yes}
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
                    className={styles.secondary}
                  >
                    {t.no}
                  </button>
                </div>
              </>
            ) : (
              <fieldset disabled={pending} className="mt-5 min-w-0">
                <label htmlFor="visitor-city" className="text-sm font-medium">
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
                  label={t.city}
                />
                <button
                  type="button"
                  disabled={
                    !options.some((option) => option.code === state.chosen)
                  }
                  onClick={() => save(state.chosen)}
                  className={styles.primary + " mt-5"}
                >
                  {pending ? t.saving : t.apply}
                </button>
              </fieldset>
            )}
            <span aria-live="polite" className="sr-only">
              {pending ? t.saving : ""}
            </span>
            {state.error && (
              <p role="alert" className="mt-3 text-sm text-danger">
                {state.error}
              </p>
            )}
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
