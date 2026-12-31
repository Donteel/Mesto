"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { saveNews, manageNews } from "./actions";
import { newsMessages } from "./messages";
import { newsEditorMessages } from "./editor-messages";
import {
  legacyNewsDocument,
  parseNewsDocument,
  type NewsDocument,
} from "./document";
import { NewsArticle } from "./article";
import { RichNewsEditor, type NewsImageAsset } from "./rich-editor";
import type { NewsState } from "./schema";
function initialDocument(document: unknown, body: string) {
  return document ? parseNewsDocument(document) : legacyNewsDocument(body);
}
export function NewsEditor({
  locale,
  id,
  revision = 0,
  initialTitleRu = "",
  initialBodyRu = "",
  initialTitleHe = "",
  initialBodyHe = "",
  initialDocumentRu,
  initialDocumentHe,
  initialAssets = [],
  published = false,
}: {
  locale: Locale;
  id: string;
  revision?: number;
  initialTitleRu?: string;
  initialBodyRu?: string;
  initialTitleHe?: string;
  initialBodyHe?: string;
  initialDocumentRu?: unknown;
  initialDocumentHe?: unknown;
  initialAssets?: NewsImageAsset[];
  published?: boolean;
}) {
  const t = newsMessages[locale],
    e = newsEditorMessages[locale];
  const [currentRevision, setRevision] = useState(revision);
  const [language, setLanguage] = useState<Locale>(locale);
  const [titles, setTitles] = useState({
    ru: initialTitleRu,
    he: initialTitleHe,
  });
  const [documents, setDocuments] = useState(() => ({
    ru: initialDocument(initialDocumentRu, initialBodyRu),
    he: initialDocument(initialDocumentHe, initialBodyHe),
  }));
  const [assets, setAssets] = useState(initialAssets);
  const [preview, setPreview] = useState(false),
    [dirty, setDirty] = useState(false),
    [uploading, setUploading] = useState(false);
  const [invalid, setInvalid] = useState({ ru: false, he: false }),
    [ready, setReady] = useState({ ru: false, he: false });
  const [confirm, setConfirm] = useState(false);
  const allowNavigation = useRef(false);
  const [state, action, pending] = useActionState(
    saveNews.bind(null, locale, id, currentRevision),
    {} as NewsState,
  );
  const [management, manage, managing] = useActionState(
    manageNews.bind(null, locale, id, currentRevision),
    {} as NewsState,
  );
  const busy = pending || managing || uploading;
  const invalidDocument = invalid.ru || invalid.he;
  const canSave = !busy && !invalidDocument && ready.ru && ready.he;
  useEffect(() => {
    if (state.error || management.error) allowNavigation.current = false;
  }, [state, management]);
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!allowNavigation.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const navigate = (event: MouseEvent) => {
      if (
        allowNavigation.current ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = (event.target as Element).closest?.(
        "a[href]",
      ) as HTMLAnchorElement | null;
      if (
        !link ||
        link.target === "_blank" ||
        link.hasAttribute("download") ||
        link.href === window.location.href
      )
        return;
      if (!window.confirm(e.unsaved)) {
        event.preventDefault();
        event.stopPropagation();
      } else allowNavigation.current = true;
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", navigate, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", navigate, true);
    };
  }, [dirty, e.unsaved]);
  function changeDocument(lang: Locale, document: NewsDocument) {
    setDocuments((value) => ({ ...value, [lang]: document }));
    setDirty(true);
  }
  async function upload(file: File): Promise<NewsImageAsset> {
    const form = new FormData();
    form.set("file", file);
    form.set("newsId", id);
    form.set("revision", String(currentRevision));
    let response: Response;
    try {
      response = await fetch("/api/news/images", {
        method: "POST",
        body: form,
      });
    } catch {
      throw new Error("unavailable");
    }
    const data = await response.json();
    if (Number.isInteger(data.revision) && data.revision > 0)
      setRevision(data.revision);
    if (!response.ok)
      throw new Error(
        typeof data.error === "string" ? data.error : "unavailable",
      );
    if (
      typeof data.assetId !== "string" ||
      !Number.isInteger(data.width) ||
      !Number.isInteger(data.height)
    )
      throw new Error("unavailable");
    const asset = {
      id: data.assetId as string,
      width: data.width as number,
      height: data.height as number,
    };
    setAssets((value) => [...value, asset]);
    setDirty(true);
    return asset;
  }
  return (
    <div className="space-y-8 news-author">
      <form
        action={action}
        aria-busy={pending}
        onSubmit={(event) => {
          if (!canSave) {
            event.preventDefault();
            return;
          }
          allowNavigation.current = true;
        }}
        className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
      >
        <input type="hidden" name="titleRu" value={titles.ru} />
        <input type="hidden" name="titleHe" value={titles.he} />
        <input
          type="hidden"
          name="documentRu"
          value={JSON.stringify(documents.ru)}
        />
        <input
          type="hidden"
          name="documentHe"
          value={JSON.stringify(documents.he)}
        />
        <div className="news-author-topbar">
          <div
            role="tablist"
            aria-label={e.language}
            className="news-language-tabs"
          >
            {(["ru", "he"] as const).map((lang) => (
              <button
                key={lang}
                id={`news-tab-${lang}`}
                role="tab"
                type="button"
                aria-selected={language === lang}
                aria-controls={`news-panel-${lang}`}
                tabIndex={language === lang ? 0 : -1}
                disabled={busy}
                onKeyDown={(event) => {
                  if (
                    ["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                      event.key,
                    )
                  ) {
                    event.preventDefault();
                    const next =
                      event.key === "Home"
                        ? "ru"
                        : event.key === "End"
                          ? "he"
                          : lang === "ru"
                            ? "he"
                            : "ru";
                    setLanguage(next);
                    document.getElementById(`news-tab-${next}`)?.focus();
                  }
                }}
                onClick={() => setLanguage(lang)}
              >
                {lang === "ru" ? t.russian : t.hebrew}
                <span
                  className={
                    titles[lang].trim()
                      ? "news-language-dot is-filled"
                      : "news-language-dot"
                  }
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
          <button
            type="button"
            className="news-preview-toggle"
            aria-pressed={preview}
            disabled={busy || invalidDocument}
            onClick={() => setPreview(!preview)}
          >
            {preview ? e.edit : e.preview}
          </button>
        </div>
        <aside
          id="news-publishing-hint"
          role="note"
          className="border-b border-border bg-primary/5 px-5 py-4 text-sm font-medium leading-relaxed text-foreground sm:px-8"
        >
          {t.translations}
        </aside>
        {(["ru", "he"] as const).map((lang) => (
          <div
            key={lang}
            role="tabpanel"
            id={`news-panel-${lang}`}
            aria-labelledby={`news-tab-${lang}`}
            hidden={language !== lang}
            dir={lang === "he" ? "rtl" : "ltr"}
          >
            <div hidden={preview}>
              <div className="news-title-area">
                <label htmlFor={`news-title-${lang}`} className="sr-only">
                  {lang === "ru" ? t.headingRu : t.headingHe}
                </label>
                <textarea
                  id={`news-title-${lang}`}
                  rows={1}
                  aria-label={lang === "ru" ? t.headingRu : t.headingHe}
                  lang={lang}
                  dir={lang === "he" ? "rtl" : "ltr"}
                  value={titles[lang]}
                  maxLength={180}
                  placeholder={t.heading}
                  disabled={busy}
                  onChange={(event) => {
                    setTitles((value) => ({
                      ...value,
                      [lang]: event.target.value.replace(/[\r\n]+/g, " "),
                    }));
                    setDirty(true);
                  }}
                  className="news-title-input"
                />
              </div>
              <RichNewsEditor
                locale={locale}
                language={lang}
                label={lang === "ru" ? t.bodyRu : t.bodyHe}
                initialDocument={documents[lang]}
                disabled={busy}
                assets={assets}
                onChange={(document) => changeDocument(lang, document)}
                onInvalid={(value) =>
                  setInvalid((current) => ({ ...current, [lang]: value }))
                }
                onUpload={upload}
                onBusy={setUploading}
                onReady={() =>
                  setReady((current) => ({ ...current, [lang]: true }))
                }
              />
            </div>
            {preview && (
              <article className="news-article-preview">
                <h1 className="mb-8 wrap-anywhere text-3xl font-semibold leading-tight sm:text-5xl">
                  {titles[lang] || t.heading}
                </h1>
                <NewsArticle document={documents[lang]} locale={lang} />
              </article>
            )}
          </div>
        ))}
        <div className="news-author-actions">
          <p className="max-w-lg text-sm leading-relaxed text-foreground/65">
            {t.hint}
          </p>
          {invalidDocument && (
            <p role="alert" className="text-sm text-danger">
              {e.invalid}
            </p>
          )}
          {state.error && (
            <p role="alert" className="text-sm text-danger">
              {t[state.error]}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              className="min-h-11"
              name="intent"
              value="draft"
              variant="outline"
              disabled={!canSave}
            >
              {t.save}
            </Button>
            <Button
              className="min-h-11"
              name="intent"
              value="publish"
              aria-describedby="news-publishing-hint"
              disabled={!canSave}
            >
              {t.publish}
            </Button>
            {pending && (
              <p role="status" className="text-sm">
                {t.pending}
              </p>
            )}
          </div>
        </div>
      </form>
      {currentRevision > 0 && (
        <form
          action={manage}
          onSubmit={() => {
            allowNavigation.current = true;
          }}
          aria-busy={managing}
          className="space-y-4 border-t border-border pt-6"
        >
          <fieldset disabled={busy} className="min-w-0 space-y-4">
            {management.error && (
              <p role="alert" className="text-sm">
                {t[management.error]}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              {published && (
                <Button
                  className="min-h-11"
                  name="operation"
                  value="unpublish"
                  variant="outline"
                >
                  {t.unpublish}
                </Button>
              )}
              {!confirm && (
                <Button
                  className="min-h-11"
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
