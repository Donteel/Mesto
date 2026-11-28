"use client";
import { createContext, useContext } from "react";

// Set only when an administrator edits another specialist's profile.
const EditTargetContext = createContext<string | null>(null);
export const EditTargetProvider = EditTargetContext.Provider;

export function useEditTarget() {
  return useContext(EditTargetContext);
}

/** Editor API URL that acts for the edited owner when an admin edits. */
export function editorApi(path: string, owner: string | null) {
  return owner ? `${path}?owner=${encodeURIComponent(owner)}` : path;
}
