"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useReturnFocus } from "@/components/ui/use-return-focus";

/**
 * The feed's dialog for the review forms. Rendered only while open. On phones
 * it stays above the on-screen keyboard, which covers a bottom sheet
 * otherwise.
 */
export function ReviewDialog({
  titleId,
  title,
  closeLabel,
  onClose,
  children,
}: {
  titleId: string;
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useReturnFocus(true);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    const viewport = window.visualViewport;
    if (!element || !viewport) return;
    const fit = () => {
      const covered =
        window.innerHeight -
        viewport.height * viewport.scale -
        viewport.offsetTop;
      element.style.setProperty(
        "--keyboard",
        `${covered > 80 && viewport.scale === 1 ? Math.round(covered) : 0}px`,
      );
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="feed-dialog review-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Chrome closes on a second Escape even when the first was handled.
      onClose={onClose}
    >
      <div className="review-dialog-body">
        <div className="feed-dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className="feed-dialog-close"
            aria-label={closeLabel}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
