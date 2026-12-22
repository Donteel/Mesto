"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Open state for a header popup. The header stays mounted between pages, so
 * the popup has to be closed when the page under it changes without a click
 * on one of its links: signing out, a redirect, or the back button.
 */
export function usePagePopup() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState(pathname);
  if (openedOn !== pathname) {
    setOpenedOn(pathname);
    setOpen(false);
  }
  // Going back may change only the query, which the pathname does not show.
  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener("popstate", close);
    return () => window.removeEventListener("popstate", close);
  }, []);
  return [open, setOpen] as const;
}
