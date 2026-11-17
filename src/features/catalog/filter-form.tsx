"use client";

import { useState, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { saveVisitorCity } from "@/features/locations/visitor-actions";
import { preferManualCity } from "@/features/locations/visitor-preference";
import { track } from "@/features/analytics/client";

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
