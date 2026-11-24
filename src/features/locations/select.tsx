"use client";
import { useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { locationMessages } from "./messages";
import { regionCodes, type LocationOption } from "./schema";
import { locationOptions, matchesLocation } from "./search";

// Typing only searches; choosing a suggestion or native option changes the city.
// The native select retains zones and the no-JavaScript fallback.
export function LocationSelect({
  locale,
  options,
  id,
  name,
  value,
  defaultValue,
  onChange,
  includeRegions = false,
  emptyLabel,
  invalid = false,
}: {
  locale: Locale;
  options: LocationOption[];
  id: string;
  name: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  includeRegions?: boolean;
  emptyLabel: string;
  invalid?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState(defaultValue ?? value ?? "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const selected = value ?? current;
  const t = locationMessages[locale];
  const needle = query.trim().toLocaleLowerCase();
  const ordered = locationOptions(options, locale, includeRegions);
  const filtered = ordered.filter((o) => matchesLocation(o, query));
  const suggestions = filtered.slice(0, 20);
  const change = (code: string) => {
    setCurrent(code);
    onChange?.(code);
  };
  const choose = (code: string) => {
    change(code);
    setQuery(ordered.find((o) => o.code === code)?.label ?? "");
    setOpen(false);
    input.current?.setCustomValidity("");
  };
  // The native dropdown always exposes the full alphabetical city list.
  const selectOptions = ordered.filter((o) => !o.code.startsWith("zone-"));
  return (
    <div className="relative mt-2 min-w-0 space-y-2">
      <input
        id={`${id}-search`}
        ref={input}
        type="search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={`${id}-results`}
        aria-activedescendant={
          open && suggestions[active] ? `${id}-result-${active}` : undefined
        }
        autoComplete="off"
        maxLength={120}
        value={query}
        onChange={(e) => {
          const text = e.target.value;
          setQuery(text);
          setOpen(true);
          setActive(-1);
          const exact = ordered.find(
            (o) =>
              o.label.toLocaleLowerCase() === text.trim().toLocaleLowerCase(),
          );
          e.target.setCustomValidity(
            text.trim() && exact?.code !== selected ? t.choose : "",
          );
        }}
        onFocus={() => {
          setOpen(true);
          setActive(-1);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.parentElement?.contains(e.relatedTarget))
            setOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            return;
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            setActive((i) =>
              Math.max(
                0,
                Math.min(
                  suggestions.length - 1,
                  i + (e.key === "ArrowDown" ? 1 : -1),
                ),
              ),
            );
          }
          if (e.key === "Enter" && open && (needle || active >= 0)) {
            const candidate =
              active >= 0
                ? suggestions[active]
                : (filtered.find(
                    (option) => option.label.toLocaleLowerCase() === needle,
                  ) ?? suggestions[0]);
            if (candidate) {
              e.preventDefault();
              choose(candidate.code);
            }
          }
        }}
        aria-label={includeRegions ? t.cityOrRegion : t.search}
        placeholder={includeRegions ? t.cityOrRegion : t.search}
        dir="auto"
        className="w-full min-w-0 rounded-xl border border-border bg-surface px-3 py-2 text-sm"
      />
      <div
        id={`${id}-results`}
        role="listbox"
        aria-label={includeRegions ? t.cityOrRegion : t.cityGroup}
        hidden={!open}
        className="absolute inset-x-0 top-10 z-30 max-h-64 overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-lg"
      >
        {suggestions.length ? (
          suggestions.map((o, i) => (
            <button
              id={`${id}-result-${i}`}
              key={o.code}
              type="button"
              role="option"
              aria-selected={selected === o.code}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(o.code)}
              className={`block w-full rounded-lg px-3 py-2 text-start text-sm hover:bg-primary/10 ${i === active ? "bg-primary/5" : ""}`}
            >
              {o.label}
            </button>
          ))
        ) : (
          <p className="px-3 py-2 text-sm">{t.empty}</p>
        )}
      </div>
      <select
        id={id}
        name={name}
        value={selected}
        onChange={(e) => {
          choose(e.target.value);
        }}
        aria-invalid={invalid}
        className="w-full min-w-0 rounded-xl border border-border bg-background px-3 py-3 text-base aria-invalid:border-danger"
      >
        <option value="">{emptyLabel}</option>
        {includeRegions && (
          <optgroup label={t.regionGroup}>
            {regionCodes.map((code) => (
              <option key={code} value={`zone-${code}`}>
                {t[code]}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label={t.cityGroup}>
          {selectOptions.map((o) => (
            <option key={o.code} value={o.code}>
              {o.label}
            </option>
          ))}
        </optgroup>
      </select>
      {needle && filtered.length === 0 && (
        <p role="status" className="text-xs text-foreground/70">
          {t.empty}
        </p>
      )}
    </div>
  );
}
