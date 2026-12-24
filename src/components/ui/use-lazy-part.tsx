"use client";
import { useEffect, useState, type ComponentType } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";

const messages = {
  ru: { failed: "Не удалось загрузить.", retry: "Попробовать снова" },
  he: { failed: "לא הצלחנו לטעון.", retry: "נסו שוב" },
} as const;

/**
 * A heavy part of a form that downloads once `active`, so a page that keeps it
 * behind a tab stays light. A failed download (no network, a new release)
 * offers another try in place, without losing what is typed around it.
 */
export function useLazyPart<Props extends object>(
  load: () => Promise<{ default: ComponentType<Props> }>,
  active: boolean,
) {
  const [Part, setPart] = useState<ComponentType<Props> | null>(null);
  const [failed, setFailed] = useState(false);
  const wanted = active && !Part && !failed;
  useEffect(() => {
    if (!wanted) return;
    let current = true;
    load().then(
      (loaded) => current && setPart(() => loaded.default),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [wanted, load]);
  return { Part, failed, retry: () => setFailed(false) };
}

/** Holds the place of a part that is still downloading or failed to. */
export function LazyPartFallback({
  locale,
  failed,
  retry,
  className,
}: {
  locale: Locale;
  failed: boolean;
  retry: () => void;
  className?: string;
}) {
  const t = messages[locale];
  return (
    <div className={className} aria-busy={!failed}>
      {failed && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-danger">{t.failed}</span>
          <Button type="button" variant="outline" size="sm" onClick={retry}>
            {t.retry}
          </Button>
        </div>
      )}
    </div>
  );
}
