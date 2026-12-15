"use client";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { SearchTypeaheadProps } from "./search-typeahead";

const load = () => import("./search-typeahead");
// Astryx loads only when someone reaches for the field, so pages that
// merely show it stay as light as before.
const SearchTypeahead = dynamic(load, { ssr: false, loading: () => null });

const noop = () => () => {};
const useHydrated = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

export type SearchSelectProps = Omit<
  SearchTypeaheadProps,
  "value" | "onChange" | "hidden" | "onReady"
> & {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  emptyLabel: string;
  /** The native select's options, groups included. */
  nativeOptions: ReactNode;
  describedBy?: string;
};

export function SearchSelect({
  value,
  defaultValue,
  onChange,
  emptyLabel,
  nativeOptions,
  describedBy,
  ...field
}: SearchSelectProps) {
  const hydrated = useHydrated();
  const [current, setCurrent] = useState(defaultValue ?? value ?? "");
  const [wanted, setWanted] = useState(false);
  const [ready, setReady] = useState(false);
  const selected = value ?? current;
  const change = (code: string) => {
    setCurrent(code);
    onChange?.(code);
  };
  // Without JavaScript (and until hydration) the native select does the job.
  if (!hydrated)
    return (
      <select
        id={field.id}
        name={field.name}
        value={selected}
        onChange={(e) => change(e.target.value)}
        aria-invalid={field.invalid}
        aria-describedby={describedBy}
        className="mt-2 w-full min-w-0 rounded-xl border border-border bg-background px-3 py-3 text-base aria-invalid:border-danger"
      >
        <option value="">{emptyLabel}</option>
        {nativeOptions}
      </select>
    );
  const chosen = field.items.find((item) => item.code === selected);
  const want = () => setWanted(true);
  return (
    <>
      {!ready && (
        <div className="mt-2 min-w-0" data-search-select={field.id}>
          <input
            type="hidden"
            id={field.id}
            name={field.name}
            value={selected}
          />
          <button
            type="button"
            onPointerEnter={() => void load()}
            onPointerDown={want}
            onFocus={want}
            onClick={want}
            aria-label={`${field.label}: ${chosen?.label ?? emptyLabel}`}
            data-invalid={field.invalid || undefined}
            aria-describedby={describedBy}
            aria-busy={wanted}
            className="search-select-standin"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              className="size-4 shrink-0 opacity-70"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            {chosen ? (
              <span className="search-select-token">{chosen.label}</span>
            ) : (
              <span className="truncate opacity-70">{field.placeholder}</span>
            )}
          </button>
        </div>
      )}
      {wanted && (
        <SearchTypeahead
          {...field}
          value={selected}
          onChange={change}
          hidden={!ready}
          onReady={() => setReady(true)}
        />
      )}
    </>
  );
}
