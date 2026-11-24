"use client";
import type { Locale } from "@/i18n/config";
import { defaultHours, type WorkingHours } from "./schema";
import { hoursMessages } from "./messages";
export function HoursEditor({
  locale,
  value,
  onChange,
  invalid,
  showTitle = true,
}: {
  locale: Locale;
  value: WorkingHours;
  onChange: (hours: WorkingHours) => void;
  invalid: boolean;
  showTitle?: boolean;
}) {
  const t = hoursMessages[locale];
  return (
    <section
      id="working-hours"
      aria-labelledby={showTitle ? "hours-title" : undefined}
      aria-label={showTitle ? undefined : t.title}
      className="space-y-4 rounded-2xl border border-border bg-background/60 p-4"
    >
      {showTitle && (
        <h2 id="hours-title" className="text-lg font-semibold">
          {t.title}
        </h2>
      )}
      <p className="text-sm leading-relaxed text-foreground/70">{t.hint}</p>
      <input type="hidden" name="workingHours" value={JSON.stringify(value)} />
      <label className="flex items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          checked={value !== null}
          onChange={(e) => onChange(e.target.checked ? defaultHours() : null)}
          className="size-4 accent-primary"
        />
        {t.enable}
      </label>
      {value && (
        <div className="space-y-3">
          {t.days.map((day, index) => (
            <div
              key={day}
              className="rounded-xl border border-border bg-surface p-3"
            >
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={value[index] !== null}
                  onChange={(e) =>
                    onChange(
                      value.map((v, i) =>
                        i === index
                          ? e.target.checked
                            ? { open: "09:00", close: "18:00" }
                            : null
                          : v,
                      ),
                    )
                  }
                  className="size-4 accent-primary"
                />
                {day}
              </label>
              {value[index] ? (
                <div className="mt-3 grid min-w-0 grid-cols-2 gap-3">
                  {(["open", "close"] as const).map((key) => (
                    <label
                      key={key}
                      className="min-w-0 text-xs text-foreground/70"
                    >
                      {key === "open" ? t.from : t.to}
                      <input
                        aria-label={`${day}: ${key === "open" ? t.from : t.to}`}
                        type="time"
                        required
                        value={value[index]![key]}
                        onChange={(e) =>
                          onChange(
                            value.map((v, i) =>
                              i === index && v
                                ? { ...v, [key]: e.target.value }
                                : v,
                            ),
                          )
                        }
                        dir="ltr"
                        className="mt-1 block w-full min-w-0 rounded-lg border border-border px-2 py-2 text-sm"
                      />
                    </label>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-foreground/70">{t.closed}</p>
              )}
            </div>
          ))}
        </div>
      )}
      {invalid && (
        <p role="alert" className="text-sm text-danger">
          {t.error}
        </p>
      )}
    </section>
  );
}
