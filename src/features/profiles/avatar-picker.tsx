"use client";
import { imageAccept, shrinkImage } from "@/features/uploads/shrink-image";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { profileMessages } from "./messages";
import type { AvatarCrop } from "./avatar-crop";
import { AvatarCropDialog } from "./avatar-crop-dialog";

type Props = {
  kind?: "avatar" | "cover";
  currentUrl?: string | null;
  locale: Locale;
  disabled: boolean;
  busy: boolean;
  error: string | null;
  describedBy?: string;
  onSave: (file: File, crop: AvatarCrop) => Promise<boolean>;
  onSelect: () => void;
  /** The photo is kept by the form and saved later with its own button. */
  staged?: boolean;
  /** Part of currentUrl to show, while the chosen photo is not saved yet. */
  currentCrop?: AvatarCrop | null;
};

export function AvatarPicker({
  kind = "avatar",
  currentUrl,
  locale,
  disabled,
  busy,
  error,
  describedBy,
  onSave,
  onSelect,
  staged = false,
  currentCrop = null,
}: Props) {
  const [selected, setSelected] = useState<{
    file: File;
    key: number;
    url: string;
  } | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const sequence = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const p = profileMessages[locale];
  useEffect(() => {
    if (!selected && sequence.current > 0)
      trigger.current?.focus({ preventScroll: true });
    return () => {
      if (selected) URL.revokeObjectURL(selected.url);
    };
  }, [selected]);
  async function select(original?: File) {
    if (!original) return;
    const file = await shrinkImage(original);
    if (!file) {
      setLocalError(
        original.size > 5 * 1024 * 1024 ? p.tooLarge : p.invalidFile,
      );
      return;
    }
    setLocalError(null);
    onSelect();
    setSelected({
      file,
      key: ++sequence.current,
      url: URL.createObjectURL(file),
    });
  }
  const close = () => {
    setSelected(null);
    setLocalError(null);
  };
  return (
    <div
      data-profile-image-picker={kind}
      className="mt-3 flex min-w-0 flex-col gap-3"
    >
      {currentUrl && (
        <div
          className={
            kind === "avatar"
              ? "relative size-24 overflow-hidden rounded-full border border-border bg-background"
              : "relative aspect-video w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-background"
          }
        >
          <Image
            src={currentUrl}
            alt={p[kind]}
            fill
            unoptimized
            className={currentCrop ? "max-w-none" : "object-cover"}
            style={
              currentCrop
                ? {
                    right: "auto",
                    bottom: "auto",
                    width: `${100 / currentCrop.width}%`,
                    height: `${100 / currentCrop.height}%`,
                    left: `${(-100 * currentCrop.x) / currentCrop.width}%`,
                    top: `${(-100 * currentCrop.y) / currentCrop.height}%`,
                  }
                : undefined
            }
            sizes={
              kind === "avatar" ? "96px" : "(max-width: 640px) 100vw, 512px"
            }
          />
        </div>
      )}
      <Button
        ref={trigger}
        type="button"
        variant="outline"
        disabled={disabled}
        onClick={() => input.current?.click()}
        className="min-h-11 self-start"
      >
        {locale === "ru"
          ? kind === "cover"
            ? currentUrl
              ? "Заменить обложку"
              : "Выбрать обложку"
            : currentUrl
              ? "Заменить фото"
              : "Выбрать фото"
          : kind === "cover"
            ? currentUrl
              ? "החלפת תמונת הנושא"
              : "בחירת תמונת נושא"
            : currentUrl
              ? "החלפת תמונה"
              : "בחירת תמונה"}
      </Button>
      <input
        ref={input}
        id={`${kind}-file`}
        type="file"
        accept={imageAccept}
        disabled={disabled}
        tabIndex={-1}
        aria-describedby={describedBy}
        onChange={(event) => {
          void select(event.target.files?.[0]);
          event.target.value = "";
        }}
        className="sr-only"
      />
      {localError && !selected && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {localError}
        </p>
      )}
      {selected &&
        createPortal(
          <AvatarCropDialog
            kind={kind}
            key={selected.key}
            locale={locale}
            url={selected.url}
            busy={busy}
            error={localError ?? error}
            staged={staged}
            onClose={close}
            onSave={async (crop) => {
              if (await onSave(selected.file, crop)) close();
            }}
          />,
          document.body,
        )}
    </div>
  );
}
