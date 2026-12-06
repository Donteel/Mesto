// Shared by server data loaders and the row/section views.
export type ProfileExtras = {
  /** First few photos (or video posters) for the strip on a row card. */
  works: { assetId: string; kind: "image" | "video" }[];
  workCount: number;
  /** Priced services in the owner's order; free/zero prices are left out. */
  products: { name: string; price: number }[];
};

/** Lowest price among the given profiles' services, or null. */
export function lowestPrice(entries: (ProfileExtras | undefined)[]) {
  let lowest: number | null = null;
  for (const entry of entries)
    for (const product of entry?.products ?? [])
      if (lowest === null || product.price < lowest) lowest = product.price;
  return lowest;
}

export function formatPrice(value: number, locale: string) {
  return new Intl.NumberFormat(locale === "he" ? "he-IL" : "ru-RU", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);
}
