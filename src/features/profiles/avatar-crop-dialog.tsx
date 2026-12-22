"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { profileMessages } from "./messages";
import {
  avatarCrop,
  transformAvatar,
  type AvatarCrop,
  type AvatarPoint,
  type AvatarView,
} from "./avatar-crop";

const messages = {
  ru: {
    title: "Настроить аватар",
    coverTitle: "Настроить обложку",
    hint: "Двигайте фото одним пальцем, приближайте двумя. На компьютере — перетаскивайте и используйте колёсико. Сетка поможет выровнять кадр.",
    remove: "Убрать выбранное фото",
    apply: "Готово",
    save: "Сохранить аватар",
    saveCover: "Сохранить обложку",
    cancel: "Отмена",
    preview: "Кадр аватара",
    coverPreview: "Кадр обложки",
    keyboard: "Стрелки — смещение, плюс и минус — масштаб, Home — по центру.",
    loading: "Открываем фото…",
  },
  he: {
    title: "התאמת תמונת הפרופיל",
    coverTitle: "התאמת תמונת הנושא",
    hint: "הזיזו את התמונה באצבע אחת והגדילו בשתי אצבעות. במחשב — גררו והשתמשו בגלגלת. הרשת עוזרת ליישר את התמונה.",
    remove: "הסרת התמונה שנבחרה",
    apply: "סיום",
    save: "שמירת תמונת הפרופיל",
    saveCover: "שמירת תמונת הנושא",
    cancel: "ביטול",
    preview: "מסגרת תמונת הפרופיל",
    coverPreview: "מסגרת תמונת הנושא",
    keyboard: "חצים להזזה, פלוס ומינוס להגדלה, Home למרכוז.",
    loading: "פותחים את התמונה…",
  },
} as const;
const initialView: AvatarView = { zoom: 1, panX: 0, panY: 0 };

export function AvatarCropDialog({
  kind = "avatar",
  locale,
  url,
  busy,
  error,
  onClose,
  onSave,
  staged = false,
}: {
  kind?: "avatar" | "cover";
  locale: Locale;
  url: string;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (crop: AvatarCrop) => Promise<void>;
  /** The photo is only chosen here; the form around it saves later. */
  staged?: boolean;
}) {
  const t = messages[locale];
  const p = profileMessages[locale];
  const aspect = kind === "cover" ? 16 / 9 : 1;
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, AvatarPoint>());
  const gesture = useRef<{
    view: AvatarView;
    center: AvatarPoint;
    distance: number;
  } | null>(null);
  const viewRef = useRef(initialView);
  const [view, setView] = useState(initialView);
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null,
  );
  const [imageError, setImageError] = useState<string | null>(null);
  function update(next: AvatarView) {
    viewRef.current = next;
    setView(next);
  }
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
    gesture.current = current ? { ...current, view: viewRef.current } : null;
  }
  function release(id: number) {
    pointers.current.delete(id);
    rebase();
  }
  useEffect(() => {
    const element = dialog.current;
    const body = document.body;
    const root = document.documentElement;
    const x = window.scrollX;
    const y = window.scrollY;
    const bodyStyles = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      width: body.style.width,
    };
    const rootStyles = {
      overflow: root.style.overflow,
      overscrollBehavior: root.style.overscrollBehavior,
      scrollBehavior: root.style.scrollBehavior,
    };
    // iOS can rubber-band the visual viewport even with body overflow hidden.
    // Fix the background in place and restore the exact scroll after closing.
    Object.assign(body.style, {
      overflow: "hidden",
      position: "fixed",
      top: `${-y}px`,
      left: `${-x}px`,
      width: "100%",
    });
    Object.assign(root.style, {
      overflow: "hidden",
      overscrollBehavior: "none",
    });
    element?.showModal();
    return () => {
      element?.close();
      Object.assign(body.style, bodyStyles);
      Object.assign(root.style, rootStyles, { scrollBehavior: "auto" });
      window.scrollTo(x, y);
      root.style.scrollBehavior = rootStyles.scrollBehavior;
    };
  }, []);
  useEffect(() => {
    const cropFrame = frame.current;
    const modal = dialog.current;
    if (!cropFrame || !modal) return;
    const preventNativeGesture = (event: Event) => {
      if (event.cancelable) event.preventDefault();
    };
    // touch-action alone is insufficient for native iPhone gesture/overscroll
    // handling. These listeners must explicitly be non-passive.
    cropFrame.addEventListener("touchmove", preventNativeGesture, {
      passive: false,
    });
    modal.addEventListener("gesturestart", preventNativeGesture, {
      passive: false,
    });
    modal.addEventListener("gesturechange", preventNativeGesture, {
      passive: false,
    });
    modal.addEventListener("gestureend", preventNativeGesture, {
      passive: false,
    });
    return () => {
      cropFrame.removeEventListener("touchmove", preventNativeGesture);
      modal.removeEventListener("gesturestart", preventNativeGesture);
      modal.removeEventListener("gesturechange", preventNativeGesture);
      modal.removeEventListener("gestureend", preventNativeGesture);
    };
  }, []);
  useEffect(() => {
    const element = frame.current;
    if (!element || !size || busy || imageError) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const point = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
      const next = transformAvatar(
        size.width,
        size.height,
        rect.width,
        viewRef.current,
        point,
        point,
        viewRef.current.zoom * Math.exp(-event.deltaY * 0.002),
        aspect,
      );
      viewRef.current = next;
      setView(next);
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [size, busy, imageError, aspect]);
  const crop = size
    ? avatarCrop(
        size.width,
        size.height,
        view.zoom,
        view.panX,
        view.panY,
        aspect,
      )
    : null;
  const side = size
    ? Math.min(size.width, size.height * aspect) / view.zoom
    : 1;
  const cropHeight = side / aspect;
  const clamp = (value: number) => Math.max(-1, Math.min(1, value));
  return (
    <dialog
      ref={dialog}
      aria-labelledby="avatar-crop-title"
      aria-describedby="avatar-crop-hint"
      dir={locale === "he" ? "rtl" : "ltr"}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-3xl border border-border bg-surface p-5 text-foreground shadow-xl backdrop:overflow-hidden backdrop:overscroll-contain backdrop:touch-none backdrop:bg-black/50 sm:p-7"
    >
      <div className="flex flex-col gap-5">
        <h2 id="avatar-crop-title" className="text-2xl font-semibold">
          {kind === "cover" ? t.coverTitle : t.title}
        </h2>
        <p
          id="avatar-crop-hint"
          className="text-sm leading-relaxed text-foreground/70"
        >
          {t.hint}
        </p>
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            aria-label={t.remove}
            title={t.remove}
            disabled={busy}
            onClick={onClose}
            className="size-11 shrink-0 rounded-full p-0"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="size-5 shrink-0"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </Button>
        </div>
        <div
          ref={frame}
          tabIndex={0}
          role="group"
          aria-label={kind === "cover" ? t.coverPreview : t.preview}
          aria-describedby="avatar-crop-keyboard"
          dir="ltr"
          className={`relative mx-auto w-full touch-none select-none overflow-hidden overscroll-none border-2 border-primary bg-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary ${kind === "cover" ? "max-w-full rounded-2xl" : "max-w-72 rounded-full"}`}
          style={{ cursor: busy ? "wait" : "grab", aspectRatio: aspect }}
          onKeyDown={(event) => {
            if (busy || !size || imageError) return;
            const current = viewRef.current;
            if (["+", "=", "-", "_"].includes(event.key)) {
              event.preventDefault();
              const width = event.currentTarget.getBoundingClientRect().width;
              const center = { x: width / 2, y: width / aspect / 2 };
              update(
                transformAvatar(
                  size.width,
                  size.height,
                  width,
                  current,
                  center,
                  center,
                  current.zoom + (["+", "="].includes(event.key) ? 0.1 : -0.1),
                  aspect,
                ),
              );
            } else if (event.key === "Home") {
              event.preventDefault();
              update(initialView);
            } else if (
              ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                event.key,
              )
            ) {
              event.preventDefault();
              update({
                ...current,
                panX: clamp(
                  current.panX +
                    (event.key === "ArrowRight"
                      ? 0.05
                      : event.key === "ArrowLeft"
                        ? -0.05
                        : 0),
                ),
                panY: clamp(
                  current.panY +
                    (event.key === "ArrowDown"
                      ? 0.05
                      : event.key === "ArrowUp"
                        ? -0.05
                        : 0),
                ),
              });
            }
          }}
          onPointerDown={(event) => {
            if (
              busy ||
              !size ||
              imageError ||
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
            if (!pointers.current.has(event.pointerId) || !size || busy) return;
            const rect = event.currentTarget.getBoundingClientRect();
            pointers.current.set(event.pointerId, {
              x: event.clientX - rect.left,
              y: event.clientY - rect.top,
            });
            const base = gesture.current;
            const current = points();
            if (base && current)
              update(
                transformAvatar(
                  size.width,
                  size.height,
                  rect.width,
                  base.view,
                  base.center,
                  current.center,
                  base.distance > 0 && current.distance > 0
                    ? (base.view.zoom * current.distance) / base.distance
                    : base.view.zoom,
                  aspect,
                ),
              );
          }}
          onPointerUp={(event) => release(event.pointerId)}
          onPointerCancel={(event) => release(event.pointerId)}
          onLostPointerCapture={(event) => release(event.pointerId)}
        >
          <Image
            src={url}
            alt={p[kind]}
            width={size?.width ?? 1}
            height={size?.height ?? 1}
            unoptimized
            draggable={false}
            className="pointer-events-none absolute max-w-none"
            style={
              size && crop
                ? {
                    width: `${(size.width / side) * 100}%`,
                    height: `${(size.height / cropHeight) * 100}%`,
                    left: `${((-crop.x * size.width) / side) * 100}%`,
                    top: `${((-crop.y * size.height) / cropHeight) * 100}%`,
                  }
                : { width: "100%", height: "100%", objectFit: "contain" }
            }
            onLoad={(event) => {
              const { naturalWidth: width, naturalHeight: height } =
                event.currentTarget;
              if (!width || !height) setImageError(p.invalidFile);
              else if (
                width > 8000 ||
                height > 8000 ||
                width * height > 20_000_000
              )
                setImageError(p.tooLarge);
              else setSize({ width, height });
            }}
            onError={() => setImageError(p.invalidFile)}
          />
          <div
            aria-hidden="true"
            data-avatar-grid
            className="pointer-events-none absolute inset-0"
          >
            {[1, 2].map((index) => (
              <span
                key={`v${index}`}
                className="absolute inset-y-0 w-px bg-white/70 shadow-[0_0_1px_#000]"
                style={{ left: `${(index * 100) / 3}%` }}
              />
            ))}
            {[1, 2].map((index) => (
              <span
                key={`h${index}`}
                className="absolute inset-x-0 h-px bg-white/70 shadow-[0_0_1px_#000]"
                style={{ top: `${(index * 100) / 3}%` }}
              />
            ))}
          </div>
        </div>
        <p id="avatar-crop-keyboard" className="sr-only">
          {t.keyboard}
        </p>
        {!size && !imageError && (
          <p role="status" className="text-center text-sm">
            {t.loading}
          </p>
        )}
        {(imageError || error) && (
          <p role="alert" className="text-sm text-danger">
            {imageError ?? error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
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
            disabled={!crop || Boolean(imageError) || busy}
            onClick={() => {
              if (crop) void onSave(crop);
            }}
            className="min-h-11"
          >
            {busy
              ? p.uploading
              : staged
                ? t.apply
                : kind === "cover"
                  ? t.saveCover
                  : t.save}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
