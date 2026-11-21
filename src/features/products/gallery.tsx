"use client";
import Image from "next/image";
import Link from "next/link";
import { Dialog } from "@base-ui/react/dialog";
import type { Locale } from "@/i18n/config";
import { productImagePath, type ProductItem } from "./schema";
import { productMessages } from "./messages";
export function ProductGallery({
  items,
  locale,
  contact,
  palette,
}: {
  items: ProductItem[];
  locale: Locale;
  contact?: { slug: string; whatsapp: string | null; phone: string | null };
  palette?: string;
}) {
  if (!items.length) return null;
  const t = productMessages[locale];
  const money = new Intl.NumberFormat(locale === "he" ? "he-IL" : "ru-RU", {
    style: "currency",
    currency: "ILS",
  });
  return (
    <section
      id="products"
      aria-label={t.title}
      className="mt-9 border-t border-border pt-7"
    >
      <h2 className="text-2xl font-semibold">{t.title}</h2>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {items.map((item) => (
          <article key={item.id} id={"product-" + item.id} className="min-w-0">
            <Dialog.Root>
              <Dialog.Trigger
                className="grid w-full min-w-0 grid-cols-[80px_minmax(0,1fr)] overflow-hidden rounded-2xl border border-border bg-background/50 text-start transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:block"
                aria-label={t.open + ": " + item.name}
              >
                <span className="relative block aspect-square bg-background">
                  <Image
                    src={productImagePath(item.asset_id)}
                    alt=""
                    fill
                    sizes="(max-width: 639px) 80px, 360px"
                    unoptimized
                    className="object-contain"
                  />
                </span>
                <span className="block min-w-0 p-3 sm:p-5">
                  <span
                    dir="auto"
                    className="block break-words text-lg font-semibold"
                  >
                    {item.name}
                  </span>
                  <span className="mt-2 block text-xl font-semibold">
                    <bdi>{money.format(item.price_agorot / 100)}</bdi>
                  </span>
                  {item.description.trim() && (
                    <span
                      dir="auto"
                      data-product-description=""
                      className="mt-3 hidden whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/75 sm:line-clamp-3"
                    >
                      {item.description}
                    </span>
                  )}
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
                        src={productImagePath(item.asset_id)}
                        alt={item.name}
                        fill
                        sizes="(max-width: 639px) 90vw, 500px"
                        unoptimized
                        className="object-contain"
                      />
                    </div>
                    <p className="mt-5 text-2xl font-semibold">
                      <bdi>{money.format(item.price_agorot / 100)}</bdi>
                    </p>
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
      </div>
    </section>
  );
}
