"use client";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { track } from "@/features/analytics/client";
import {
  closeBanner,
  closedSnapshot,
  parseClosed,
  subscribeClosed,
} from "./closed";

export function useClosed(server: string) {
  return parseClosed(
    useSyncExternalStore(subscribeClosed, closedSnapshot, () => server),
  );
}

const counted = new Set<string>();

/** Counts a banner once per page load, when at least half was on screen. */
export function Seen({
  code,
  className,
  side,
  label,
  children,
}: {
  code: string;
  className?: string;
  side?: "start" | "end";
  label?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (
      !node ||
      counted.has(code) ||
      typeof IntersectionObserver !== "function"
    )
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        if (counted.has(code)) return;
        counted.add(code);
        track({ event: "banner_shown", banner: code });
      },
      { threshold: 0.5 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [code]);
  return side ? (
    <aside
      ref={ref}
      className={className}
      data-side={side}
      data-banner={code}
      data-nosnippet=""
      aria-label={label}
    >
      {children}
    </aside>
  ) : (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export const bannerActions = (code: string) => ({
  onClose: () => {
    closeBanner(code);
    track({ event: "banner_closed", banner: code });
  },
  onFollow: () => track({ event: "banner_clicked", banner: code }),
});
