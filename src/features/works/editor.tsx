"use client";
import { SaveToast } from "@/components/ui/save-toast";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { useTabDraft } from "@/components/forms/use-tab-draft";
import { RecoveryNotice } from "@/components/forms/recovery-notice";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import {
  MAX_VIDEO_BYTES,
  MAX_WORKS,
  MAX_VIDEOS,
  type WorkItem,
} from "./schema";
import { WorkMedia } from "./media";
import {
  MAX_WORK_PHOTO_BYTES,
  isWorkPhoto,
  workFileType,
} from "./photo-limits";

const captionsSchema = z.record(z.string().max(100), z.string().max(200));
const captionValues = (items: WorkItem[]) =>
  Object.fromEntries(items.map((item) => [item.assetId, item.caption]));

import { editorApi, useEditTarget } from "@/features/profiles/edit-target";

export function WorksEditor({
  recoveryKey,
  locale,
  initial,
  revision,
  disabled,
  dirty,
  onChange,
  onBusy,
  onDirty,
}: {
  recoveryKey: string;
  locale: Locale;
  initial: WorkItem[];
  revision: number;
  disabled: boolean;
  dirty: boolean;
  onChange: (revision: number) => void;
  onBusy: (busy: boolean) => void;
  onDirty: (dirty: boolean) => void;
}) {
  const editOwner = useEditTarget();
  const [items, setItems] = useState(initial);
  const recovery = useTabDraft(
    recoveryKey,
    captionValues(items),
    captionsSchema,
  );
  const captions = recovery.value;
  const [pending, setPending] = useState(false);
  const busyRef = useRef(false);
  const [progress, setProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const t =
    locale === "ru"
      ? {
          title: "Мои работы",
          hint: "Выберите сразу несколько фото или видео. Всего до 12 материалов, из них до 3 видео. Фото JPEG, HEIC/HEIF, PNG, WebP — до 25 МБ и 50 Мп, в том числе с iPhone. Мы сами уменьшим фото и уберём метаданные. Видео MP4, MOV, WebM — до 25 МБ и 60 секунд.",
          publication:
            "Материалы готовятся в редакторе. Подписи сохраняйте кнопкой под материалом, затем сохраните раздел «Каталог», чтобы применить изменения.",
          saveFirst: "Сначала сохраните профиль.",
          saveChanges: "Сначала сохраните изменения профиля.",
          add: "Добавить фото или видео",
          caption: "Подпись",
          save: "Сохранить подпись",
          remove: "Удалить материал",
          pending: "Обрабатываем материал… Видео может занять около минуты.",
          saved: "Работы сохранены в редакторе профиля.",
          empty:
            "Покажите примеры своих работ — добавьте фото или короткое видео.",
          invalidFile:
            "Файл не подходит. Выберите корректное фото или видео в указанном формате.",
          tooLarge: "Превышен размер, разрешение или длительность файла.",
          conflict: "Профиль изменился в другой вкладке. Обновите страницу.",
          limit: "Достигнут лимит: 12 материалов, из них не более 3 видео.",
          unavailable: "Не удалось сохранить материал. Попробуйте позже.",
          count: "Материалов",
          uploading: "Загружаем",
          uploaded: "Добавлено",
          failed: "Не удалось добавить",
        }
      : {
          title: "העבודות שלי",
          hint: "אפשר לבחור כמה תמונות או סרטונים יחד. עד 12 חומרים, מתוכם עד 3 סרטונים. תמונות JPEG, HEIC/HEIF, PNG, WebP עד 25MB ו־50 מגה־פיקסל, גם מ־iPhone. התמונות מוקטנות ונתוני המטא מוסרים אוטומטית. סרטוני MP4, MOV, WebM עד 25MB ו־60 שניות.",
          publication:
            "החומרים מוכנים בעורך. שמרו כיתובים בעזרת הכפתור שמתחת לחומר, ואז שמרו את אזור הקטלוג כדי להחיל את השינויים.",
          saveFirst: "שמרו קודם את הפרופיל.",
          saveChanges: "שמרו קודם את השינויים בפרופיל.",
          add: "הוספת תמונה או סרטון",
          caption: "כיתוב",
          save: "שמירת הכיתוב",
          remove: "מחיקת החומר",
          pending: "מעבדים את החומר… סרטון עשוי להימשך כדקה.",
          saved: "העבודות נשמרו בעורך הפרופיל.",
          empty: "הציגו דוגמאות לעבודות שלכם — הוסיפו תמונה או סרטון קצר.",
          invalidFile:
            "הקובץ אינו מתאים. בחרו תמונה או סרטון תקינים בפורמט המצוין.",
          tooLarge: "הקובץ חורג ממגבלת הגודל, הרזולוציה או משך הסרטון.",
          conflict: "הפרופיל השתנה בלשונית אחרת. רעננו את העורך.",
          limit: "הגעתם למגבלה: עד 12 חומרים ומתוכם עד 3 סרטונים.",
          unavailable: "לא ניתן לשמור את החומר. נסו שוב מאוחר יותר.",
          count: "חומרים",
          uploading: "מעלים",
          uploaded: "נוספו",
          failed: "לא ניתן להוסיף",
        };
  useEffect(() => {
    onDirty(
      recovery.conflict ||
        items.some(
          (item) =>
            captions[item.assetId] !== undefined &&
            captions[item.assetId] !== item.caption,
        ),
    );
  }, [captions, items, onDirty, recovery.conflict]);
  function acceptWorks(next: WorkItem[], changedId?: string) {
    const baseline = captionValues(next);
    const values = Object.fromEntries(
      next.map((item) => [
        item.assetId,
        item.assetId === changedId
          ? item.caption
          : (captions[item.assetId] ?? item.caption),
      ]),
    );
    setItems(next);
    recovery.setValue(values, JSON.stringify(baseline));
  }
  async function mutate(
    form: FormData,
    method: "POST" | "PATCH",
    changedId?: string,
  ) {
    if (busyRef.current || disabled || dirty) return;
    busyRef.current = true;
    setPending(true);
    onBusy(true);
    setMessage(null);
    form.set("revision", String(revision));
    try {
      const response = await fetch(editorApi("/api/works", editOwner), {
        method,
        body: form,
      });
      const data: { error?: string; revision?: number; works?: WorkItem[] } =
        await response.json();
      if (!response.ok || !data.revision || !data.works) {
        setMessage(
          data.error && data.error in t
            ? t[data.error as keyof typeof t]
            : t.unavailable,
        );
        return;
      }
      acceptWorks(data.works, changedId);
      onChange(data.revision);
      setSavedCount((count) => count + 1);
    } catch {
      setMessage(t.unavailable);
    } finally {
      busyRef.current = false;
      setPending(false);
      onBusy(false);
    }
  }
  async function uploadBatch(files: File[]) {
    if (!files.length || busyRef.current || disabled || dirty || revision < 1)
      return;
    const videos = files.filter((file) =>
      workFileType(file).startsWith("video/"),
    ).length;
    if (
      items.length + files.length > MAX_WORKS ||
      items.filter((item) => item.kind === "video").length + videos > MAX_VIDEOS
    ) {
      setMessage(t.limit);
      return;
    }
    busyRef.current = true;
    setPending(true);
    onBusy(true);
    setMessage(null);
    let nextRevision = revision;
    let added = 0;
    const failures: string[] = [];
    try {
      for (const [index, file] of files.entries()) {
        setProgress({ current: index + 1, total: files.length });
        const mime = workFileType(file);
        if (
          file.size >
          (isWorkPhoto(mime) ? MAX_WORK_PHOTO_BYTES : MAX_VIDEO_BYTES)
        ) {
          failures.push(`${file.name}: ${t.tooLarge}`);
          continue;
        }
        const form = new FormData();
        form.set("revision", String(nextRevision));
        form.set("file", file);
        const response = await fetch(editorApi("/api/works", editOwner), {
          method: "POST",
          body: form,
        });
        const data: { error?: string; revision?: number; works?: WorkItem[] } =
          await response.json();
        if (!response.ok || !data.revision || !data.works) {
          const reason =
            data.error && data.error in t
              ? t[data.error as keyof typeof t]
              : t.unavailable;
          failures.push(`${file.name}: ${reason}`);
          if ([401, 403, 409, 429, 503].includes(response.status)) break;
          continue;
        }
        nextRevision = data.revision;
        acceptWorks(data.works);
        onChange(nextRevision);
        added++;
      }
      if (failures.length)
        setMessage(
          `${t.uploaded}: ${added}/${files.length}. ${t.failed}: ${failures.join("; ")}`,
        );
      else setSavedCount((count) => count + 1);
    } catch {
      setMessage(`${t.uploaded}: ${added}/${files.length}. ${t.unavailable}`);
    } finally {
      busyRef.current = false;
      setProgress(null);
      setPending(false);
      onBusy(false);
    }
  }
  const blocked =
    disabled || dirty || pending || revision < 1 || recovery.conflict;
  return (
    <section
      id="profile-works"
      aria-labelledby="works-editor-title"
      className="surface-card mt-8 space-y-5 rounded-[1.5rem] border border-border bg-surface p-5 sm:p-7"
    >
      <h2 id="works-editor-title" className="text-2xl font-semibold">
        {t.title}
      </h2>
      <RecoveryNotice
        locale={locale}
        recovery={{
          ...recovery,
          unavailable:
            recovery.unavailable &&
            items.some((item) => captions[item.assetId] !== item.caption),
        }}
      />
      <p className="text-sm leading-relaxed text-foreground/70">
        {locale === "ru"
          ? "Соберите отдельный альбом: фотографии и видео откроются в удобном просмотре внутри анкеты."
          : "בנו אלבום נפרד: התמונות והסרטונים ייפתחו לצפייה בתוך הפרופיל."}
      </p>
      <details className="text-sm leading-relaxed text-foreground/70">
        <summary className="min-h-11 cursor-pointer py-3 font-medium">
          {locale === "ru" ? "Форматы и ограничения" : "פורמטים ומגבלות"}
        </summary>
        <p className="pb-3">{t.hint}</p>
      </details>
      <p className="text-sm leading-relaxed text-foreground/70">
        {t.publication}
      </p>
      {revision < 1 && <p className="text-sm">{t.saveFirst}</p>}
      {dirty && <p className="text-sm">{t.saveChanges}</p>}
      <p className="text-sm">
        {t.count}: {items.length}/{MAX_WORKS} ·{" "}
        {items.filter((item) => item.kind === "video").length}/{MAX_VIDEOS}{" "}
        {locale === "ru" ? "видео" : "סרטונים"}
      </p>
      <label className="block text-sm font-medium">
        {t.add}
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif,video/mp4,video/quicktime,video/webm"
          disabled={blocked || items.length >= MAX_WORKS}
          className="mt-3 block max-w-full text-sm file:me-3 file:rounded-lg file:border file:border-border file:bg-background file:px-4 file:py-3 disabled:opacity-50"
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            void uploadBatch(files);
          }}
        />
      </label>
      <div
        role="status"
        aria-live="polite"
        className="break-words text-sm text-primary"
      >
        {pending
          ? progress
            ? `${t.uploading} ${progress.current}/${progress.total}. ${t.pending}`
            : t.pending
          : message}
      </div>
      <SaveToast message={savedCount ? t.saved : null} trigger={savedCount} />
      {!items.length && (
        <p className="rounded-xl border border-dashed border-border p-7 text-center text-sm text-foreground/70">
          {t.empty}
        </p>
      )}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, index) => (
          <div
            key={item.assetId}
            className="min-w-0 space-y-3 rounded-xl border border-border p-3"
          >
            <WorkMedia item={item} locale={locale} />
            <label
              htmlFor={`work-caption-${item.assetId}`}
              className="block text-sm"
            >
              {t.caption} {index + 1}
            </label>
            <textarea
              id={`work-caption-${item.assetId}`}
              maxLength={200}
              disabled={blocked}
              dir="auto"
              value={captions[item.assetId] ?? item.caption}
              onChange={(event) =>
                recovery.setValue({
                  ...captions,
                  [item.assetId]: event.target.value,
                })
              }
              className="mt-2 min-h-20 w-full rounded-lg border border-border p-3"
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={
                  blocked ||
                  (captions[item.assetId] ?? item.caption) === item.caption
                }
                onClick={() => {
                  const form = new FormData();
                  form.set("assetId", item.assetId);
                  form.set("intent", "caption");
                  form.set("caption", captions[item.assetId] ?? item.caption);
                  void mutate(form, "PATCH", item.assetId);
                }}
              >
                {t.save}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={blocked}
                aria-label={`${t.remove} ${index + 1}`}
                onClick={() => {
                  const form = new FormData();
                  form.set("assetId", item.assetId);
                  form.set("intent", "remove");
                  void mutate(form, "PATCH", item.assetId);
                }}
              >
                {t.remove}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
