"use client";

import Image from "next/image";
import { Dialog } from "@base-ui/react/dialog";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import { productImagePath, type ProductAttachment } from "./schema";
import { productMessages } from "./messages";
import { withThumbWidth } from "@/features/uploads/thumb-width";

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
    <Dialog.Root>
      <Dialog.Trigger
        type="button"
        aria-label={`${t.attached}: ${product.name}, ${price}`}
        className="flex w-full min-w-0 items-center gap-3 rounded-2xl border border-border bg-background/60 p-3 text-start hover:border-primary/40"
        data-product-attachment=""
      >
        <span className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-background">
          {failed ? (
            <span className="px-1 text-center text-xs text-foreground/70">
              {t.unavailablePhoto}
            </span>
          ) : (
            <Image
              src={withThumbWidth(productImagePath(product.asset_id), 192)}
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
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[110] bg-black/50" />
        <Dialog.Viewport className="fixed inset-0 z-[111] flex items-center justify-center overflow-y-auto p-3 sm:p-6">
          <Dialog.Popup
            dir={locale === "he" ? "rtl" : "ltr"}
            className="relative max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-border bg-surface p-5 text-foreground shadow-xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <Dialog.Title
                dir="auto"
                className="min-w-0 break-words text-2xl font-semibold"
              >
                {product.name}
              </Dialog.Title>
              <Dialog.Close
                aria-label={t.close}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border hover:bg-primary/5"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                >
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </Dialog.Close>
            </div>
            <div className="relative mt-4 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl bg-background">
              {failed ? (
                <p className="text-sm text-foreground/70">
                  {t.unavailablePhoto}
                </p>
              ) : (
                <Image
                  src={withThumbWidth(productImagePath(product.asset_id), 960)}
                  alt={product.name}
                  fill
                  sizes="(max-width: 639px) 90vw, 500px"
                  unoptimized
                  className="object-contain"
                  onError={() => setFailed(true)}
                />
              )}
            </div>
            <p className="mt-5 text-2xl font-semibold">
              <bdi>{price}</bdi>
            </p>
            <Dialog.Description
              dir="auto"
              className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/75"
            >
              {product.description?.trim() || t.noDescription}
            </Dialog.Description>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
