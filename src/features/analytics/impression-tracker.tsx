"use client";
import { useEffect } from "react";
import { track } from "./client";

// Counts master cards that were really on screen (at least half visible) in
// any catalog list. Each card counts once per page load; slugs are sent in
// small batches. Nothing about the visitor is sent.
export function ImpressionTracker() {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const seen = new Set<string>();
    let pending: string[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = () => {
      clearTimeout(timer);
      timer = undefined;
      while (pending.length) {
        track({ event: "catalog_shown", profiles: pending.slice(0, 60) });
        pending = pending.slice(60);
      }
    };
    const visible = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const slug = entry.target.getAttribute("data-impression");
          visible.unobserve(entry.target);
          if (!slug || seen.has(slug)) continue;
          seen.add(slug);
          pending.push(slug);
        }
        if (pending.length && !timer) timer = setTimeout(flush, 2000);
      },
      { threshold: 0.5 },
    );
    const watch = (root: ParentNode) =>
      root
        .querySelectorAll<HTMLElement>("[data-impression]")
        .forEach((card) => visible.observe(card));
    watch(document);
    const added = new MutationObserver((records) => {
      for (const record of records)
        record.addedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          if (node.hasAttribute("data-impression")) visible.observe(node);
          watch(node);
        });
    });
    added.observe(document.body, { childList: true, subtree: true });
    const hide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", flush);
    return () => {
      flush();
      visible.disconnect();
      added.disconnect();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", flush);
    };
  }, []);
  return null;
}
