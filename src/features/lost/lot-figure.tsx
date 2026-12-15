"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef } from "react";

declare global {
  interface Window {
    hairlineMount?: (el: HTMLElement) => () => void;
  }
}

/**
 * The 404 drawing: a city quarter with one empty lot, as a Hairline line
 * figure that answers the pointer. The script is static (public/hairline) and
 * loads after the page; until then, and without scripts, the box is empty.
 */
export function LotFigure({ label }: { label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const cleanup = useRef<(() => void) | null>(null);
  const mount = useCallback(() => {
    const el = ref.current;
    if (!el || cleanup.current || !window.hairlineMount) return;
    cleanup.current = window.hairlineMount(el);
  }, []);
  useEffect(() => {
    // The script may already be there after a client-side navigation.
    mount();
    return () => {
      cleanup.current?.();
      cleanup.current = null;
    };
  }, [mount]);
  return (
    <>
      <div
        ref={ref}
        className="lost-figure"
        data-hairline-mount="lot"
        data-label={label}
      />
      <Script src="/hairline/lot.js" strategy="lazyOnload" onReady={mount} />
    </>
  );
}
