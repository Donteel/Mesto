import Image from "next/image";
import type { ReactNode } from "react";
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
export function WorkGallery({
  items,
  locale,
  action,
}: {
  items: WorkItem[];
  locale: Locale;
  action?: ReactNode;
}) {
  if (!items.length) return null;
  return (
    <section
      className="mt-10 border-t border-border pt-8"
      aria-labelledby="works-title"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 id="works-title" className="text-2xl font-semibold">
          {locale === "ru" ? "Мои работы" : "העבודות שלי"}
        </h2>
        {action}
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        {items.map((item) => (
          <figure key={item.assetId} className="min-w-0">
            <WorkMedia item={item} locale={locale} />
            {item.caption && (
              <figcaption
                dir="auto"
                className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/75"
              >
                {item.caption}
              </figcaption>
            )}
          </figure>
        ))}
      </div>
    </section>
  );
}
