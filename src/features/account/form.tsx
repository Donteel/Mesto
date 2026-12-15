"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { AvatarPicker } from "@/features/profiles/avatar-picker";
import { profileMessages } from "@/features/profiles/messages";
import type { AvatarCrop } from "@/features/profiles/avatar-crop";
import type { Locale } from "@/i18n/config";
import { identityNameSchema, type AccountIdentity } from "./schema";
import { accountMessages } from "./messages";

export function AccountIdentityForm({
  locale,
  initial,
  level = 1,
}: {
  locale: Locale;
  initial: AccountIdentity;
  /** 2 when the form sits under the page's own heading. */
  level?: 1 | 2;
}) {
  const Heading = level === 1 ? "h1" : "h2";
  const t = accountMessages[locale];
  const p = profileMessages[locale];
  const [identity, setIdentity] = useState(initial);
  const [name, setName] = useState(initial.displayName);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [conflict, setConflict] = useState(false);
  const busy = useRef(false);

  async function save(body: FormData | object, notice: string) {
    if (busy.current) return false;
    busy.current = true;
    setPending(true);
    setError(null);
    setNotice("");
    try {
      const image = body instanceof FormData;
      const response = await fetch(
        image ? "/api/account/avatar" : "/api/account/identity",
        {
          method: "POST",
          ...(image ? {} : { headers: { "Content-Type": "application/json" } }),
          body: image ? body : JSON.stringify(body),
        },
      );
      const result = await response.json();
      if (!response.ok) {
        const code = result.error as string;
        const messages: Record<string, string> = {
          invalid: t.invalid,
          invalidFile: p.invalidFile,
          tooLarge: p.tooLarge,
          busy: p.busy,
          unauthorized: p.unauthorized,
          conflict: t.conflict,
        };
        if (code === "conflict") setConflict(true);
        setError(messages[code] ?? t.unavailable);
        return false;
      }
      setIdentity(result as AccountIdentity);
      setNotice(notice);
      return true;
    } catch {
      setError(t.unavailable);
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = identityNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(t.invalid);
      return;
    }
    if (
      await save(
        { revision: identity.revision, displayName: parsed.data },
        t.saved,
      )
    )
      setName(parsed.data);
  }
  async function upload(file: File, crop: AvatarCrop) {
    const body = new FormData();
    body.set("file", file);
    body.set("revision", String(identity.revision));
    body.set("crop", JSON.stringify(crop));
    return save(body, t.photoSaved);
  }
  return (
    <section aria-labelledby="personal-data-title" className="max-w-2xl">
      <Heading
        id="personal-data-title"
        className={
          level === 1
            ? "text-2xl font-semibold tracking-tight sm:text-3xl"
            : "text-xl font-semibold"
        }
      >
        {t.title}
      </Heading>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-foreground/70">
        {t.hint}
      </p>
      <form
        onSubmit={submit}
        className="surface-card mt-6 grid gap-7 rounded-3xl border border-border bg-surface p-5 sm:p-8"
        aria-busy={pending}
      >
        <div>
          <label htmlFor="personal-name" className="block text-sm font-medium">
            {t.name}
          </label>
          <input
            id="personal-name"
            name="displayName"
            value={name}
            maxLength={80}
            dir="auto"
            autoComplete="name"
            disabled={pending}
            readOnly={conflict}
            aria-invalid={error === t.invalid || undefined}
            aria-describedby={
              error === t.invalid
                ? "personal-name-hint personal-error"
                : "personal-name-hint"
            }
            onChange={(event) => {
              setName(event.target.value);
              setNotice("");
              setError(null);
            }}
            className="mt-2 min-h-12 w-full rounded-xl border border-border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
          />
          <p
            id="personal-name-hint"
            className="mt-2 text-xs leading-relaxed text-foreground/70"
          >
            {t.nameHint}
          </p>
        </div>
        <div>
          <h2 className="text-sm font-medium">{t.photo}</h2>
          <p
            id="personal-photo-hint"
            className="mt-2 text-xs leading-relaxed text-foreground/70"
          >
            {t.photoHint}
          </p>
          <AvatarPicker
            locale={locale}
            currentUrl={identity.avatarUrl}
            disabled={pending || conflict}
            busy={pending}
            error={error}
            describedBy="personal-photo-hint"
            onSelect={() => {
              setError(null);
              setNotice("");
            }}
            onSave={upload}
          />
          {identity.avatarUrl && (
            <Button
              type="button"
              variant="outline"
              className="mt-3 min-h-11"
              disabled={pending || conflict}
              onClick={() =>
                void save(
                  { revision: identity.revision, removeAvatar: true },
                  t.photoRemoved,
                )
              }
            >
              {t.remove}
            </Button>
          )}
        </div>
        <div>
          <Button
            type="submit"
            className="min-h-12"
            disabled={pending || conflict}
          >
            {pending ? t.saving : t.save}
          </Button>
          <p className="mt-3 text-xs leading-relaxed text-foreground/70">
            {t.optional}
          </p>
        </div>
        {error && (
          <p
            id="personal-error"
            role="alert"
            className="text-sm leading-relaxed text-danger"
          >
            {error}
          </p>
        )}
        {conflict && (
          <Button
            type="button"
            variant="outline"
            onClick={() => window.location.reload()}
          >
            {t.reload}
          </Button>
        )}
        <p
          role="status"
          aria-live="polite"
          className="empty:hidden text-sm text-primary"
        >
          {notice}
        </p>
      </form>
    </section>
  );
}
