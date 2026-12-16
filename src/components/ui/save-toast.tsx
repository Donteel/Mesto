"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const VISIBLE_MS = 5000;

/**
 * One look for every "saved" notice in the account and admin: a short pill at
 * the bottom of the screen, like the share notice on profiles. Errors stay
 * next to the form, so only successes come here.
 *
 * The toast shows `message` for a few seconds. `trigger` restarts it when the
 * same text comes again (pass the action state or a counter).
 */
export function SaveToast({
  message,
  trigger,
}: {
  message?: string | null;
  trigger?: unknown;
}) {
  const [expired, setExpired] = useState<{
    message: string;
    trigger: unknown;
  } | null>(null);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(
      () => setExpired({ message, trigger }),
      VISIBLE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [message, trigger]);

  // An empty message ends the notice, so the same text can show again.
  if (!message && expired) setExpired(null);

  const visible =
    !!message && !(expired?.message === message && expired.trigger === trigger);
  if (!visible || typeof document === "undefined") return null;

  return createPortal(
    <p role="status" aria-live="polite" className="save-toast">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12.5 10 17 19 7.5" />
      </svg>
      <span>{message}</span>
    </p>,
    document.body,
  );
}
