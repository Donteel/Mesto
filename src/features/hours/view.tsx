import type { Locale } from "@/i18n/config";
import { workingHoursSchema } from "./schema";
import { hoursMessages } from "./messages";
export function WorkingHoursBlock({
  locale,
  value,
}: {
  locale: Locale;
  value: unknown;
}) {
  const parsed = workingHoursSchema.safeParse(value);
  const t = hoursMessages[locale];
  if (!parsed.success || parsed.data === null) return null;
  return (
    <section
      aria-labelledby="public-hours-title"
      className="mt-7 rounded-2xl border border-border bg-background/60 p-5"
    >
      <h2 id="public-hours-title" className="text-lg font-semibold">
        {t.title}
      </h2>
      <p className="mt-1 text-xs text-foreground/75">
        {locale === "ru" ? "Время Израиля" : "שעון ישראל"}
      </p>
      <dl className="mt-4 divide-y divide-border">
        {parsed.data.map((day, index) => (
          <div
            key={index}
            className="flex items-center justify-between gap-4 py-2 text-sm"
          >
            <dt>{t.days[index]}</dt>
            <dd
              className={
                day ? "font-medium tabular-nums" : "text-foreground/75"
              }
            >
              {day ? (
                <span dir="ltr">
                  {day.open}–{day.close}
                </span>
              ) : (
                t.closed
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
