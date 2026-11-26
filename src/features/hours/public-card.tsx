"use client";

import { useState } from "react";
import type { Locale } from "@/i18n/config";
import { hoursMessages } from "./messages";

/**
 * Public schedule: phones show today with a "whole week" toggle, wider screens
 * show the full week. Every day stays in the markup for search and assistive
 * technology; only the collapsed rows are visually hidden on phones.
 */
export function PublicHoursCard({
  locale,
  days,
  today,
}: {
  locale: Locale;
  days: ({ open: string; close: string } | null)[];
  today: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const t = hoursMessages[locale];
  const labels =
    locale === "ru"
      ? { today: "Сегодня", week: "Вся неделя", less: "Свернуть" }
      : { today: "היום", week: "כל השבוע", less: "הצגת פחות" };
  return (
    <section
      aria-labelledby="public-hours-title"
      className="profile-section"
      data-expanded={expanded ? "" : undefined}
    >
      <div className="profile-section-head">
        <h2 id="public-hours-title">{t.title}</h2>
        <button
          type="button"
          className="profile-link lg:hidden"
          aria-expanded={expanded}
          aria-controls="public-hours-days"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? labels.less : labels.week}
        </button>
      </div>
      <div className="profile-hours">
        <p className="profile-hours-zone">
          {locale === "ru" ? "Время Израиля" : "שעון ישראל"}
        </p>
        <dl id="public-hours-days">
          {days.map((day, index) => (
            <div key={index} data-today={index === today ? "" : undefined}>
              <dt>
                {index === today && (
                  <span className="profile-hours-today">{labels.today}, </span>
                )}
                {t.days[index]}
              </dt>
              <dd>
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
      </div>
    </section>
  );
}
