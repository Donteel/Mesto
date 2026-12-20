"use client";

import { useEffect } from "react";
import { Lightbox } from "@astryxdesign/core/Lightbox";
import "./lightbox.css";
import { MestoAstryx } from "@/components/astryx/provider";
import type { Locale } from "@/i18n/config";
import { workMediaPath, type WorkItem } from "./schema";

/**
 * Full-screen viewer for a specialist's works: swipe or arrows between them,
 * pinch or double-tap to zoom a photo, drag a photo down to close on a phone,
 * native controls for videos. A video starts playing as soon as it is shown,
 * so nobody has to find the small play button. Loaded only when someone opens
 * a work, so the profile page itself never carries Astryx.
 */
export default function WorksLightbox({
  items,
  locale,
  index,
  onIndexChange,
  onClose,
}: {
  items: WorkItem[];
  locale: Locale;
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}) {
  const photo = locale === "ru" ? "Фото работы" : "תמונת עבודה";
  const video = locale === "ru" ? "Видео работы" : "סרטון עבודה";
  // The tap that opened the viewer lets the video play with sound. When the
  // browser refuses (the tap was too long ago, e.g. on a slow connection), it
  // plays muted instead, and the sound is one tap away in its controls.
  // Inline playback keeps an iPhone from jumping to its own full-screen player.
  useEffect(() => {
    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      const viewer = document.querySelector("dialog.astryx-lightbox");
      const current =
        viewer?.querySelector<HTMLVideoElement>(
          "[data-lightbox-page][data-current] [data-lightbox-page-media] video",
        ) ??
        (viewer?.querySelector("[data-lightbox-page]")
          ? null
          : viewer?.querySelector<HTMLVideoElement>("video"));
      if (!current || !current.paused) return;
      current.playsInline = true;
      current.setAttribute("playsinline", "");
      current.play()?.catch((error: unknown) => {
        if (cancelled || (error as Error)?.name !== "NotAllowedError") return;
        current.muted = true;
        void current.play()?.catch(() => {});
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [index]);
  return (
    <MestoAstryx locale={locale}>
      <Lightbox
        isOpen
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        media={items.map((item, i) => ({
          src: workMediaPath(item.assetId),
          type: item.kind,
          alt:
            item.caption || `${item.kind === "video" ? video : photo} ${i + 1}`,
          caption: item.caption || undefined,
        }))}
        index={index}
        onIndexChange={onIndexChange}
        hasZoom
      />
    </MestoAstryx>
  );
}
