"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { accountMessages } from "./messages";

export function AccountDeletion({
  locale,
  className,
}: {
  locale: Locale;
  className?: string;
}) {
  const t = accountMessages[locale];
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const confirmed =
    word.trim().toLocaleUpperCase(locale) === t.deleteWord.toLocaleUpperCase();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmed || busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok && result.deleted) {
        // Refresh drops the signed-in header that was rendered on the server.
        router.replace(`/${locale}/login?notice=account-deleted`);
        router.refresh();
        return;
      }
      if (response.status === 401) {
        router.replace(`/${locale}/login`);
        return;
      }
      setError(result.error === "admin" ? t.deleteAdmin : t.deleteUnavailable);
    } catch {
      setError(t.deleteUnavailable);
    }
    busy.current = false;
    setPending(false);
  }

  return (
    <section
      aria-labelledby="account-deletion-title"
      className={
        className ??
        "mt-10 max-w-2xl rounded-3xl border border-danger/40 p-5 sm:p-8"
      }
    >
      <h2
        id="account-deletion-title"
        className="text-lg font-semibold tracking-tight"
      >
        {t.deleteTitle}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-foreground/70">
        {t.deleteHint}
      </p>
      {!open ? (
        <Button
          type="button"
          variant="outline"
          className="mt-5 min-h-11 border-danger/60 text-danger"
          onClick={() => setOpen(true)}
        >
          {t.deleteStart}
        </Button>
      ) : (
        <form onSubmit={submit} className="mt-5 grid gap-4" aria-busy={pending}>
          <div>
            <label
              htmlFor="account-deletion-word"
              className="block text-sm font-medium"
            >
              {t.deleteConfirm}
            </label>
            <input
              id="account-deletion-word"
              value={word}
              autoComplete="off"
              autoFocus
              dir="auto"
              disabled={pending}
              onChange={(event) => {
                setWord(event.target.value);
                setError(null);
              }}
              className="mt-2 min-h-12 w-full rounded-xl border border-border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-danger disabled:opacity-60"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              type="submit"
              className="min-h-11 bg-danger text-white hover:bg-danger/90"
              disabled={!confirmed || pending}
            >
              {pending ? t.deleting : t.deleteSubmit}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={pending}
              onClick={() => {
                setOpen(false);
                setWord("");
                setError(null);
              }}
            >
              {t.deleteCancel}
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-sm leading-relaxed text-danger">
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
