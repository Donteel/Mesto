"use client";

import { useEffect } from "react";

/**
 * Puts keyboard focus back on the control that opened a dialog once the dialog
 * is gone. A native <dialog> does this only on close(), not when React removes
 * it. Call it before the effect that opens the dialog and moves the focus.
 */
export function useReturnFocus(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, [open]);
}
