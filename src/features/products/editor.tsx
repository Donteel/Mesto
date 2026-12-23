"use client";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { useTabDraft } from "@/components/forms/use-tab-draft";
import { RecoveryNotice } from "@/components/forms/recovery-notice";
import Image from "next/image";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import {
  MAX_PRODUCTS,
  productImagePath,
  productSchema,
  type ProductItem,
} from "./schema";
import { productMessages } from "./messages";
import { preparePhoto } from "@/features/uploads/shrink-image";

const productDraftSchema = z
  .object({
    id: z.uuid().nullable(),
    name: z.string().max(120),
    description: z.string().max(2000),
    price: z.string().max(100),
  })
  .nullable();

import { editorApi, useEditTarget } from "@/features/profiles/edit-target";

export function ProductsEditor({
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
  initial: ProductItem[];
  revision: number;
  disabled: boolean;
  dirty: boolean;
  onChange: (revision: number) => void;
  onBusy: (busy: boolean) => void;
  onDirty: (dirty: boolean) => void;
}) {
  const editOwner = useEditTarget();
  const t = productMessages[locale];
  const [items, setItems] = useState(initial);
  const recovery = useTabDraft<z.infer<typeof productDraftSchema>>(
    recoveryKey,
    null,
    productDraftSchema,
    JSON.stringify(items),
  );
  const productDraft = recovery.value;
  const editing = productDraft
    ? productDraft.id
      ? (items.find((item) => item.id === productDraft.id) ?? null)
      : null
    : undefined;
  useEffect(() => {
    onDirty(Boolean(productDraft) || recovery.conflict);
  }, [productDraft, recovery.conflict, onDirty]);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const busy = useRef(false);
  const blocked =
    disabled || dirty || !revision || pending || recovery.conflict;
  const money = new Intl.NumberFormat(locale === "he" ? "he-IL" : "ru-RU", {
    style: "currency",
    currency: "ILS",
  });
  function edit(item: ProductItem | null) {
    recovery.setValue({
      id: item?.id ?? null,
      name: item?.name ?? "",
      description: item?.description ?? "",
      price: item ? (item.price_agorot / 100).toFixed(2) : "",
    });
    setMessage("");
    setConfirmId(null);
    onDirty(true);
  }
  function cancel() {
    recovery.clear();
    onDirty(false);
    setMessage("");
  }
  async function send(form: FormData) {
    if (blocked || busy.current) return;
    if (form.get("intent") === "save") {
      const parsed = productSchema.safeParse(
        Object.fromEntries(
          [...form.entries()].filter(
            ([key]) => !["intent", "file"].includes(key),
          ),
        ),
      );
      if (!parsed.success) {
        setMessage(t.invalid);
        return;
      }
      const file = form.get("file");
      if (file instanceof File && file.size) {
        busy.current = true;
        setPending(true);
        setMessage("");
        const ready = await preparePhoto(file, { raw: true });
        busy.current = false;
        if (!ready.file) {
          setPending(false);
          const code = ready.error;
          setMessage(code in t ? t[code as keyof typeof t] : t.unavailable);
          return;
        }
        form.set("file", ready.file);
      } else if (editing === null) {
        setMessage(t.photoRequired);
        return;
      }
    }
    busy.current = true;
    setPending(true);
    onBusy(true);
    setMessage("");
    try {
      const response = await fetch(editorApi("/api/products", editOwner), {
        method: "POST",
        body: form,
      });
      const result: {
        error?: string;
        revision?: number;
        products?: ProductItem[];
      } = await response.json();
      if (!response.ok || !result.revision || !result.products) {
        const code = result.error;
        setMessage(
          code && code in t ? t[code as keyof typeof t] : t.unavailable,
        );
        return;
      }
      setItems(result.products);
      onChange(result.revision);
      recovery.clear();
      setConfirmId(null);
      onDirty(false);
      setMessage(form.get("intent") === "remove" ? t.removed : t.saved);
    } catch {
      setMessage(t.unavailable);
    } finally {
      busy.current = false;
      setPending(false);
      onBusy(false);
    }
  }
  const input =
    "mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary";
  return (
    <section
      id="profile-products"
      aria-labelledby="products-editor-title"
      className="surface-card mt-8 rounded-3xl border border-border bg-surface p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="products-editor-title" className="text-2xl font-semibold">
          {t.title}{" "}
          <span className="text-sm font-normal text-foreground/65">
            {items.length}/{MAX_PRODUCTS}
          </span>
        </h2>
        <Button
          type="button"
          variant="outline"
          disabled={
            blocked || editing !== undefined || items.length >= MAX_PRODUCTS
          }
          onClick={() => edit(null)}
        >
          {t.add}
        </Button>
      </div>
      <p className="mt-3 text-sm text-foreground/70">{t.optional}</p>
      <RecoveryNotice
        locale={locale}
        recovery={{
          ...recovery,
          unavailable: recovery.unavailable && Boolean(productDraft),
        }}
      />
      {productDraft?.id && editing === null && (
        <p className="mt-3 text-sm text-foreground/70">
          {locale === "ru"
            ? "Сохранённый товар удалён. Ваш текст восстановлен как новый товар; выберите для него фотографию."
            : "המוצר השמור נמחק. הטקסט שוחזר כמוצר חדש; בחרו עבורו תמונה."}
        </p>
      )}
      {!revision ? (
        <p className="mt-3 text-sm">{t.saveFirst}</p>
      ) : (
        dirty && <p className="mt-3 text-sm">{t.saveChanges}</p>
      )}
      {editing !== undefined && (
        <form
          key={editing?.id ?? "new"}
          onSubmit={(event) => {
            event.preventDefault();
            void send(new FormData(event.currentTarget));
          }}
          className="mt-5"
        >
          <input type="hidden" name="intent" value="save" />
          <input type="hidden" name="revision" value={revision} />
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <fieldset
            disabled={blocked}
            className="grid gap-4 rounded-2xl border border-border p-4"
          >
            <legend className="px-2 font-semibold">
              {editing ? t.edit : t.add}
            </legend>
            <label>
              {t.name}
              <input
                name="name"
                required
                maxLength={120}
                value={productDraft?.name ?? ""}
                onChange={(event) => {
                  if (productDraft)
                    recovery.setValue({
                      ...productDraft,
                      name: event.target.value,
                    });
                }}
                dir="auto"
                className={input}
              />
            </label>
            <label>
              {t.description}
              <textarea
                name="description"
                maxLength={2000}
                rows={3}
                value={productDraft?.description ?? ""}
                onChange={(event) => {
                  if (productDraft)
                    recovery.setValue({
                      ...productDraft,
                      description: event.target.value,
                    });
                }}
                dir="auto"
                className={input}
              />
            </label>
            <label>
              {t.price}
              <input
                name="price"
                required
                inputMode="decimal"
                dir="ltr"
                maxLength={100}
                value={productDraft?.price ?? ""}
                onChange={(event) => {
                  if (productDraft)
                    recovery.setValue({
                      ...productDraft,
                      price: event.target.value,
                    });
                }}
                placeholder="125.00"
                className={input}
              />
            </label>
            {editing && (
              <Image
                src={productImagePath(editing.asset_id)}
                alt={editing.name}
                width={120}
                height={120}
                unoptimized
                className="rounded-lg object-contain"
              />
            )}
            <label>
              {editing ? t.replace : t.photo}
              <input
                name="file"
                type="file"
                required={!editing}
                accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,.heic,.heif"
                className={input}
              />
            </label>
            <p className="text-xs leading-relaxed text-foreground/70">
              {t.photoHint}
            </p>
            <p className="text-xs leading-relaxed text-foreground/70">
              {locale === "ru"
                ? "После обновления страницы текст восстановится, а файл нужно выбрать заново."
                : "לאחר רענון העמוד הטקסט ישוחזר, אך יש לבחור את הקובץ מחדש."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="submit">{t.save}</Button>
              <Button type="button" variant="outline" onClick={cancel}>
                {t.cancel}
              </Button>
            </div>
          </fieldset>
        </form>
      )}
      {pending && (
        <p role="status" className="mt-3 text-sm">
          {t.pending}
        </p>
      )}
      {message && (
        <p role="status" aria-live="polite" className="mt-3 text-sm">
          {message}
        </p>
      )}
      {!items.length && editing === undefined && (
        <p className="mt-5 rounded-xl border border-dashed border-border p-5 text-sm text-foreground/65">
          {t.empty}
        </p>
      )}
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="min-w-0 rounded-2xl border border-border p-4"
          >
            <div className="flex gap-3">
              <Image
                src={productImagePath(item.asset_id)}
                alt={item.name}
                width={72}
                height={72}
                unoptimized
                className="size-18 shrink-0 rounded-lg object-contain"
              />
              <div className="min-w-0">
                <h3 dir="auto" className="break-words font-medium">
                  {item.name}
                </h3>
                <p className="mt-1 text-sm">
                  <bdi>{money.format(item.price_agorot / 100)}</bdi>
                </p>
              </div>
            </div>
            {confirmId === item.id ? (
              <div className="mt-3">
                <p className="text-sm">{t.confirm}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={blocked}
                    onClick={() => {
                      const form = new FormData();
                      form.set("intent", "remove");
                      form.set("id", item.id);
                      form.set("revision", String(revision));
                      void send(form);
                    }}
                  >
                    {t.remove}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => setConfirmId(null)}
                  >
                    {t.cancel}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={blocked || editing !== undefined}
                  onClick={() => edit(item)}
                >
                  {t.edit}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={blocked || editing !== undefined}
                  onClick={() => setConfirmId(item.id)}
                >
                  {t.remove}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
