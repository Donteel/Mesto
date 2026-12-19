"use client";
import { useEffect } from "react";
import { track } from "@/features/analytics/client";

// Feed posts that were really on screen (at least half visible). Each post
// counts once per page load; codes go in small batches.
export function PostImpressions({ enabled = true }: { enabled?: boolean }) {
  useEffect(() => {
    if (!enabled || typeof IntersectionObserver === "undefined") return;
    const seen = new Set<string>();
    let pending: string[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = () => {
      clearTimeout(timer);
      timer = undefined;
      while (pending.length) {
        track({ event: "post_shown", posts: pending.slice(0, 30) });
        pending = pending.slice(30);
      }
    };
    const visible = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          visible.unobserve(entry.target);
          const code = entry.target.getAttribute("data-impression-post");
          if (!code || seen.has(code)) continue;
          seen.add(code);
          pending.push(code);
        }
        if (pending.length && !timer) timer = setTimeout(flush, 2000);
      },
      { threshold: 0.5 },
    );
    const watch = () =>
      document
        .querySelectorAll<HTMLElement>("[data-impression-post]")
        .forEach((card) => visible.observe(card));
    watch();
    // Folded posts become visible when opened.
    const opened = () => watch();
    document.addEventListener("toggle", opened, true);
    const hide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", flush);
    return () => {
      flush();
      visible.disconnect();
      document.removeEventListener("toggle", opened, true);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", flush);
    };
  }, [enabled]);
  return null;
}

/** Counts one opening of a post's own page. */
export function PostOpened({
  code,
  enabled,
}: {
  code: string;
  enabled: boolean;
}) {
  useEffect(() => {
    if (enabled) track({ event: "post_opened", post: code });
  }, [code, enabled]);
  return null;
}
