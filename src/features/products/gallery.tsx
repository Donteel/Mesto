import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { productImagePath, type ProductItem } from "./schema";
import { productMessages } from "./messages";

export function ProductGallery({
  items,
  locale,
  contact,
}: {
  items: ProductItem[];
  locale: Locale;
  contact?: { slug: string; whatsapp: string | null; phone: string | null };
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
          <article
            key={item.id}
            id={`product-${item.id}`}
            className="grid min-w-0 grid-cols-[80px_minmax(0,1fr)] overflow-hidden rounded-2xl border border-border bg-background/50 sm:block"
          >
            <div className="relative aspect-square bg-background">
              <Image
                src={productImagePath(item.asset_id)}
                alt={item.name}
                fill
                sizes="(max-width: 639px) 80px, 360px"
                unoptimized
                className="object-contain"
              />
            </div>
            <div className="min-w-0 p-3 sm:p-5">
              <h3 dir="auto" className="break-words text-lg font-semibold">
                {item.name}
              </h3>
              <p className="mt-2 text-xl font-semibold">
                <bdi>{money.format(item.price_agorot / 100)}</bdi>
              </p>
              {item.description.trim() && (
                <p
                  dir="auto"
                  className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/75"
                >
                  {item.description}
                </p>
              )}
              {contact && (
                <div className="mt-5 flex flex-wrap gap-3 text-sm font-medium">
                  {contact.whatsapp ? (
                    <a
                      href={`https://wa.me/${contact.whatsapp.slice(1)}?text=${encodeURIComponent(`${t.inquiry}: ${item.name} (${money.format(item.price_agorot / 100)})`)}`}
                      data-analytics-event="whatsapp_clicked"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
                    >
                      {t.whatsapp}
                    </a>
                  ) : (
                    <Link
                      href={`/${locale}/messages/new?profile=${encodeURIComponent(contact.slug)}`}
                      className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
                    >
                      {t.contact}
                    </Link>
                  )}
                  {contact.phone && (
                    <a
                      href={`tel:${contact.phone}`}
                      data-analytics-event="phone_clicked"
                      className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
                    >
                      {t.call}
                    </a>
                  )}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
