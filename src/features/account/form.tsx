"use client";

import { photoErrors } from "@/features/uploads/messages";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { SaveToast } from "@/components/ui/save-toast";
import { Button } from "@/components/ui/button";
import { AvatarPicker } from "@/features/profiles/avatar-picker";
import { profileMessages } from "@/features/profiles/messages";
import type { AvatarCrop } from "@/features/profiles/avatar-crop";
import type { Locale } from "@/i18n/config";
import { identityNameSchema, type AccountIdentity } from "./schema";
import { accountMessages } from "./messages";

/** A photo change waiting for Save: a new picture or removal. */
type PhotoChange = { file: File; crop: AvatarCrop; url: string } | "removed";

export function AccountIdentityForm({
  locale,
  initial,
}: {
  locale: Locale;
  initial: AccountIdentity;
}) {
  const t = accountMessages[locale];
  const p = profileMessages[locale];
  const router = useRouter();
  const [identity, setIdentity] = useState(initial);
  const [name, setName] = useState(initial.displayName);
  const [photo, setPhoto] = useState<PhotoChange | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [conflict, setConflict] = useState(false);
  const busy = useRef(false);
  const nameChanged = name.trim() !== identity.displayName;
  const changed = nameChanged || photo !== null;
  const newPhoto = photo && photo !== "removed" ? photo : null;
  const photoUrl =
    photo === "removed" ? null : (newPhoto?.url ?? identity.avatarUrl);

  useEffect(
    () => () => {
      if (newPhoto) URL.revokeObjectURL(newPhoto.url);
    },
    [newPhoto],
  );

  function edited() {
    setNotice("");
    setError(null);
  }
  /** Returns the saved identity, or null after showing what went wrong. */
  async function send(body: FormData | object) {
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
    if (response.ok) {
      setIdentity(result as AccountIdentity);
      return result as AccountIdentity;
    }
    const code = result.error as string;
    const messages: Record<string, string> = {
      ...photoErrors[locale],
      invalid: t.invalid,
      invalidFile: p.invalidFile,
      tooLarge: p.tooLarge,
      busy: p.busy,
      unauthorized: p.unauthorized,
      conflict: t.conflict,
    };
    if (code === "conflict") setConflict(true);
    setError(messages[code] ?? t.unavailable);
    return null;
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || !changed) return;
    edited();
    const parsed = identityNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(t.invalid);
      return;
    }
    busy.current = true;
    setPending(true);
    try {
      let current = identity;
      if (nameChanged || photo === "removed") {
        const saved = await send({
          revision: current.revision,
          ...(nameChanged ? { displayName: parsed.data } : {}),
          ...(photo === "removed" ? { removeAvatar: true } : {}),
        });
        if (!saved) return;
        current = saved;
        setName(saved.displayName);
        if (photo === "removed") setPhoto(null);
      }
      if (newPhoto) {
        const body = new FormData();
        body.set("file", newPhoto.file);
        body.set("revision", String(current.revision));
        body.set("crop", JSON.stringify(newPhoto.crop));
        if (!(await send(body))) return;
        setPhoto(null);
      }
      setNotice(t.saved);
      // The cabinet and the header show the new name and photo at once.
      router.refresh();
    } catch {
      setError(t.unavailable);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return (
    <form onSubmit={submit} className="grid gap-6" aria-busy={pending}>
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
          aria-describedby={error === t.invalid ? "personal-error" : undefined}
          onChange={(event) => {
            setName(event.target.value);
            edited();
          }}
          className="mt-2 min-h-12 w-full rounded-xl border border-border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 aria-invalid:border-danger"
        />
      </div>
      <div>
        <h3 className="text-sm font-medium">{t.photo}</h3>
        <AvatarPicker
          locale={locale}
          staged
          currentUrl={photoUrl}
          currentCrop={newPhoto?.crop}
          disabled={pending || conflict}
          busy={pending}
          error={null}
          onSelect={edited}
          onSave={async (file, crop) => {
            setPhoto({ file, crop, url: URL.createObjectURL(file) });
            return true;
          }}
        />
        {photoUrl && (
          <Button
            type="button"
            variant="outline"
            className="mt-3 min-h-11"
            disabled={pending || conflict}
            onClick={() => {
              setPhoto(identity.avatarUrl ? "removed" : null);
              edited();
            }}
          >
            {t.remove}
          </Button>
        )}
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
      {conflict ? (
        <Button
          type="button"
          variant="outline"
          className="justify-self-start"
          onClick={() => window.location.reload()}
        >
          {t.reload}
        </Button>
      ) : (
        <Button
          type="submit"
          className="min-h-12 justify-self-start"
          disabled={pending || !changed}
        >
          {pending ? t.saving : t.save}
        </Button>
      )}
      <SaveToast message={notice} />
    </form>
  );
}
