"use client";
import { LazyPartFallback, useLazyPart } from "@/components/ui/use-lazy-part";
import type { Locale } from "@/i18n/config";
import type { WorkingHours } from "./schema";
import { hoursMessages } from "./messages";

export const loadWeekFields = () => import("./week-fields");

export function HoursEditor({
  locale,
  value,
  onChange,
  invalid,
  showTitle = true,
  active = true,
}: {
  locale: Locale;
  value: WorkingHours;
  onChange: (hours: WorkingHours) => void;
  invalid: boolean;
  showTitle?: boolean;
  /** False while the section is out of sight: its fields wait to download. */
  active?: boolean;
}) {
  const t = hoursMessages[locale];
  const { Part, failed, retry } = useLazyPart(loadWeekFields, active);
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
      {Part ? (
        <Part locale={locale} value={value} onChange={onChange} />
      ) : (
        <LazyPartFallback
          locale={locale}
          failed={failed}
          retry={retry}
          className={value ? "min-h-[27rem]" : "min-h-6"}
        />
      )}
      {invalid && (
        <p role="alert" className="text-sm text-danger">
          {t.error}
        </p>
      )}
    </section>
  );
}
