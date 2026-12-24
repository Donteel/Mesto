"use client";
import { useSyncExternalStore } from "react";
import { REMOVED_KEY, removedFor } from "./removed";

const CHANGED = "mesto-event-removed";

// Holds for this tab when storage is blocked.
let tabValue: string | null = null;

function removed(theme: string) {
  let value = tabValue;
  try {
    value = localStorage.getItem(REMOVED_KEY) ?? tabValue;
  } catch {}
  return removedFor(value, theme, Date.now());
}

export function removeTheme(theme: string) {
  tabValue = `${theme}:${Date.now()}`;
  try {
    localStorage.setItem(REMOVED_KEY, tabValue);
  } catch {}
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(CHANGED, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(CHANGED, notify);
  };
}

export function useThemeRemoved(theme: string) {
  return useSyncExternalStore(
    subscribe,
    () => removed(theme),
    () => false,
  );
}
