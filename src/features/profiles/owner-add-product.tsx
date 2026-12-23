"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { SaveToast } from "@/components/ui/save-toast";
import {
  photoErrorCodes,
  type PhotoErrorCode,
} from "@/features/uploads/messages";
import { imageAccept, preparePhoto } from "@/features/uploads/shrink-image";
import { productMessages } from "@/features/products/messages";
import { MAX_PRODUCTS, priceSchema } from "@/features/products/schema";
import { syncPublic, type OwnerSnapshot } from "./owner-controls";

const text = {
  ru: {
    add: "Добавить услугу",
    title: "Новая услуга",
    close: "Закрыть",
    name: "Название",
    description: "Описание",
    photo: "Фото",
    choosePhoto: "Выбрать фото",
    changePhoto: "Заменить фото",
    save: "Сохранить",
    saving: "Сохраняем…",
    saved: "Услуга добавлена",
    invalid: "Проверьте название и цену. Цена — до 999999,99 ₪.",
    photoRequired: "Добавьте фото.",
    limit: "Можно до 50 услуг.",
    failed: "Не удалось сохранить. Попробуйте ещё раз.",
    conflict:
      "Профиль изменился в другой вкладке. Нажмите «Сохранить» ещё раз.",
    notPublic:
      "Сохранено, но не попало на публичную страницу. Откройте настройки профиля и сохраните раздел.",
  },
  he: {
    add: "הוספת שירות",
    title: "שירות חדש",
    close: "סגירה",
    name: "שם",
    description: "תיאור",
    photo: "תמונה",
    choosePhoto: "בחירת תמונה",
    changePhoto: "החלפת תמונה",
    save: "שמירה",
    saving: "שומרים…",
    saved: "השירות נוסף",
    invalid: "בדקו את השם והמחיר. המחיר עד 999999.99 ₪.",
    photoRequired: "הוסיפו תמונה.",
    limit: "אפשר עד 50 שירותים.",
    failed: "השמירה נכשלה. נסו שוב.",
    conflict: "הפרופיל השתנה בלשונית אחרת. לחצו שוב על ״שמירה״.",
    notPublic:
      "נשמר, אך לא עודכן בדף הציבורי. פתחו את הגדרות הפרופיל ושמרו את האזור.",
  },
} as const;

const emptyFields = { name: "", description: "", price: "" };

/** Last row of the owner's service list: opens a form for a new service. */
export function OwnerAddProduct({
  locale,
  owner,
  palette,
  products,
}: {
  locale: Locale;
  owner: OwnerSnapshot;
  palette: string;
  products: number;
}) {
  const t = text[locale];
  const p = productMessages[locale];
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // Kept while the page is open, so closing the form loses nothing.
  const [fields, setFields] = useState(emptyFields);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const full = products >= MAX_PRODUCTS;

  useEffect(() => {
    if (!photo) return;
    return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  async function pick(original?: File) {
    if (!original) return;
    setError(null);
    // The server also reads HEIC that this browser cannot open.
    const { file, error: problem } = await preparePhoto(original, {
      raw: true,
    });
    if (!file) return setError(problem === "busy" ? t.failed : p[problem]);
    setPhoto({ file, url: URL.createObjectURL(file) });
  }

  async function save() {
    if (busy) return;
    if (!fields.name.trim() || !priceSchema.safeParse(fields.price).success)
      return setError(t.invalid);
    if (!photo) return setError(t.photoRequired);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const form = new FormData();
      form.set("intent", "save");
      form.set("revision", String(owner.revision));
      form.set("name", fields.name);
      form.set("description", fields.description);
      form.set("price", fields.price);
      form.set("file", photo.file);
      const response = await fetch("/api/products", {
        method: "POST",
        body: form,
      });
      const data: { error?: string; revision?: number } = await response
        .json()
        .catch(() => ({}));
      if (!response.ok || !data.revision) {
        // The refreshed page brings the new revision for the next attempt.
        if (data.error === "conflict") router.refresh();
        setError(
          data.error === "conflict"
            ? t.conflict
            : data.error === "limit"
              ? t.limit
              : data.error === "invalid"
                ? t.invalid
                : photoErrorCodes.some((code) => code === data.error)
                  ? p[data.error as PhotoErrorCode]
                  : data.error === "tooLarge"
                    ? p.tooLarge
                    : t.failed,
        );
        return;
      }
      const synced = await syncPublic(locale, owner, "catalog", data.revision);
      setFields(emptyFields);
      setPhoto(null);
      setOpen(false);
      if (synced) setSavedCount((count) => count + 1);
      else setNotice(t.notPublic);
      router.refresh();
    } catch {
      setError(t.failed);
    } finally {
      setBusy(false);
    }
  }

  const input =
    "mt-2 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-base focus-visible:outline-2 focus-visible:outline-primary";
  return (
    <>
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (busy) return;
          setOpen(next);
          setError(null);
        }}
      >
        <Dialog.Trigger
          className="owner-add-row"
          disabled={owner.revision < 1 || full}
        >
          <span aria-hidden="true">+</span>
          {full ? t.limit : t.add}
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3 sm:p-6">
            <Dialog.Popup
              data-palette={palette}
              dir={locale === "he" ? "rtl" : "ltr"}
              className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-border bg-surface p-5 text-foreground shadow-xl sm:p-7"
            >
              <div className="flex items-center justify-between gap-4">
                <Dialog.Title className="text-2xl font-semibold">
                  {t.title}
                </Dialog.Title>
                <Dialog.Close
                  aria-label={t.close}
                  disabled={busy}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border hover:bg-primary/5"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="size-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                  >
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                </Dialog.Close>
              </div>
              <form
                noValidate
                className="mt-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  void save();
                }}
              >
                <fieldset disabled={busy} className="grid min-w-0 gap-4">
                  <label>
                    {t.name}
                    <input
                      required
                      maxLength={120}
                      dir="auto"
                      value={fields.name}
                      onChange={(event) =>
                        setFields({ ...fields, name: event.target.value })
                      }
                      className={input}
                    />
                  </label>
                  <label>
                    {p.price}
                    <input
                      required
                      inputMode="decimal"
                      maxLength={20}
                      dir="ltr"
                      value={fields.price}
                      onChange={(event) =>
                        setFields({ ...fields, price: event.target.value })
                      }
                      className={input}
                    />
                  </label>
                  <label>
                    {t.description}
                    <textarea
                      rows={3}
                      maxLength={2000}
                      dir="auto"
                      value={fields.description}
                      onChange={(event) =>
                        setFields({
                          ...fields,
                          description: event.target.value,
                        })
                      }
                      className={input}
                    />
                  </label>
                  <label className="flex min-h-20 cursor-pointer items-center gap-4 rounded-2xl border border-dashed border-border p-3 focus-within:outline-2 focus-within:outline-primary hover:bg-primary/5">
                    <span className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted text-2xl text-primary">
                      {photo ? (
                        <Image
                          src={photo.url}
                          alt=""
                          fill
                          sizes="64px"
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        <span aria-hidden="true">+</span>
                      )}
                    </span>
                    <span className="font-medium text-primary">
                      {photo ? t.changePhoto : t.choosePhoto}
                    </span>
                    <input
                      type="file"
                      accept={imageAccept}
                      aria-label={t.photo}
                      className="sr-only"
                      onChange={(event) => {
                        void pick(event.target.files?.[0]);
                        event.target.value = "";
                      }}
                    />
                  </label>
                  {error && (
                    <p role="alert" className="text-sm text-danger">
                      {error}
                    </p>
                  )}
                  <Button type="submit" size="lg" className="w-full">
                    {busy ? t.saving : t.save}
                  </Button>
                </fieldset>
              </form>
            </Dialog.Popup>
          </Dialog.Viewport>
        </Dialog.Portal>
      </Dialog.Root>
      {notice && (
        <p role="status" className="p-4 text-sm text-danger">
          {notice}
        </p>
      )}
      <SaveToast message={savedCount ? t.saved : null} trigger={savedCount} />
    </>
  );
}
