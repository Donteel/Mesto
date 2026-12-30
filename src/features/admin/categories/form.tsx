"use client";
import { SaveToast } from "@/components/ui/save-toast";
import { useActionState, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Database } from "@/types/database";
import { Button } from "@/components/ui/button";
import { saveCategory } from "./actions";
import { categoryMessages } from "./messages";
import type { CategoryState } from "./schema";

export function CategoryForm({
  locale,
  category,
  saved = false,
}: {
  locale: Locale;
  category?: Omit<
    Database["public"]["Tables"]["categories"]["Row"],
    "search_terms"
  >;
  saved?: boolean;
}) {
  const t = categoryMessages[locale];
  const [values, setValues] = useState({
    code: category?.code ?? "",
    nameRu: category?.name_ru ?? "",
    nameHe: category?.name_he ?? "",
    active: String(category?.active ?? true),
  });
  const [state, action, pending] = useActionState(
    saveCategory.bind(null, locale),
    {} as CategoryState,
  );
  const inputClass =
    "mt-2 w-full min-w-0 rounded-xl border border-border bg-background p-3";
  return (
    <form
      action={action}
      className="max-w-2xl space-y-6 rounded-2xl border border-border bg-surface p-5 sm:p-7"
    >
      <input type="hidden" name="revision" value={category?.revision ?? 0} />
      <fieldset disabled={pending} className="min-w-0 space-y-6">
        <div>
          <label htmlFor="category-code" className="text-sm font-medium">
            {t.code}
          </label>
          <input
            id="category-code"
            name="code"
            dir="ltr"
            required
            pattern={"[a-z0-9][a-z0-9\\-]{1,59}"}
            minLength={2}
            maxLength={60}
            readOnly={Boolean(category)}
            value={values.code}
            onChange={(event) =>
              setValues({ ...values, code: event.target.value })
            }
            aria-describedby="category-code-hint"
            className={inputClass}
          />
          <p
            id="category-code-hint"
            className="mt-2 text-sm text-foreground/70"
          >
            {t.codeHint}
          </p>
        </div>
        <div>
          <label htmlFor="category-ru" className="text-sm font-medium">
            {t.nameRu}
          </label>
          <input
            id="category-ru"
            name="nameRu"
            lang="ru"
            dir="ltr"
            required
            maxLength={120}
            value={values.nameRu}
            onChange={(event) =>
              setValues({ ...values, nameRu: event.target.value })
            }
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="category-he" className="text-sm font-medium">
            {t.nameHe}
          </label>
          <input
            id="category-he"
            name="nameHe"
            lang="he"
            dir="rtl"
            required
            maxLength={120}
            value={values.nameHe}
            onChange={(event) =>
              setValues({ ...values, nameHe: event.target.value })
            }
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="category-active" className="text-sm font-medium">
            {t.availability}
          </label>
          <select
            id="category-active"
            name="active"
            value={values.active}
            onChange={(event) =>
              setValues({ ...values, active: event.target.value })
            }
            aria-describedby="category-active-hint"
            className={inputClass}
          >
            <option value="true">{t.active}</option>
            <option value="false">{t.inactive}</option>
          </select>
          <p
            id="category-active-hint"
            className="mt-2 text-sm leading-relaxed text-foreground/70"
          >
            {t.availabilityHint}
          </p>
        </div>
      </fieldset>
      {state.error && (
        <p role="alert" className="text-sm">
          {t[state.error]}
        </p>
      )}
      <SaveToast
        message={saved && !state.error ? t.saved : null}
        trigger={state}
      />
      <Button type="submit" disabled={pending}>
        {pending ? t.pending : t.save}
      </Button>
    </form>
  );
}
