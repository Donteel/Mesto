"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import { productImagePath, type ProductAttachment } from "./schema";
import { productMessages } from "./messages";

export function AttachedProduct({
  product,
  locale,
}: {
  product: ProductAttachment;
  locale: Locale;
}) {
  const [failed, setFailed] = useState(false);
  const t = productMessages[locale];
  const price = new Intl.NumberFormat(locale === "he" ? "he-IL" : "ru-RU", {
    style: "currency",
    currency: "ILS",
  }).format(product.price_agorot / 100);
  return (
    <Link
      href={`/${locale}/p/${product.profile_slug}#product-${product.id}`}
      aria-label={`${t.attached}: ${product.name}, ${price}`}
      className="flex min-w-0 items-center gap-3 rounded-2xl border border-border bg-background/60 p-3 hover:border-primary/40"
      data-product-attachment=""
    >
      <span className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-background">
        {failed ? (
          <span className="px-1 text-center text-xs text-foreground/70">
            {t.unavailablePhoto}
          </span>
        ) : (
          <Image
            src={productImagePath(product.asset_id)}
            alt=""
            fill
            sizes="64px"
            unoptimized
            className="object-contain"
            onError={() => setFailed(true)}
          />
        )}
      </span>
      <span className="min-w-0">
        <span className="block text-xs text-foreground/70">{t.attached}</span>
        <span dir="auto" className="mt-1 block break-words font-medium">
          {product.name}
        </span>
        <bdi className="mt-1 block font-semibold">{price}</bdi>
      </span>
    </Link>
  );
}
