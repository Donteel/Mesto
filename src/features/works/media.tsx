import Image from "next/image";
import type { Locale } from "@/i18n/config";
import { workMediaPath, type WorkItem } from "./schema";

export function WorkMedia({
  item,
  locale,
}: {
  item: WorkItem;
  locale: Locale;
}) {
  return item.kind === "video" ? (
    <video
      controls
      playsInline
      preload="metadata"
      poster={workMediaPath(item.assetId, true)}
      src={workMediaPath(item.assetId)}
      width={item.width}
      height={item.height}
      className="aspect-[4/3] w-full rounded-xl bg-black object-contain"
      aria-label={
        item.caption || (locale === "ru" ? "Видео работы" : "סרטון עבודה")
      }
    />
  ) : (
    <a
      href={workMediaPath(item.assetId)}
      target="_blank"
      rel="noopener noreferrer"
      className="block overflow-hidden rounded-xl bg-background"
    >
      <Image
        src={workMediaPath(item.assetId)}
        alt={item.caption || (locale === "ru" ? "Фото работы" : "תמונת עבודה")}
        width={item.width}
        height={item.height}
        unoptimized
        className="aspect-[4/3] w-full object-cover"
      />
    </a>
  );
}
