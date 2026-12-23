"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { imageAccept, preparePhoto } from "@/features/uploads/shrink-image";
import { bannerMessages } from "./messages";
import { BannerPicture } from "./picture";
import { bannerImage } from "./presentation";

const GIF_LIMIT = 10 * 1024 * 1024;

/** Uploads a picture at once; the form stores only its name. */
export function BannerImageField({
  locale,
  name,
  value,
  onChange,
  onBusy,
}: {
  /** Language of the admin panel. */
  locale: Locale;
  name: string;
  value: string;
  onChange: (value: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const t = bannerMessages[locale];
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<keyof typeof t.imageErrors | null>(null);

  async function upload(file: File) {
    setError(null);
    setBusy(true);
    onBusy(true);
    try {
      const gif = file.type === "image/gif";
      if (gif && file.size > GIF_LIMIT) return setError("tooLarge");
      // Phone photos are made smaller here; a GIF must keep its frames.
      const { file: ready, error: problem } = gif
        ? { file }
        : await preparePhoto(file);
      if (!ready)
        return setError(
          problem === "tooLarge" ||
            problem === "busy" ||
            problem === "unavailable"
            ? problem
            : "invalidFile",
        );
      const body = new FormData();
      body.set("file", ready);
      const response = await fetch("/api/banner-images", {
        method: "POST",
        body,
      });
      const result = (await response.json().catch(() => null)) as {
        name?: string;
        error?: string;
      } | null;
      if (response.ok && result?.name) onChange(result.name);
      else
        setError(
          result?.error === "tooLarge" ||
            result?.error === "invalidFile" ||
            result?.error === "busy"
            ? result.error
            : response.status === 413
              ? "tooLarge"
              : "unavailable",
        );
    } catch {
      setError("unavailable");
    } finally {
      setBusy(false);
      onBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const image = bannerImage(value);
  return (
    <div className="space-y-2 text-sm">
      <p id={`${name}-label`}>{t.image}</p>
      {image && (
        <div className="w-44">
          <BannerPicture image={image} />
        </div>
      )}
      <input
        ref={input}
        type="file"
        aria-labelledby={`${name}-label`}
        data-image={name}
        accept={`${imageAccept},image/gif`}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <input type="hidden" name={name} value={value} />
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {busy ? t.imageLoading : value ? t.imageReplace : t.imageAdd}
        </Button>
        {value && !busy && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onChange("")}
          >
            {t.imageRemove}
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger">
          {t.imageErrors[error]}
        </p>
      )}
    </div>
  );
}
