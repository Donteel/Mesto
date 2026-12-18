"use client";
import { useEffect, useMemo, useRef } from "react";
import {
  Typeahead,
  type BaseTypeaheadHandle,
  type SearchSource,
} from "@astryxdesign/core/Typeahead";
import type { Locale } from "@/i18n/config";
import { MestoAstryx } from "./provider";
import "./search-select.css";

export type SearchItem = { code: string; label: string };
type Item = { id: string; label: string };

export type SearchTypeaheadProps = {
  locale: Locale;
  id: string;
  name: string;
  label: string;
  placeholder: string;
  emptyText: string;
  items: SearchItem[];
  matches: (item: SearchItem, query: string) => boolean;
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  hidden: boolean;
  /** Move the focus in when shown (the person is still on the stand-in). */
  takeFocus: boolean;
  onReady: () => void;
};

/**
 * One Astryx search field that picks a code from a list. The code travels in
 * a hidden input, so plain form posts keep working.
 */
export default function SearchTypeahead({
  locale,
  id,
  name,
  label,
  placeholder,
  emptyText,
  items,
  matches,
  value,
  onChange,
  invalid,
  hidden,
  takeFocus,
  onReady,
}: SearchTypeaheadProps) {
  // The native select stays until this field can take over.
  useEffect(onReady, [onReady]);
  // It replaces a stand-in the person just touched, so take the focus.
  const box = useRef<HTMLDivElement>(null);
  const handle = useRef<BaseTypeaheadHandle>(null);
  useEffect(() => {
    if (hidden || !takeFocus) return;
    // With a choice made, a click on its token starts editing (the input
    // fills with the label, all selected), so typing replaces it visibly.
    const token = box.current?.querySelector<HTMLElement>(".astryx-token");
    const input = () =>
      box.current?.querySelector<HTMLInputElement>('input[role="combobox"]');
    if (token) token.click();
    else input()?.focus();
    // Show the list at once, as a click on the field would.
    // Focus again a frame later too: another field's list closing on this
    // same tap can pull the focus back to its own input.
    const frame = requestAnimationFrame(() => {
      if (token) input()?.select();
      else input()?.focus();
      handle.current?.open();
    });
    return () => cancelAnimationFrame(frame);
  }, [hidden, takeFocus]);
  const byId = useMemo(
    () => new Map(items.map((item) => [item.code, item])),
    [items],
  );
  const source = useMemo<SearchSource<Item>>(() => {
    const all = items.map((item) => ({ id: item.code, label: item.label }));
    return {
      search: (query) =>
        all.filter((item) => matches(byId.get(item.id)!, query)),
      bootstrap: () => all,
    };
  }, [items, matches, byId]);
  const current = byId.get(value);
  return (
    <div
      ref={box}
      className="mt-2 min-w-0"
      data-search-select={id}
      hidden={hidden}
    >
      {!hidden && <input type="hidden" id={id} name={name} value={value} />}
      <MestoAstryx locale={locale}>
        <Typeahead<Item>
          label={label}
          isLabelHidden
          placeholder={placeholder}
          searchSource={source}
          handleRef={handle}
          value={current ? { id: current.code, label: current.label } : null}
          onChange={(item) => onChange(item?.id ?? "")}
          hasEntriesOnFocus
          // Categories fit whole; long city lists narrow as you type.
          maxMenuItems={Math.min(items.length, 300)}
          emptySearchText={emptyText}
          startIcon="search"
          width="100%"
          status={invalid ? { type: "error" } : undefined}
        />
      </MestoAstryx>
    </div>
  );
}
