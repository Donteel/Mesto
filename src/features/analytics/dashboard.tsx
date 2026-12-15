"use client";

import { useCallback, useMemo, useState } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import {
  proportional,
  Table,
  useTableSortable,
  useTableSortableState,
  type TableColumn,
} from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import type { Locale } from "@/i18n/config";
import { analyticsMessages } from "./messages";
import { percentChange, type TrendMetric } from "./trends";

type Metric = { total: number; previous: number; daily: number[] };
export type EventRow = {
  id: string;
  label: string;
  ru: number;
  he: number;
  total: number;
  previous: number;
  change: number | null;
} & Record<string, unknown>;

const tiles = ["views", "contacts", "registrations", "published"] as const;
const chartMetrics = [
  "views",
  "contacts",
  "searches",
  "registrations",
] as const;

function formats(locale: Locale) {
  const tag = locale === "he" ? "he-IL" : "ru-RU";
  return {
    number: new Intl.NumberFormat(tag),
    percent: new Intl.NumberFormat(tag, { signDisplay: "exceptZero" }),
    day: new Intl.DateTimeFormat(tag, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }),
    weekday: new Intl.DateTimeFormat(tag, {
      weekday: "short",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }),
  };
}
const asDate = (day: string) => new Date(`${day}T12:00:00Z`);

function Change({ value, locale }: { value: number | null; locale: Locale }) {
  const t = analyticsMessages[locale];
  if (value === null)
    return (
      <Text type="supporting" color="secondary">
        {t.noBaseline}
      </Text>
    );
  const arrow = value > 0 ? "↑" : value < 0 ? "↓" : "→";
  return (
    <Text type="supporting" color="secondary" hasTabularNumbers>
      <span aria-hidden="true">{arrow} </span>
      {formats(locale).percent.format(value)}% {t.vsPrevious}
    </Text>
  );
}

export function TrendTiles({
  locale,
  metrics,
}: {
  locale: Locale;
  metrics: Record<TrendMetric, Metric>;
}) {
  const t = analyticsMessages[locale];
  const { number } = formats(locale);
  return (
    <ul className="admin-tiles" role="list">
      {tiles.map((key) => (
        <li key={key}>
          <Card padding={4} height="100%">
            <div className="admin-tile">
              <Text type="label" color="secondary">
                {t.metrics[key]}
              </Text>
              <Text type="display-3" hasTabularNumbers as="p">
                {number.format(metrics[key].total)}
              </Text>
              <Change
                value={percentChange(metrics[key].total, metrics[key].previous)}
                locale={locale}
              />
              {key === "contacts" && (
                <Text type="supporting" color="secondary">
                  {t.contactsHint}
                </Text>
              )}
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

/** Rounds the scale top up to 1, 2 or 5 times a power of ten. */
function niceMax(value: number) {
  if (value <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((n) => n * power >= value) ?? 10;
  return step * power;
}

const H = 220;
const PAD = { top: 12, bottom: 28, start: 36, end: 8 };

export function DailyChart({
  locale,
  days,
  metrics,
}: {
  locale: Locale;
  days: string[];
  metrics: Record<TrendMetric, Metric>;
}) {
  const t = analyticsMessages[locale];
  const f = formats(locale);
  const [metric, setMetric] = useState<TrendMetric>("views");
  const [active, setActive] = useState<number | null>(null);
  // Real pixel width, so labels keep their size at any screen width.
  const [W, setW] = useState(640);
  const measure = useCallback((node: SVGSVGElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) =>
      setW(Math.max(280, Math.round(entry.contentRect.width))),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const values = metrics[metric].daily;
  const top = niceMax(Math.max(...values));
  const rtl = locale === "he";
  const plotW = W - PAD.start - PAD.end;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / days.length;
  const barW = Math.max(2, Math.min(18, slot - 4));
  // Time runs in the reading direction: right to left in Hebrew.
  const xOf = (i: number) => {
    const at = rtl ? days.length - 1 - i : i;
    return (rtl ? PAD.end : PAD.start) + at * slot;
  };
  const yOf = (v: number) => PAD.top + plotH - (v / top) * plotH;
  const shown = active ?? days.length - 1;
  const ticks = [0, top / 2, top];
  const labelled = [0, 14, days.length - 1];
  const axisX = rtl ? W - PAD.start + 6 : PAD.start - 6;
  return (
    <Card padding={4}>
      <div className="admin-chart">
        <div className="admin-chart-head">
          <Heading level={2}>{t.chartTitle}</Heading>
          <SegmentedControl
            value={metric}
            onChange={(value) => setMetric(value as TrendMetric)}
            label={t.chartLabel}
            size="sm"
          >
            {chartMetrics.map((key) => (
              <SegmentedControlItem
                key={key}
                value={key}
                label={t.metrics[key]}
              />
            ))}
          </SegmentedControl>
        </div>
        <p className="admin-chart-readout" aria-live="polite">
          <Text color="secondary">{f.weekday.format(asDate(days[shown]))}</Text>
          <Text weight="semibold" hasTabularNumbers>
            {f.number.format(values[shown])}
          </Text>
        </p>
        {values.every((v) => v === 0) ? (
          <Text color="secondary" as="p">
            {t.chartEmpty}
          </Text>
        ) : null}
        <svg
          ref={measure}
          viewBox={`0 0 ${W} ${H}`}
          className="admin-chart-plot"
          role="img"
          aria-label={`${t.metrics[metric]}, ${t.chartTitle}`}
          onMouseLeave={() => setActive(null)}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={rtl ? PAD.end : PAD.start}
                x2={rtl ? W - PAD.start : W - PAD.end}
                y1={yOf(tick)}
                y2={yOf(tick)}
                className={tick === 0 ? "admin-axis" : "admin-grid"}
              />
              <text
                x={axisX}
                y={yOf(tick)}
                dy="0.32em"
                textAnchor={rtl ? "start" : "end"}
                className="admin-tick"
              >
                {f.number.format(tick)}
              </text>
            </g>
          ))}
          {values.map((value, i) => {
            const x = xOf(i) + (slot - barW) / 2;
            const y = yOf(value);
            const h = PAD.top + plotH - y;
            const r = Math.min(4, h, barW / 2);
            return (
              <g
                key={days[i]}
                onMouseEnter={() => setActive(i)}
                className={shown === i ? "is-active" : undefined}
              >
                <rect
                  x={xOf(i)}
                  y={PAD.top}
                  width={slot}
                  height={plotH}
                  className="admin-hit"
                />
                {value > 0 && (
                  <path
                    className="admin-bar"
                    d={`M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${y + h} Z`}
                  />
                )}
              </g>
            );
          })}
          {labelled.map((i) => (
            <text
              key={days[i]}
              x={xOf(i) + slot / 2}
              y={H - 8}
              textAnchor="middle"
              className="admin-tick"
            >
              {f.day.format(asDate(days[i]))}
            </text>
          ))}
        </svg>
        <VisuallyHidden>
          <table>
            <caption>{t.metrics[metric]}</caption>
            <tbody>
              {days.map((day, i) => (
                <tr key={day}>
                  <th scope="row">{f.day.format(asDate(day))}</th>
                  <td>{values[i]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </VisuallyHidden>
      </div>
    </Card>
  );
}

export function EventsTable({
  locale,
  rows,
}: {
  locale: Locale;
  rows: EventRow[];
}) {
  const t = analyticsMessages[locale];
  const { number, percent } = formats(locale);
  const { sortedData, sortConfig } = useTableSortableState<EventRow>({
    data: rows,
    comparators: {
      change: (a, b) => (a.change ?? -Infinity) - (b.change ?? -Infinity),
    },
  });
  const sort = useTableSortable<EventRow>(sortConfig);
  const columns = useMemo<TableColumn<EventRow>[]>(() => {
    const count = (key: "ru" | "he" | "total" | "previous") => ({
      key,
      sortable: true,
      align: "end" as const,
      width: proportional(1, { minWidth: 104 }),
      renderCell: (row: EventRow) => (
        <Text hasTabularNumbers>{number.format(row[key])}</Text>
      ),
    });
    return [
      {
        key: "label",
        header: t.action,
        sortable: true,
        width: proportional(2, { minWidth: 190 }),
      },
      { ...count("ru"), header: t.ru },
      { ...count("he"), header: t.he },
      { ...count("total"), header: t.total },
      { ...count("previous"), header: t.previous },
      {
        key: "change",
        header: t.change,
        sortable: true,
        align: "end",
        width: proportional(1, { minWidth: 104 }),
        renderCell: (row) => (
          <Text hasTabularNumbers color="secondary">
            {row.change === null ? "—" : `${percent.format(row.change)}%`}
          </Text>
        ),
      },
    ];
  }, [t, number, percent]);
  return (
    <Card padding={0}>
      <Table<EventRow>
        data={sortedData}
        columns={columns}
        idKey="id"
        hasHover
        plugins={{ sort }}
      />
    </Card>
  );
}
