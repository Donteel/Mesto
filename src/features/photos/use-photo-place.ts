"use client";

import { useSyncExternalStore } from "react";
import { PROFILE_TAB_EVENT } from "@/features/profiles/profile-tabs";

const EVENT = "mesto:photo-place";

// The open album and photo live in the address (?tab=works&album=…&photo=…):
// a link opens the same photo, and the phone's Back button closes it.
function subscribe(listener: () => void) {
  const events = ["popstate", EVENT, PROFILE_TAB_EVENT];
  for (const name of events) window.addEventListener(name, listener);
  return () => {
    for (const name of events) window.removeEventListener(name, listener);
  };
}

function snapshot() {
  const query = new URLSearchParams(window.location.search);
  if (query.get("tab") !== "works") return "|";
  return `${query.get("album") ?? ""}|${query.get("photo") ?? ""}`;
}

export function usePhotoPlace() {
  const [album, photo] = useSyncExternalStore(
    subscribe,
    snapshot,
    () => "|",
  ).split("|");
  return { album: album || null, photo: photo || null };
}

export function goToPhotoPlace(
  place: { album: string | null; photo?: string | null },
  mode: "push" | "replace" = "push",
) {
  const url = new URL(window.location.href);
  url.searchParams.set("tab", "works");
  for (const key of ["album", "photo"] as const) {
    const value = place[key];
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (mode === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(window.history.state, "", url);
  window.dispatchEvent(new Event(EVENT));
}
