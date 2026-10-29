"use client";
import { useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { locationMessages } from "./messages";
import { regionCodes, type LocationOption } from "./schema";

// Suggestions select a city explicitly; exact localized names select it while
// typing. The native select retains zones and the no-JavaScript fallback.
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
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const selected = value ?? current;
  const t = locationMessages[locale];
  const needle = query.trim().toLocaleLowerCase();
  const filtered = options.filter(
    (o) =>
      !needle ||
      `${o.label} ${o.search ?? ""}`.toLocaleLowerCase().includes(needle),
  );
  const suggestions = filtered.slice(0, 8);
  const change = (code: string) => {
    setCurrent(code);
    onChange?.(code);
  };
  const choose = (code: string) => {
    change(code);
    setQuery(options.find((o) => o.code === code)?.label ?? "");
    setOpen(false);
    input.current?.setCustomValidity("");
  };
  // Keep the selected option present when a different search is being typed.
  const selectOptions = options.filter(
    (o) => o.code === selected || filtered.includes(o),
  );
  return (
    <div className="relative mt-2 min-w-0 space-y-2">
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && Boolean(needle)}
        aria-controls={`${id}-results`}
        aria-activedescendant={
          open && needle && suggestions[active]
            ? `${id}-result-${active}`
            : undefined
        }
        autoComplete="off"
        value={query}
        onChange={(e) => {
          const text = e.target.value;
          setQuery(text);
          setOpen(true);
          setActive(0);
          const exact = options.find(
            (o) =>
              o.label.toLocaleLowerCase() === text.trim().toLocaleLowerCase(),
          );
          change(exact?.code ?? "");
          e.target.setCustomValidity(text.trim() && !exact ? t.choose : "");
        }}
        onFocus={() => setOpen(true)}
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
          if (e.key === "Enter" && open && needle && suggestions[active]) {
            e.preventDefault();
            choose(suggestions[active].code);
          }
        }}
        aria-label={t.search}
        placeholder={t.search}
        dir="auto"
        className="w-full min-w-0 rounded-xl border border-border bg-surface px-3 py-2 text-sm"
      />
      <div
        id={`${id}-results`}
        role="listbox"
        aria-label={t.cityGroup}
        hidden={!open || !needle}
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
