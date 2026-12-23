"use client";
import { photoErrors } from "@/features/uploads/messages";
import { preparePhoto } from "@/features/uploads/shrink-image";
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
import { sendWorkForm } from "./upload";
import { isEdited, type PhotoEdit } from "./photo-edit";
import { WorkPhotoDialog } from "./photo-edit-dialog";
import "./editor.css";
import { MAX_WORK_PHOTO_BYTES, workFileType } from "./photo-limits";

const captionsSchema = z.record(z.string().max(100), z.string().max(200));
const captionValues = (items: WorkItem[]) =>
  Object.fromEntries(items.map((item) => [item.assetId, item.caption]));

import { editorApi, useEditTarget } from "@/features/profiles/edit-target";

type QueuedFile = {
  id: string;
  original: File;
  file: File;
  preview: string;
  video: boolean;
  caption: string;
  edit?: PhotoEdit;
  broken?: boolean;
};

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
    share: number;
  } | null>(null);
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [dragOrder, setDragOrder] = useState<string[] | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const queueRef = useRef(queue);
  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);
  useEffect(
    () => () => {
      for (const entry of queueRef.current) URL.revokeObjectURL(entry.preview);
    },
    [],
  );
  const [message, setMessage] = useState<string | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const t =
    locale === "ru"
      ? {
          title: "Мои работы",
          hint: "Выберите сразу несколько фото или видео. Всего до 100 материалов, из них до 3 видео. Фото JPEG, HEIC/HEIF, PNG, WebP — до 25 МБ и 50 Мп, в том числе с iPhone. Мы сами уменьшим фото и уберём метаданные. Видео MP4, MOV, WebM — до 25 МБ и 60 секунд.",
          publication:
            "Материалы готовятся в редакторе. Описания сохраняйте кнопкой под материалом, затем сохраните раздел «Работы и услуги», чтобы применить изменения.",
          saveFirst: "Сначала сохраните профиль.",
          saveChanges: "Сначала сохраните изменения профиля.",
          add: "Добавить фото или видео",
          caption: "Описание",
          save: "Сохранить описание",
          remove: "Удалить материал",
          pending: "Обрабатываем материал… Видео может занять около минуты.",
          saved: "Работы сохранены в редакторе профиля.",
          empty:
            "Покажите примеры своих работ — добавьте фото или короткое видео.",
          ...photoErrors.ru,
          invalidFile: "Видео не читается. Подойдёт MP4, MOV или WebM.",
          tooLarge:
            "Файл слишком большой: можно до 25 МБ, видео — до 60 секунд.",
          conflict: "Профиль изменился в другой вкладке. Обновите страницу.",
          limit: "Достигнут лимит: 100 материалов, из них не более 3 видео.",
          unavailable: "Не удалось сохранить материал. Попробуйте позже.",
          count: "Материалов",
          uploading: "Загружаем",
          uploaded: "Добавлено",
          failed: "Не удалось добавить",
          chosen: "Выбрано",
          upload: "Загрузить",
          cancelUpload: "Отмена",
          editPhoto: "Изменить фото",
          dropFile: "Убрать из загрузки",
          edited: "Изменено",
          processing: "Обрабатываем на сервере…",
          order:
            "Порядок можно менять: перетащите карточку за ручку или используйте стрелки.",
          drag: "Перетащить работу",
          earlier: "Переместить раньше",
          later: "Переместить позже",
          video: "Видео",
        }
      : {
          title: "העבודות שלי",
          hint: "אפשר לבחור כמה תמונות או סרטונים יחד. עד 100 חומרים, מתוכם עד 3 סרטונים. תמונות JPEG, HEIC/HEIF, PNG, WebP עד 25MB ו־50 מגה־פיקסל, גם מ־iPhone. התמונות מוקטנות ונתוני המטא מוסרים אוטומטית. סרטוני MP4, MOV, WebM עד 25MB ו־60 שניות.",
          publication:
            "החומרים מוכנים בעורך. שמרו תיאורים בעזרת הכפתור שמתחת לחומר, ואז שמרו את אזור הקטלוג כדי להחיל את השינויים.",
          saveFirst: "שמרו קודם את הפרופיל.",
          saveChanges: "שמרו קודם את השינויים בפרופיל.",
          add: "הוספת תמונה או סרטון",
          caption: "תיאור",
          save: "שמירת התיאור",
          remove: "מחיקת החומר",
          pending: "מעבדים את החומר… סרטון עשוי להימשך כדקה.",
          saved: "העבודות נשמרו בעורך הפרופיל.",
          empty: "הציגו דוגמאות לעבודות שלכם — הוסיפו תמונה או סרטון קצר.",
          ...photoErrors.he,
          invalidFile: "לא ניתן לקרוא את הסרטון. אפשר MP4,‏ MOV או WebM.",
          tooLarge: "הקובץ גדול מדי: אפשר עד 25MB, וסרטון עד 60 שניות.",
          conflict: "הפרופיל השתנה בלשונית אחרת. רעננו את העורך.",
          limit: "הגעתם למגבלה: עד 100 חומרים ומתוכם עד 3 סרטונים.",
          unavailable: "לא ניתן לשמור את החומר. נסו שוב מאוחר יותר.",
          count: "חומרים",
          uploading: "מעלים",
          uploaded: "נוספו",
          failed: "לא ניתן להוסיף",
          chosen: "נבחרו",
          upload: "העלאה",
          cancelUpload: "ביטול",
          editPhoto: "עריכת התמונה",
          dropFile: "הסרה מההעלאה",
          edited: "נערכה",
          processing: "מעבדים בשרת…",
          order: "אפשר לשנות את הסדר: גררו כרטיס בעזרת הידית או השתמשו בחצים.",
          drag: "גרירת העבודה",
          earlier: "הזזה קדימה",
          later: "הזזה אחורה",
          video: "סרטון",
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
  function failure(error?: string) {
    return error && error in t ? t[error as keyof typeof t] : t.unavailable;
  }
  async function mutate(
    form: FormData,
    method: "POST" | "PATCH",
    changedId?: string,
  ) {
    if (busyRef.current || disabled || dirty) return false;
    busyRef.current = true;
    setPending(true);
    onBusy(true);
    setMessage(null);
    form.set("revision", String(revision));
    try {
      const { status, data } = await sendWorkForm(
        editorApi("/api/works", editOwner),
        method,
        form,
      );
      if (status < 200 || status > 299 || !data.revision || !data.works) {
        setMessage(failure(data.error));
        return false;
      }
      acceptWorks(data.works, changedId);
      onChange(data.revision);
      setSavedCount((count) => count + 1);
      return true;
    } catch {
      setMessage(t.unavailable);
      return false;
    } finally {
      busyRef.current = false;
      setPending(false);
      onBusy(false);
    }
  }
  function overLimit(files: { video: boolean }[]) {
    return (
      items.length + files.length > MAX_WORKS ||
      items.filter((item) => item.kind === "video").length +
        files.filter((file) => file.video).length >
        MAX_VIDEOS
    );
  }
  function choose(files: File[]) {
    if (!files.length) return;
    const added = files.map((file) => ({
      id: crypto.randomUUID(),
      original: file,
      file,
      preview: URL.createObjectURL(file),
      video: workFileType(file).startsWith("video/"),
      caption: "",
    }));
    const next = [...queue, ...added];
    if (overLimit(next)) {
      for (const entry of added) URL.revokeObjectURL(entry.preview);
      setMessage(t.limit);
      return;
    }
    setMessage(null);
    setQueue(next);
  }
  function dropQueued(id: string) {
    setQueue((current) =>
      current.filter((entry) => {
        if (entry.id === id) URL.revokeObjectURL(entry.preview);
        return entry.id !== id;
      }),
    );
  }
  function clearQueue() {
    for (const entry of queue) URL.revokeObjectURL(entry.preview);
    setQueue([]);
  }
  async function uploadBatch(entries: QueuedFile[]) {
    const files = entries.map((entry) => entry.file);
    if (!files.length || busyRef.current || disabled || dirty || revision < 1)
      return;
    if (overLimit(entries)) {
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
        setProgress({ current: index + 1, total: files.length, share: 0 });
        const { video } = entries[index];
        const ready = video
          ? { file }
          : await preparePhoto(file, { raw: true });
        if (!ready.file) {
          failures.push(`${file.name}: ${failure(ready.error)}`);
          continue;
        }
        if (
          ready.file.size > (video ? MAX_VIDEO_BYTES : MAX_WORK_PHOTO_BYTES)
        ) {
          failures.push(`${file.name}: ${t.tooLarge}`);
          continue;
        }
        const form = new FormData();
        form.set("revision", String(nextRevision));
        form.set("caption", entries[index].caption);
        form.set("file", ready.file);
        const { status, data } = await sendWorkForm(
          editorApi("/api/works", editOwner),
          "POST",
          form,
          (share) =>
            setProgress({ current: index + 1, total: files.length, share }),
        );
        if (status < 200 || status > 299 || !data.revision || !data.works) {
          failures.push(`${file.name}: ${failure(data.error)}`);
          if ([401, 403, 409, 429, 503].includes(status)) break;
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
      for (const entry of entries) URL.revokeObjectURL(entry.preview);
      setQueue([]);
      busyRef.current = false;
      setProgress(null);
      setPending(false);
      onBusy(false);
    }
  }
  async function saveOrder(next: string[]) {
    const before = items;
    if (next.join() === before.map((item) => item.assetId).join()) return;
    const byId = new Map(before.map((item) => [item.assetId, item]));
    setItems(next.map((id) => byId.get(id)!).filter(Boolean));
    const form = new FormData();
    form.set("intent", "reorder");
    form.set("order", next.join(","));
    if (!(await mutate(form, "PATCH"))) setItems(before);
  }
  function move(id: string, step: 1 | -1) {
    const ids = items.map((item) => item.assetId);
    const from = ids.indexOf(id);
    const to = from + step;
    if (from < 0 || to < 0 || to >= ids.length) return;
    ids.splice(to, 0, ...ids.splice(from, 1));
    void saveOrder(ids).then(() =>
      document
        .querySelector<HTMLElement>(`[data-work-handle="${id}"]`)
        ?.focus(),
    );
  }
  const blocked =
    disabled || dirty || pending || revision < 1 || recovery.conflict;
  const byId = new Map(items.map((item) => [item.assetId, item]));
  const shown = dragOrder
    ? dragOrder.map((id) => byId.get(id)!).filter(Boolean)
    : items;
  const percent = progress
    ? Math.round(
        ((progress.current - 1 + progress.share) / progress.total) * 100,
      )
    : 0;
  const editingEntry = queue.find((entry) => entry.id === editing);
  const rtl = locale === "he";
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
          accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,.heic,.heif,video/mp4,video/quicktime,video/webm"
          disabled={blocked || items.length + queue.length >= MAX_WORKS}
          className="mt-3 block max-w-full text-sm file:me-3 file:rounded-lg file:border file:border-border file:bg-background file:px-4 file:py-3 disabled:opacity-50"
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            choose(files);
          }}
        />
      </label>
      {queue.length > 0 && !pending && (
        <div
          role="group"
          aria-label={`${t.chosen}: ${queue.length}`}
          className="works-queue space-y-4 rounded-2xl border border-border bg-background p-4"
        >
          <p className="text-sm font-medium">
            {t.chosen}: {queue.length}
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {queue.map((entry) => (
              <li key={entry.id} className="works-queue-item">
                <div className="works-queue-thumb">
                  {entry.video ? (
                    <span className="works-queue-file">
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        className="size-6"
                      >
                        <path d="M8 5.5v13l11-6.5z" />
                      </svg>
                      {t.video}
                    </span>
                  ) : entry.broken ? (
                    <span className="works-queue-file">{entry.file.name}</span>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={entry.preview}
                      alt={entry.file.name}
                      onError={() =>
                        setQueue((current) =>
                          current.map((item) =>
                            item.id === entry.id
                              ? { ...item, broken: true }
                              : item,
                          ),
                        )
                      }
                    />
                  )}
                  {entry.edit && isEdited(entry.edit) && (
                    <span className="works-queue-badge">{t.edited}</span>
                  )}
                  <button
                    type="button"
                    className="works-queue-drop"
                    aria-label={`${t.dropFile}: ${entry.original.name}`}
                    onClick={() => dropQueued(entry.id)}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      className="size-4"
                    >
                      <path d="m6 6 12 12M18 6 6 18" />
                    </svg>
                  </button>
                </div>
                {!entry.video && !entry.broken && (
                  <button
                    type="button"
                    className="works-queue-edit"
                    aria-label={`${t.editPhoto}: ${entry.original.name}`}
                    onClick={() => setEditing(entry.id)}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="size-4"
                    >
                      <path d="M6 2v14a2 2 0 0 0 2 2h14" />
                      <path d="M18 22V8a2 2 0 0 0-2-2H2" />
                    </svg>
                    {t.editPhoto}
                  </button>
                )}
                <textarea
                  rows={2}
                  dir="auto"
                  maxLength={200}
                  placeholder={t.caption}
                  aria-label={`${t.caption}: ${entry.original.name}`}
                  value={entry.caption}
                  onChange={(event) => {
                    const caption = event.target.value;
                    setQueue((current) =>
                      current.map((row) =>
                        row.id === entry.id ? { ...row, caption } : row,
                      ),
                    );
                  }}
                  className="w-full rounded-lg border border-border bg-surface p-2 text-base"
                />
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={blocked}
              onClick={() => void uploadBatch(queue)}
            >
              {t.upload} ({queue.length})
            </Button>
            <Button type="button" variant="outline" onClick={clearQueue}>
              {t.cancelUpload}
            </Button>
          </div>
        </div>
      )}
      {editingEntry && (
        <WorkPhotoDialog
          file={editingEntry.original}
          edit={editingEntry.edit}
          locale={locale}
          onClose={() => setEditing(null)}
          onApply={({ file, edit, preview }) => {
            setQueue((current) =>
              current.map((entry) => {
                if (entry.id !== editingEntry.id) return entry;
                URL.revokeObjectURL(entry.preview);
                return isEdited(edit)
                  ? { ...entry, file, edit, preview }
                  : {
                      ...entry,
                      file: entry.original,
                      edit: undefined,
                      preview:
                        (URL.revokeObjectURL(preview),
                        URL.createObjectURL(entry.original)),
                    };
              }),
            );
            setEditing(null);
          }}
        />
      )}
      <div
        role="status"
        aria-live="polite"
        className="break-words text-sm text-primary"
      >
        {pending
          ? progress
            ? `${t.uploading} ${progress.current}/${progress.total}. ${
                progress.share >= 1 ? t.processing : `${percent}%`
              }`
            : t.pending
          : message}
      </div>
      {pending && progress && (
        <div
          className="works-progress"
          role="progressbar"
          aria-label={t.uploading}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <span
            style={{ width: `${percent}%` }}
            data-processing={progress.share >= 1 || undefined}
          />
        </div>
      )}
      <SaveToast message={savedCount ? t.saved : null} trigger={savedCount} />
      {!items.length && (
        <p className="rounded-xl border border-dashed border-border p-7 text-center text-sm text-foreground/70">
          {t.empty}
        </p>
      )}
      {items.length > 1 && (
        <p id="works-order-hint" className="text-sm text-foreground/70">
          {t.order}
        </p>
      )}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((item, index) => (
          <div
            key={item.assetId}
            data-work-id={item.assetId}
            data-dragging={dragging === item.assetId || undefined}
            className="works-card min-w-0 space-y-3 rounded-xl border border-border p-3"
          >
            {items.length > 1 && (
              <div className="flex items-center gap-1">
                <span className="me-auto text-sm font-medium text-foreground/70">
                  {index + 1}
                </span>
                <button
                  type="button"
                  className="works-order-button"
                  aria-label={`${t.earlier} ${index + 1}`}
                  disabled={blocked || index === 0}
                  onClick={() => move(item.assetId, -1)}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-4 rtl:-scale-x-100"
                  >
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="works-order-button"
                  aria-label={`${t.later} ${index + 1}`}
                  disabled={blocked || index === shown.length - 1}
                  onClick={() => move(item.assetId, 1)}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-4 rtl:-scale-x-100"
                  >
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </button>
                <button
                  type="button"
                  data-work-handle={item.assetId}
                  className="works-order-button works-drag-handle"
                  aria-label={`${t.drag} ${index + 1}`}
                  aria-describedby="works-order-hint"
                  disabled={blocked}
                  onKeyDown={(event) => {
                    const back = rtl ? "ArrowRight" : "ArrowLeft";
                    const forward = rtl ? "ArrowLeft" : "ArrowRight";
                    if (event.key === back || event.key === "ArrowUp") {
                      event.preventDefault();
                      move(item.assetId, -1);
                    } else if (
                      event.key === forward ||
                      event.key === "ArrowDown"
                    ) {
                      event.preventDefault();
                      move(item.assetId, 1);
                    }
                  }}
                  onPointerDown={(event) => {
                    if (
                      blocked ||
                      (event.pointerType === "mouse" && event.button !== 0)
                    )
                      return;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setDragging(item.assetId);
                    setDragOrder(items.map((work) => work.assetId));
                  }}
                  onPointerMove={(event) => {
                    if (dragging !== item.assetId || !dragOrder) return;
                    // Scroll while the finger is near the screen edge, so a
                    // card can travel past the visible ones on a phone.
                    const edge = 72;
                    if (event.clientY < edge) window.scrollBy(0, -16);
                    else if (event.clientY > window.innerHeight - edge)
                      window.scrollBy(0, 16);
                    const target = document
                      .elementFromPoint(event.clientX, event.clientY)
                      ?.closest<HTMLElement>("[data-work-id]")?.dataset.workId;
                    if (!target || target === item.assetId) return;
                    const next = [...dragOrder];
                    const from = next.indexOf(item.assetId);
                    const to = next.indexOf(target);
                    if (from < 0 || to < 0) return;
                    next.splice(to, 0, ...next.splice(from, 1));
                    setDragOrder(next);
                  }}
                  onPointerUp={() => {
                    const next = dragOrder;
                    setDragging(null);
                    setDragOrder(null);
                    if (next) void saveOrder(next);
                  }}
                  onPointerCancel={() => {
                    setDragging(null);
                    setDragOrder(null);
                  }}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="size-4"
                  >
                    <circle cx="9" cy="6" r="1.6" />
                    <circle cx="15" cy="6" r="1.6" />
                    <circle cx="9" cy="12" r="1.6" />
                    <circle cx="15" cy="12" r="1.6" />
                    <circle cx="9" cy="18" r="1.6" />
                    <circle cx="15" cy="18" r="1.6" />
                  </svg>
                </button>
              </div>
            )}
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
