"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Locale } from "@/i18n/config";
import type { LocationOption } from "./schema";
import { LocationSelect } from "./select";
import { saveVisitorCity } from "./visitor-actions";

const messages = {
  ru: {
    city: "Ваш город",
    title: "Выберите город",
    apply: "Применить",
    locate: "Определить мой город",
    waiting: "Определяем город…",
    close: "Закрыть",
    hint: "Покажем специалистов, которые работают в вашем городе. Можно выбрать город вручную или разрешить геолокацию.",
    privacy:
      "Определяем ближайший населённый пункт на вашем устройстве. Точные координаты не сохраняются и не передаются на сервер.",
    failed: "Не удалось определить город. Выберите его вручную.",
    denied:
      "Доступ к местоположению запрещён. Разрешите геолокацию в настройках браузера и устройства или выберите город вручную.",
    unsupported:
      "Этот браузер не поддерживает определение местоположения. Откройте сайт в другом браузере или выберите город вручную.",
    unavailable:
      "Браузер не смог получить местоположение. Попробуйте ещё раз или выберите город вручную.",
    timeout:
      "Не удалось получить местоположение вовремя. Попробуйте ещё раз или выберите город вручную.",
    insecure:
      "Для определения города откройте сайт по защищённому адресу HTTPS или выберите город вручную.",
    nearby: "Населённые пункты рядом",
    confirm:
      "Геолокация приблизительная. Проверьте город и нажмите «Применить».",
    saveFailed: "Не удалось сохранить город. Попробуйте ещё раз.",
  },
  he: {
    city: "העיר שלכם",
    title: "בחירת יישוב",
    apply: "החלה",
    locate: "זיהוי היישוב שלי",
    waiting: "מזהים את היישוב…",
    close: "סגירה",
    hint: "נציג אנשי מקצוע שנותנים שירות ביישוב שלכם. אפשר לבחור יישוב או לאפשר גישה למיקום.",
    privacy:
      "היישוב הקרוב מזוהה במכשיר שלכם. המיקום המדויק אינו נשמר ואינו נשלח לשרת.",
    failed: "לא הצלחנו לזהות את היישוב. בחרו אותו מהרשימה.",
    denied:
      "הגישה למיקום נחסמה. אפשרו גישה בהגדרות הדפדפן והמכשיר או בחרו יישוב ידנית.",
    unsupported:
      "הדפדפן הזה אינו תומך בזיהוי מיקום. פתחו בדפדפן אחר או בחרו יישוב ידנית.",
    unavailable: "הדפדפן לא הצליח לקבל מיקום. נסו שוב או בחרו יישוב ידנית.",
    timeout: "קבלת המיקום ארכה יותר מדי זמן. נסו שוב או בחרו יישוב ידנית.",
    insecure:
      "לזיהוי היישוב פתחו את האתר בכתובת HTTPS מאובטחת או בחרו יישוב ידנית.",
    nearby: "יישובים בסביבה",
    confirm: "זיהוי המיקום משוער. בדקו את היישוב ולחצו על החלה.",
    saveFailed: "לא הצלחנו לשמור את היישוב. נסו שוב.",
  },
};

export function VisitorCityControl({
  locale,
  code,
  options,
}: {
  locale: Locale;
  code: string;
  options: LocationOption[];
}) {
  const t = messages[locale];
  const [chosen, setChosen] = useState(code);
  const [error, setError] = useState("");
  const [locating, setLocating] = useState(false);
  const [nearby, setNearby] = useState<string[]>([]);
  const [selectionVersion, setSelectionVersion] = useState(0);
  const [pending, startTransition] = useTransition();
  const details = useRef<HTMLDetailsElement>(null);
  const requestId = useRef(0);
  useEffect(
    () => () => {
      requestId.current++;
    },
    [],
  );
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const busy = pending || locating;
  const save = (value: string) =>
    startTransition(async () => {
      setError("");
      if (!(await saveVisitorCity(value))) {
        setError(t.saveFailed);
        return;
      }
      setChosen(value);
      if (details.current) details.current.open = false;
      if (pathname === `/${locale}`) {
        const query = new URLSearchParams(params.toString());
        query.set("view", "catalog");
        query.set("city", value);
        query.delete("page");
        router.replace(`${pathname}?${query}`, { scroll: false });
        document.getElementById("catalog")?.scrollIntoView({ block: "start" });
      } else router.refresh();
    });
  const locate = () => {
    setError("");
    setNearby([]);
    if (!window.isSecureContext) {
      setError(t.insecure);
      return;
    }
    if (!navigator.geolocation) {
      setError(t.unsupported);
      return;
    }
    setLocating(true);
    const request = ++requestId.current;
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const { nearbyCities } = await import("./geolocation");
          if (request !== requestId.current) return;
          const candidates =
            coords.accuracy <= 10000
              ? nearbyCities(
                  coords.latitude,
                  coords.longitude,
                  options.map((option) => option.code),
                )
              : [];
          if (candidates.length) {
            setNearby(candidates);
            setChosen(candidates.includes(code) ? code : candidates[0]);
            setSelectionVersion((value) => value + 1);
          } else setError(t.failed);
        } catch {
          if (request === requestId.current) setError(t.failed);
        } finally {
          if (request === requestId.current) setLocating(false);
        }
      },
      (error) => {
        if (request !== requestId.current) return;
        setLocating(false);
        setError(
          error.code === 1
            ? t.denied
            : error.code === 3
              ? t.timeout
              : t.unavailable,
        );
      },
      { timeout: 15000, maximumAge: 60000, enableHighAccuracy: true },
    );
  };
  return (
    <details
      ref={details}
      className="relative text-sm"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          if (details.current) {
            details.current.open = false;
            details.current.querySelector("summary")?.focus();
          }
        }
      }}
      onToggle={(event) => {
        if (event.currentTarget.open) {
          setChosen(code);
          setNearby([]);
          setError("");
        } else {
          requestId.current++;
          setLocating(false);
        }
      }}
    >
      <summary
        className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-xs font-medium"
        aria-label={`${t.city}: ${options.find((option) => option.code === code)?.label ?? ""}`}
      >
        <span aria-hidden="true">⌖</span>
        <span className="max-w-40 truncate">
          {options.find((option) => option.code === code)?.label}
        </span>
        <span aria-hidden="true">⌄</span>
      </summary>
      <div
        role="dialog"
        aria-label={t.title}
        className="fixed inset-x-4 top-24 z-50 max-h-[75dvh] overflow-y-auto rounded-2xl border border-border bg-surface p-4 shadow-xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-80"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">{t.title}</h2>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => {
              if (details.current) details.current.open = false;
            }}
            className="size-9 rounded-lg hover:bg-muted"
          >
            ×
          </button>
        </div>
        <p className="mt-2 text-xs leading-5 text-foreground/70">{t.hint}</p>
        <fieldset disabled={busy} className="mt-3 min-w-0">
          <label htmlFor="visitor-city" className="text-xs font-medium">
            {t.city}
          </label>
          <LocationSelect
            key={selectionVersion}
            locale={locale}
            id="visitor-city"
            name="visitorCity"
            options={options}
            value={chosen}
            onChange={setChosen}
            emptyLabel={t.title}
          />
          {nearby.length > 0 && (
            <div className="mt-3 space-y-2">
              <p role="status" className="text-xs leading-5 text-foreground/70">
                {t.confirm}
              </p>
              <label
                htmlFor="visitor-nearby"
                className="block text-xs font-medium"
              >
                {t.nearby}
              </label>
              <select
                id="visitor-nearby"
                value={nearby.includes(chosen) ? chosen : ""}
                onChange={(event) => {
                  setChosen(event.target.value);
                  setSelectionVersion((value) => value + 1);
                }}
                className="w-full min-w-0 rounded-xl border border-border bg-background px-3 py-3 text-base"
              >
                <option value="">{t.title}</option>
                {nearby.map((city) => (
                  <option key={city} value={city}>
                    {options.find((option) => option.code === city)?.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button
            type="button"
            disabled={!options.some((option) => option.code === chosen)}
            onClick={() => save(chosen)}
            className="mt-3 min-h-11 w-full rounded-xl bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50"
          >
            {t.apply}
          </button>
          <button
            type="button"
            onClick={locate}
            className="mt-2 min-h-11 w-full rounded-xl border border-border px-3 py-2"
          >
            {locating ? t.waiting : t.locate}
          </button>
        </fieldset>
        {error && (
          <p role="status" className="mt-3 text-xs text-danger">
            {error}
          </p>
        )}
        <p className="mt-3 text-xs leading-5 text-foreground/60">{t.privacy}</p>
      </div>
    </details>
  );
}
