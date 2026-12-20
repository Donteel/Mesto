"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { manageNews } from "./actions";
import { newsMessages } from "./messages";
import type { NewsState } from "./schema";

/** Unpublish or delete one news post right from the list (moderators). */
export function NewsListModeration({
  locale,
  id,
  revision,
  published,
}: {
  locale: Locale;
  id: string;
  revision: number;
  published: boolean;
}) {
  const t = newsMessages[locale];
  const [state, action, pending] = useActionState(
    manageNews.bind(null, locale, id, revision),
    {} as NewsState,
  );
  const [confirm, setConfirm] = useState(false);
  return (
    <form action={action} aria-busy={pending} className="w-full space-y-3">
      <input type="hidden" name="from" value="list" />
      <fieldset disabled={pending} className="flex flex-wrap gap-2">
        {published && (
          <Button
            size="sm"
            variant="outline"
            name="operation"
            value="unpublish"
          >
            {t.unpublish}
          </Button>
        )}
        {confirm ? (
          <>
            <input type="hidden" name="confirmed" value="yes" />
            <Button size="sm" variant="outline" name="operation" value="delete">
              {t.confirm}
            </Button>
            <Button
              size="sm"
              type="button"
              variant="ghost"
              onClick={() => setConfirm(false)}
            >
              {t.cancel}
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            type="button"
            variant="ghost"
            className="text-danger"
            onClick={() => setConfirm(true)}
          >
            {t.remove}
          </Button>
        )}
      </fieldset>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {t[state.error]}
        </p>
      )}
    </form>
  );
}
