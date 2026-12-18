"use client";

import { useState, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { saveVisitorCity } from "@/features/locations/visitor-actions";
import { preferManualCity } from "@/features/locations/visitor-preference";
import { track } from "@/features/analytics/client";

// Only well-formed codes are sent; anything else is left out.
function code(key: "category" | "city", value: FormDataEntryValue | null) {
  return typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,69}$/.test(value)
    ? { [key]: value }
    : {};
}

export function CatalogFilterForm({
  locale,
  children,
  className,
}: {
  locale: Locale;
  children: ReactNode;
  className: string;
}) {
  const [submitting, setSubmitting] = useState(false);
  return (
    <form
      action={`/${locale}#catalog`}
      method="get"
      className={className}
      aria-busy={submitting}
      onSubmit={async (event) => {
        event.preventDefault();
        if (submitting) return;
        const form = event.currentTarget;
        const values = new FormData(form);
        track({
          event: "catalog_searched",
          locale,
          has_query: Boolean(String(values.get("q") ?? "").trim()),
          has_city: Boolean(values.get("city")),
          has_category: Boolean(values.get("category")),
          ...code("category", values.get("category")),
          ...code("city", values.get("city")),
        });
        setSubmitting(true);
        const city = values.get("city");
        try {
          if (typeof city === "string" && city && !city.startsWith("zone-")) {
            preferManualCity();
            await saveVisitorCity(city);
          }
        } finally {
          form.submit();
          setSubmitting(false);
        }
      }}
    >
      {children}
    </form>
  );
}
