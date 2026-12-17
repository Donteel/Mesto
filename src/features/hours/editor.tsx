"use client";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@astryxdesign/core/Switch";
import { TimeInput } from "@astryxdesign/core/TimeInput";
import { createISOTimeString } from "@astryxdesign/core/utils";
import "./editor.css";
import { MestoAstryx } from "@/components/astryx/provider";
import type { Locale } from "@/i18n/config";
import { defaultHours, type WorkingHours } from "./schema";
import { hoursMessages } from "./messages";

type Day = NonNullable<NonNullable<WorkingHours>[number]>;
const short = (time: string | undefined) => (time ?? "").slice(0, 5);
const iso = (time: string) => createISOTimeString(time) ?? undefined;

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
  const setDay = (index: number, day: Day | null) =>
    value && onChange(value.map((v, i) => (i === index ? day : v)));
  const open = value?.filter((day): day is Day => day !== null) ?? [];
  const first = open[0];
  const uneven = open.some(
    (day) => day.open !== first?.open || day.close !== first?.close,
  );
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
      <MestoAstryx locale={locale}>
        <div className="space-y-4">
          <Switch
            label={t.enable}
            value={value !== null}
            onChange={(checked) => onChange(checked ? defaultHours() : null)}
          />
          {value && (
            <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
              {t.days.map((name, index) => {
                const day = value[index];
                const wrong = Boolean(day && day.open >= day.close);
                return (
                  <li
                    key={name}
                    className={`grid min-h-14 items-center gap-x-3 gap-y-2 px-3 py-2 ${day ? "grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto]" : "grid-cols-[minmax(0,1fr)_auto]"}`}
                  >
                    <Switch
                      label={name}
                      value={day !== null}
                      onChange={(checked) =>
                        setDay(
                          index,
                          checked
                            ? {
                                ...(first ?? { open: "09:00", close: "18:00" }),
                              }
                            : null,
                        )
                      }
                    />
                    {day ? (
                      <div
                        className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:w-[17rem] sm:justify-self-end"
                        dir="ltr"
                      >
                        <TimeInput
                          label={`${name}: ${t.from}`}
                          isLabelHidden
                          hourFormat="24h"
                          increment={15}
                          width="100%"
                          size="sm"
                          value={iso(day.open)}
                          onChange={(time) =>
                            setDay(index, { ...day, open: short(time) })
                          }
                        />
                        <span aria-hidden="true" className="pt-1.5">
                          –
                        </span>
                        <TimeInput
                          label={`${name}: ${t.to}`}
                          isLabelHidden
                          hourFormat="24h"
                          increment={15}
                          width="100%"
                          size="sm"
                          value={iso(day.close)}
                          status={
                            wrong
                              ? { type: "error", message: t.closeAfterOpen }
                              : undefined
                          }
                          statusVariant="tooltip"
                          onChange={(time) =>
                            setDay(index, { ...day, close: short(time) })
                          }
                        />
                      </div>
                    ) : (
                      <span className="text-sm text-foreground/70">
                        {t.closed}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {value && first && first.open < first.close && uneven && (
            <Button
              label={t.applyAll(`\u2066${first.open}–${first.close}\u2069`)}
              variant="secondary"
              size="sm"
              onClick={() =>
                onChange(value.map((day) => (day ? { ...first } : null)))
              }
            />
          )}
        </div>
      </MestoAstryx>
      {invalid && (
        <p role="alert" className="text-sm text-danger">
          {t.error}
        </p>
      )}
    </section>
  );
}
