"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import {
  transformAvatar,
  type AvatarPoint,
  type AvatarView,
} from "@/features/profiles/avatar-crop";
import {
  drawPhoto,
  initialPhotoEdit,
  outputSize,
  photoCrop,
  rotate,
  type FrameShape,
  type PhotoEdit,
} from "./photo-edit";

const messages = {
  ru: {
    title: "Изменить фото",
    hint: "Поверните фото и выберите кадр. Двигайте снимок пальцем или мышью, приближайте ползунком, двумя пальцами или колёсиком.",
    rotateLeft: "Повернуть влево",
    rotateRight: "Повернуть вправо",
    shape: "Кадр",
    original: "Как есть",
    zoom: "Масштаб",
    reset: "Сбросить",
    cancel: "Отмена",
    apply: "Готово",
    preview: "Кадр фото",
    loading: "Открываем фото…",
    failed: "Это фото не открывается в браузере. Оно загрузится без изменений.",
  },
  he: {
    title: "עריכת התמונה",
    hint: "סובבו את התמונה ובחרו מסגרת. הזיזו את התמונה באצבע או בעכבר, והגדילו עם המחוון, בשתי אצבעות או בגלגלת.",
    rotateLeft: "סיבוב שמאלה",
    rotateRight: "סיבוב ימינה",
    shape: "מסגרת",
    original: "כמו שהיא",
    zoom: "הגדלה",
    reset: "איפוס",
    cancel: "ביטול",
    apply: "סיום",
    preview: "מסגרת התמונה",
    loading: "פותחים את התמונה…",
    failed: "לא ניתן לפתוח את התמונה בדפדפן. היא תועלה ללא שינויים.",
  },
} as const;
const shapes: { label: string; value: FrameShape }[] = [
  { label: "original", value: null },
  { label: "1:1", value: 1 },
  { label: "4:3", value: 4 / 3 },
  { label: "3:4", value: 3 / 4 },
  { label: "16:9", value: 16 / 9 },
];

export function WorkPhotoDialog({
  file,
  locale,
  edit: startEdit,
  onApply,
  onClose,
}: {
  file: File;
  locale: Locale;
  edit?: PhotoEdit;
  onApply: (result: { file: File; edit: PhotoEdit; preview: string }) => void;
  onClose: () => void;
}) {
  const t = messages[locale];
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<PhotoEdit>(startEdit ?? initialPhotoEdit);
  const editRef = useRef(edit);
  const pointers = useRef(new Map<number, AvatarPoint>());
  const gesture = useRef<{
    view: AvatarView;
    center: AvatarPoint;
    distance: number;
  } | null>(null);

  function update(next: PhotoEdit) {
    editRef.current = next;
    setEdit(next);
  }

  useEffect(() => {
    const element = dialog.current;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    element?.showModal();
    return () => {
      element?.close();
      root.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    let bitmap: ImageBitmap | null = null;
    createImageBitmap(file, { imageOrientation: "from-image" })
      .then((result) => {
        bitmap = result;
        if (alive) setImage(result);
        else result.close();
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
      bitmap?.close();
    };
  }, [file]);

  const crop = image ? photoCrop(image.width, image.height, edit) : null;

  // Repaint the preview whenever the frame changes.
  useEffect(() => {
    const element = canvas.current;
    const box = frame.current;
    if (!element || !box || !image) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const rect = box.getBoundingClientRect();
    element.width = Math.max(1, Math.round(rect.width * ratio));
    element.height = Math.max(1, Math.round(rect.height * ratio));
    const context = element.getContext("2d");
    if (context) drawPhoto(context, image, image.width, image.height, edit);
  }, [image, edit, crop?.aspect]);

  useEffect(() => {
    const element = frame.current;
    if (!element || !image) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const point = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
      const current = editRef.current;
      const size = photoCrop(image.width, image.height, current);
      update({
        ...current,
        view: transformAvatar(
          size.width,
          size.height,
          rect.width,
          current.view,
          point,
          point,
          current.view.zoom * Math.exp(-event.deltaY * 0.002),
          size.aspect,
        ),
      });
    };
    const block = (event: Event) => {
      if (event.cancelable) event.preventDefault();
    };
    element.addEventListener("wheel", wheel, { passive: false });
    element.addEventListener("touchmove", block, { passive: false });
    return () => {
      element.removeEventListener("wheel", wheel);
      element.removeEventListener("touchmove", block);
    };
  }, [image]);

  function points() {
    const [a, b] = [...pointers.current.values()];
    return a
      ? {
          center: b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a,
          distance: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0,
        }
      : null;
  }
  function rebase() {
    const current = points();
    gesture.current = current
      ? { ...current, view: editRef.current.view }
      : null;
  }
  function release(id: number) {
    pointers.current.delete(id);
    rebase();
  }
  function zoomTo(zoom: number) {
    const box = frame.current;
    if (!image || !box) return;
    const current = editRef.current;
    const size = photoCrop(image.width, image.height, current);
    const rect = box.getBoundingClientRect();
    const center = { x: rect.width / 2, y: rect.height / 2 };
    update({
      ...current,
      view: transformAvatar(
        size.width,
        size.height,
        rect.width,
        current.view,
        center,
        center,
        zoom,
        size.aspect,
      ),
    });
  }

  async function apply() {
    if (!image || !crop) return;
    setBusy(true);
    try {
      const size = outputSize(crop.cropWidth, crop.cropHeight);
      const output = document.createElement("canvas");
      output.width = size.width;
      output.height = size.height;
      const context = output.getContext("2d");
      if (!context) throw new Error("No canvas");
      drawPhoto(context, image, image.width, image.height, edit);
      const blob = await new Promise<Blob | null>((resolve) =>
        output.toBlob(resolve, "image/jpeg", 0.92),
      );
      if (!blob) throw new Error("No image");
      const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
      const edited = new File([blob], name, {
        type: "image/jpeg",
        lastModified: Date.now(),
      });
      onApply({ file: edited, edit, preview: URL.createObjectURL(blob) });
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  const tool =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50";
  return (
    <dialog
      ref={dialog}
      aria-labelledby="work-photo-title"
      aria-describedby="work-photo-hint"
      dir={locale === "he" ? "rtl" : "ltr"}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto overscroll-contain rounded-3xl border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60 sm:p-7"
    >
      <div className="flex flex-col gap-4">
        <h2 id="work-photo-title" className="text-2xl font-semibold">
          {t.title}
        </h2>
        <p
          id="work-photo-hint"
          className="text-sm leading-relaxed text-foreground/70"
        >
          {t.hint}
        </p>
        <div className="flex min-h-48 items-center justify-center rounded-2xl bg-foreground/[0.04] p-3">
          <div
            ref={frame}
            role="group"
            aria-label={t.preview}
            dir="ltr"
            className="relative w-full touch-none select-none overflow-hidden rounded-xl bg-background"
            style={{
              aspectRatio: crop?.aspect ?? 4 / 3,
              maxWidth: crop
                ? `min(100%, calc(52dvh * ${crop.aspect}))`
                : "100%",
              cursor: image ? "grab" : "default",
            }}
            onPointerDown={(event) => {
              if (
                !image ||
                (event.pointerType === "mouse" && event.button !== 0)
              )
                return;
              const rect = event.currentTarget.getBoundingClientRect();
              event.currentTarget.setPointerCapture(event.pointerId);
              pointers.current.set(event.pointerId, {
                x: event.clientX - rect.left,
                y: event.clientY - rect.top,
              });
              rebase();
            }}
            onPointerMove={(event) => {
              if (!pointers.current.has(event.pointerId) || !image) return;
              const rect = event.currentTarget.getBoundingClientRect();
              pointers.current.set(event.pointerId, {
                x: event.clientX - rect.left,
                y: event.clientY - rect.top,
              });
              const base = gesture.current;
              const current = points();
              if (!base || !current) return;
              const now = editRef.current;
              const size = photoCrop(image.width, image.height, now);
              update({
                ...now,
                view: transformAvatar(
                  size.width,
                  size.height,
                  rect.width,
                  base.view,
                  base.center,
                  current.center,
                  base.distance > 0 && current.distance > 0
                    ? (base.view.zoom * current.distance) / base.distance
                    : base.view.zoom,
                  size.aspect,
                ),
              });
            }}
            onPointerUp={(event) => release(event.pointerId)}
            onPointerCancel={(event) => release(event.pointerId)}
            onLostPointerCapture={(event) => release(event.pointerId)}
          >
            <canvas
              ref={canvas}
              aria-hidden="true"
              className="absolute inset-0 size-full"
            />
            {image && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
              >
                {[1, 2].map((index) => (
                  <span
                    key={`v${index}`}
                    className="absolute inset-y-0 w-px bg-white/60 shadow-[0_0_1px_#000]"
                    style={{ left: `${(index * 100) / 3}%` }}
                  />
                ))}
                {[1, 2].map((index) => (
                  <span
                    key={`h${index}`}
                    className="absolute inset-x-0 h-px bg-white/60 shadow-[0_0_1px_#000]"
                    style={{ top: `${(index * 100) / 3}%` }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
        {!image && !failed && (
          <p role="status" className="text-center text-sm">
            {t.loading}
          </p>
        )}
        {failed && (
          <p role="alert" className="text-sm text-danger">
            {t.failed}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={tool}
            disabled={!image}
            onClick={() =>
              update({
                ...edit,
                rotation: rotate(edit.rotation, -1),
                view: initialPhotoEdit.view,
              })
            }
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-5"
            >
              <path d="M3 4v6h6" />
              <path d="M3.5 13.5A8.5 8.5 0 1 0 6 6.3L3 10" />
            </svg>
            {t.rotateLeft}
          </button>
          <button
            type="button"
            className={tool}
            disabled={!image}
            onClick={() =>
              update({
                ...edit,
                rotation: rotate(edit.rotation, 1),
                view: initialPhotoEdit.view,
              })
            }
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-5"
            >
              <path d="M21 4v6h-6" />
              <path d="M20.5 13.5A8.5 8.5 0 1 1 18 6.3L21 10" />
            </svg>
            {t.rotateRight}
          </button>
        </div>
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="mb-2 text-sm font-medium">{t.shape}</legend>
          {shapes.map((shape) => {
            const active = edit.shape === shape.value;
            return (
              <button
                key={shape.label}
                type="button"
                aria-pressed={active}
                disabled={!image}
                className={`${tool} ${active ? "border-primary bg-primary/10 text-primary" : ""}`}
                onClick={() =>
                  update({
                    ...edit,
                    shape: shape.value,
                    view: initialPhotoEdit.view,
                  })
                }
              >
                <span dir="ltr">
                  {shape.value === null ? t.original : shape.label}
                </span>
              </button>
            );
          })}
        </fieldset>
        <label className="flex items-center gap-3 text-sm font-medium">
          {t.zoom}
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={edit.view.zoom}
            disabled={!image}
            onChange={(event) => zoomTo(Number(event.target.value))}
            className="w-full accent-[var(--primary)]"
          />
        </label>
        <div className="flex flex-wrap justify-between gap-3 border-t border-border pt-4">
          <Button
            type="button"
            variant="ghost"
            disabled={!image || busy}
            onClick={() => update(initialPhotoEdit)}
            className="min-h-11"
          >
            {t.reset}
          </Button>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={onClose}
              className="min-h-11"
            >
              {t.cancel}
            </Button>
            <Button
              type="button"
              disabled={!image || busy}
              onClick={() => void apply()}
              className="min-h-11"
            >
              {t.apply}
            </Button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
