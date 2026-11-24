"use client";

import { useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { matchesCategory, type CategoryOption } from "./search";

export function CategorySelect({
  locale,
  options,
  id,
  name,
  value,
  defaultValue = "",
  onChange,
  emptyLabel,
  invalid = false,
}: {
  locale: Locale;
  options: CategoryOption[];
  id: string;
  name: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  emptyLabel: string;
  invalid?: boolean;
}) {
  const [current, setCurrent] = useState(defaultValue);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const selected = value ?? current;
  const searchLabel = locale === "ru" ? "Поиск категории" : "חיפוש תחום";
  const noResults =
    locale === "ru"
      ? "Категории не найдены. Попробуйте другое название."
      : "לא נמצאו תחומים. נסו שם אחר.";
  const filtered = options.filter((option) => matchesCategory(option, query));
  const suggestions = filtered.slice(0, 12);
  const choose = (code: string) => {
    setCurrent(code);
    onChange?.(code);
    setQuery("");
    setOpen(false);
    setActive(0);
  };
  return (
    <div className="mt-2 min-w-0 space-y-2">
      <div
        className="relative"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setOpen(false);
        }}
      >
        <input
          ref={input}
          id={`${id}-search`}
          type="search"
          role="combobox"
          aria-label={searchLabel}
          placeholder={searchLabel}
          autoComplete="off"
          dir="auto"
          maxLength={120}
          aria-autocomplete="list"
          aria-expanded={open && Boolean(query.trim())}
          aria-controls={`${id}-results`}
          aria-activedescendant={
            open && query.trim() && suggestions[active]
              ? `${id}-result-${active}`
              : undefined
          }
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
            }
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              setActive((index) =>
                Math.max(
                  0,
                  Math.min(
                    suggestions.length - 1,
                    index + (event.key === "ArrowDown" ? 1 : -1),
                  ),
                ),
              );
            }
            if (event.key === "Enter" && query.trim()) {
              event.preventDefault();
              if (open && suggestions[active]) choose(suggestions[active].code);
            }
          }}
          className="w-full min-w-0 rounded-xl border border-border bg-surface px-3 py-2 text-base"
        />
        <div
          id={`${id}-results`}
          role="listbox"
          aria-label={searchLabel}
          hidden={!open || !query.trim()}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-lg"
        >
          {suggestions.length ? (
            suggestions.map((option, index) => (
              <button
                key={option.code}
                id={`${id}-result-${index}`}
                type="button"
                role="option"
                aria-selected={selected === option.code}
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  choose(option.code);
                  input.current?.focus();
                }}
                className={`block min-h-11 w-full rounded-lg px-3 py-2 text-start text-sm hover:bg-muted ${active === index ? "bg-muted" : ""}`}
              >
                {option.label}
              </button>
            ))
          ) : (
            <p role="status" className="px-3 py-2 text-sm">
              {noResults}
            </p>
          )}
        </div>
      </div>
      <select
        id={id}
        name={name}
        value={selected}
        onChange={(event) => choose(event.target.value)}
        aria-invalid={invalid}
        aria-describedby={invalid ? `${id}-error` : undefined}
        className="w-full min-w-0 rounded-xl border border-border bg-background px-3 py-3 text-base aria-invalid:border-danger"
      >
        <option value="">{emptyLabel}</option>
        {options.map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
