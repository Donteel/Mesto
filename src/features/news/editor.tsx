"use client";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { saveNews, manageNews } from "./actions";
import { newsMessages } from "./messages";
import type { NewsState } from "./schema";

export function NewsEditor({
  locale,
  id,
  revision = 0,
  initialTitleRu = "",
  initialBodyRu = "",
  initialTitleHe = "",
  initialBodyHe = "",
  published = false,
}: {
  locale: Locale;
  id: string;
  revision?: number;
  initialTitleRu?: string;
  initialBodyRu?: string;
  initialTitleHe?: string;
  initialBodyHe?: string;
  published?: boolean;
}) {
  const t = newsMessages[locale];
  const [content, setContent] = useState({
    titleRu: initialTitleRu,
    bodyRu: initialBodyRu,
    titleHe: initialTitleHe,
    bodyHe: initialBodyHe,
  });
  const versions = [
    {
      lang: "ru",
      dir: "ltr",
      legend: t.russian,
      titleField: "titleRu",
      bodyField: "bodyRu",
      titleLabel: t.headingRu,
      bodyLabel: t.bodyRu,
    },
    {
      lang: "he",
      dir: "rtl",
      legend: t.hebrew,
      titleField: "titleHe",
      bodyField: "bodyHe",
      titleLabel: t.headingHe,
      bodyLabel: t.bodyHe,
    },
  ] as const;
  const [state, action, pending] = useActionState(
    saveNews.bind(null, locale, id, revision),
    {} as NewsState,
  );
  const [management, manage, managing] = useActionState(
    manageNews.bind(null, locale, id, revision),
    {} as NewsState,
  );
  const [confirm, setConfirm] = useState(false);
  const busy = pending || managing;
  const input =
    "mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 text-base focus-visible:outline-2 focus-visible:outline-primary";
  return (
    <div className="space-y-8">
      <form
        action={action}
        className="space-y-6 rounded-2xl border border-border bg-surface p-5 sm:p-8"
        aria-busy={pending}
      >
        <fieldset disabled={busy} className="min-w-0 space-y-6">
          {versions.map((version) => (
            <fieldset key={version.lang} className="min-w-0 space-y-5">
              <legend className="mb-4 text-lg font-semibold">
                {version.legend}
              </legend>
              <label className="block text-sm font-medium">
                {version.titleLabel}
                <input
                  name={version.titleField}
                  lang={version.lang}
                  dir={version.dir}
                  maxLength={180}
                  value={content[version.titleField]}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      [version.titleField]: e.target.value,
                    })
                  }
                  className={input}
                />
              </label>
              <label className="block text-sm font-medium">
                {version.bodyLabel}
                <textarea
                  name={version.bodyField}
                  lang={version.lang}
                  dir={version.dir}
                  maxLength={20000}
                  rows={8}
                  value={content[version.bodyField]}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      [version.bodyField]: e.target.value,
                    })
                  }
                  className={input + " resize-y leading-relaxed"}
                />
              </label>
            </fieldset>
          ))}
          <p className="max-w-2xl text-sm leading-relaxed text-foreground/70">
            {t.hint}
          </p>
          {state.error && (
            <p role="alert" className="text-sm text-foreground">
              {t[state.error]}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button name="intent" value="draft" variant="outline">
              {t.save}
            </Button>
            <Button name="intent" value="publish">
              {t.publish}
            </Button>
          </div>
        </fieldset>
        {pending && (
          <p role="status" className="text-sm">
            {t.pending}
          </p>
        )}
      </form>
      {revision > 0 && (
        <form
          action={manage}
          className="space-y-4 border-t border-border pt-6"
          aria-busy={managing}
        >
          <fieldset disabled={busy} className="min-w-0 space-y-4">
            {management.error && (
              <p role="alert" className="text-sm">
                {t[management.error]}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              {published && (
                <Button name="operation" value="unpublish" variant="outline">
                  {t.unpublish}
                </Button>
              )}
              {!confirm && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setConfirm(true)}
                >
                  {t.remove}
                </Button>
              )}
            </div>
            {confirm && (
              <div className="space-y-3 rounded-xl border border-border p-4">
                <p className="text-sm">{t.deleteHint}</p>
                <input type="hidden" name="confirmed" value="yes" />
                <div className="flex flex-wrap gap-3">
                  <Button name="operation" value="delete" variant="outline">
                    {t.confirm}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setConfirm(false)}
                  >
                    {t.cancel}
                  </Button>
                </div>
              </div>
            )}
          </fieldset>
          {managing && (
            <p role="status" className="text-sm">
              {t.pending}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
