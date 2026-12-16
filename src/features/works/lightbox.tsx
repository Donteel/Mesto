"use client";

import { Lightbox } from "@astryxdesign/core/Lightbox";
import "./lightbox.css";
import { MestoAstryx } from "@/components/astryx/provider";
import type { Locale } from "@/i18n/config";
import { workMediaPath, type WorkItem } from "./schema";

/**
 * Full-screen viewer for a specialist's works: swipe or arrows between them,
 * pinch or double-tap to zoom a photo, drag a photo down to close on a phone,
 * native controls for videos. Loaded only when someone opens a work, so the
 * profile page itself never carries Astryx.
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
