"use client";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Dialog } from "@base-ui/react/dialog";
import type { Locale } from "@/i18n/config";
import { productImagePath, type ProductItem } from "./schema";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { productMessages } from "./messages";
export function ProductGallery({
  items,
  locale,
  contact,
  palette,
  layout = "cards",
  title,
  footer,
  anchors = true,
  heading = true,
}: {
  items: ProductItem[];
  locale: Locale;
  contact?: { slug: string; whatsapp: string | null; phone: string | null };
  palette?: string;
  /** "list" joins rows in one surface with the price at the end. */
  layout?: "cards" | "list";
  title?: string;
  /** Last row of the list, e.g. the owner's "add service" button. */
  footer?: ReactNode;
  /** False for a second copy of the list on the page (no duplicate ids). */
  anchors?: boolean;
  /** False hides the title visually, e.g. inside the profile's catalog tab. */
  heading?: boolean;
}) {
  if (!items.length && !footer) return null;
  const t = productMessages[locale];
  const money = new Intl.NumberFormat(locale === "he" ? "he-IL" : "ru-RU", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: items.every((item) => item.price_agorot % 100 === 0)
      ? 0
      : 2,
  });
  const list = layout === "list";
  const price = (item: ProductItem) => (
    <bdi>{money.format(item.price_agorot / 100)}</bdi>
  );
  return (
    <section
      id={anchors ? "products" : undefined}
      aria-label={title ?? t.title}
      className={list ? "profile-section" : "mt-9 border-t border-border pt-7"}
    >
      <h2
        className={
          !heading
            ? "sr-only"
            : list
              ? "profile-section-title"
              : "text-2xl font-semibold"
        }
      >
        {title ?? t.title}
      </h2>
      <div
        className={
          list
            ? "mt-3 divide-y divide-border overflow-hidden rounded-[20px] border border-border bg-surface"
            : "mt-4 grid gap-2.5 sm:grid-cols-2 sm:gap-3"
        }
      >
        {items.map((item) => (
          <article
            key={item.id}
            id={anchors ? "product-" + item.id : undefined}
            className="min-w-0"
          >
            <Dialog.Root>
              <Dialog.Trigger
                className={
                  list
                    ? "flex w-full min-w-0 items-center gap-3.5 p-3 text-start transition-colors hover:bg-primary/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                    : "flex w-full min-w-0 items-center gap-3 rounded-2xl border border-border bg-surface p-2 text-start transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
                }
                aria-label={t.open + ": " + item.name}
              >
                <span className="relative block size-16 shrink-0 overflow-hidden rounded-xl bg-muted sm:size-[72px]">
                  <Image
                    src={withThumbWidth(productImagePath(item.asset_id), 192)}
                    alt={item.name}
                    fill
                    sizes="72px"
                    unoptimized
                    className="object-cover"
                  />
                </span>
                <span className="block min-w-0 flex-1">
                  <span
                    dir="auto"
                    className="line-clamp-2 break-words text-[15px] font-semibold leading-snug"
                  >
                    {item.name}
                  </span>
                  {item.description.trim() && (
                    <span
                      dir="auto"
                      data-product-description=""
                      className="mt-0.5 block truncate text-[13px] leading-snug text-foreground/70"
                    >
                      {item.description.trim().split("\n")[0]}
                    </span>
                  )}
                  {!list && (
                    <span className="mt-1 block text-[15px] font-semibold text-primary">
                      {price(item)}
                    </span>
                  )}
                </span>
                {list && (
                  <span className="shrink-0 whitespace-nowrap text-base font-semibold text-primary">
                    {price(item)}
                  </span>
                )}
                <span
                  aria-hidden="true"
                  hidden={list}
                  className="me-1 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-primary"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="size-4 rtl:-scale-x-100"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m9 5 7 7-7 7" />
                  </svg>
                </span>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
                <Dialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3 sm:p-6">
                  <Dialog.Popup
                    data-palette={palette}
                    dir={locale === "he" ? "rtl" : "ltr"}
                    className="relative max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-border bg-surface p-5 text-foreground shadow-xl sm:p-7"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <Dialog.Title
                        dir="auto"
                        className="min-w-0 break-words text-2xl font-semibold"
                      >
                        {item.name}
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
                    <div className="relative mt-4 aspect-[4/3] rounded-2xl bg-background">
                      <Image
                        src={withThumbWidth(
                          productImagePath(item.asset_id),
                          960,
                        )}
                        alt={item.name}
                        fill
                        sizes="(max-width: 639px) 90vw, 500px"
                        unoptimized
                        className="object-contain"
                      />
                    </div>
                    <p className="mt-5 text-2xl font-semibold">{price(item)}</p>
                    <Dialog.Description className="sr-only">
                      {t.contactHint}
                    </Dialog.Description>
                    {item.description.trim() && (
                      <p
                        dir="auto"
                        className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/75"
                      >
                        {item.description}
                      </p>
                    )}
                    {contact && (
                      <div className="mt-6 flex flex-wrap gap-3">
                        <Link
                          href={
                            "/" +
                            locale +
                            "/messages/new?profile=" +
                            encodeURIComponent(contact.slug) +
                            "&product=" +
                            item.id
                          }
                          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-primary px-5 py-3 font-medium text-primary-foreground hover:opacity-90"
                        >
                          {t.write}
                        </Link>
                        {contact.phone && (
                          <a
                            href={"tel:" + contact.phone}
                            data-analytics-event="phone_clicked"
                            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-border px-5 py-3 font-medium hover:bg-primary/5"
                          >
                            {t.call}
                          </a>
                        )}
                      </div>
                    )}
                  </Dialog.Popup>
                </Dialog.Viewport>
              </Dialog.Portal>
            </Dialog.Root>
          </article>
        ))}
        {footer}
      </div>
    </section>
  );
}
