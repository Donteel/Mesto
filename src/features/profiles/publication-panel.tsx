"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { changePublication } from "./publication-actions";
import type { PublicationState } from "./publication-schema";

export function PublicationPanel({
  locale,
  revision,
  publishedRevision,
  publishedSlug,
  blocked,
  dirty,
  busy,
  onResult,
}: {
  locale: Locale;
  revision: number;
  publishedRevision: number | null;
  publishedSlug: string | null;
  blocked: boolean;
  dirty: boolean;
  busy: boolean;
  onResult: (result: PublicationState) => void;
}) {
  const t =
    locale === "ru"
      ? {
          title: "Видимость профиля",
          public: "Профиль виден всем",
          changes: "Есть изменения, ещё не видимые посетителям",
          draft: "Профиль скрыт",
          publish: "Сделать профиль видимым",
          update: "Обновить профиль",
          unpublish: "Скрыть профиль",
          open: "Посмотреть профиль",
          pending: "Подождите…",
          consent:
            "В видимом профиле посетители увидят услуги, контакты и работы. После первого включения видимости короткий адрес изменить нельзя.",
          saveFirst: "Сначала сохраните данные профиля.",
          saveChanges:
            "Сохраните данные и подписи, затем обновите профиль для посетителей.",
          published: "Профиль обновлён и виден посетителям.",
          unpublished:
            "Профиль скрыт от посетителей. Все данные и работы сохранены.",
          incomplete:
            "Чтобы сделать профиль видимым, заполните имя (от 2 символов), описание, категорию и территорию работы.",
          conflict:
            "Профиль изменился в другой вкладке. Перезагрузите редактор перед обновлением видимого профиля.",
          blocked: "Видимость профиля ограничена модератором.",
          invalid: "Не удалось подтвердить действие. Обновите страницу.",
          unavailable: "Не удалось обновить профиль. Попробуйте позже.",
        }
      : {
          title: "נראות הפרופיל",
          public: "הפרופיל גלוי לכולם",
          changes: "יש שינויים שעדיין אינם גלויים למבקרים",
          draft: "הפרופיל מוסתר",
          publish: "הפיכת הפרופיל לגלוי",
          update: "עדכון הפרופיל",
          unpublish: "הסתרת הפרופיל",
          open: "צפייה בפרופיל",
          pending: "אנא המתינו…",
          consent:
            "בפרופיל גלוי המבקרים יראו שירותים, פרטי קשר ועבודות. לאחר הפעלת הנראות הראשונה לא ניתן לשנות את הכתובת הקצרה.",
          saveFirst: "שמרו קודם את פרטי הפרופיל.",
          saveChanges: "שמרו את הפרטים והכיתובים ואז עדכנו את הפרופיל למבקרים.",
          published: "הפרופיל עודכן וגלוי למבקרים.",
          unpublished: "הפרופיל הוסתר מהמבקרים. כל הפרטים והעבודות נשמרו.",
          incomplete:
            "כדי להפוך את הפרופיל לגלוי מלאו שם (לפחות 2 תווים), תיאור, תחום ואזורי שירות.",
          conflict:
            "הפרופיל השתנה בלשונית אחרת. רעננו את העורך לפני עדכון הפרופיל הגלוי.",
          blocked: "נראות הפרופיל הוגבלה על ידי מנהל.",
          invalid: "לא ניתן לאמת את הפעולה. רעננו את העמוד.",
          unavailable: "עדכון הפרופיל נכשל. נסו שוב מאוחר יותר.",
        };
  const [state, action, pending] = useActionState(
    async (previous: PublicationState, form: FormData) => {
      const result = await changePublication(locale, previous, form);
      if (result.status !== "error") onResult(result);
      return result;
    },
    { status: "idle" } satisfies PublicationState,
  );
  const blockedNow = blocked || state.error === "blocked";
  return (
    <section
      id="profile-visibility"
      className="space-y-4 surface-card rounded-[1.5rem] border border-border bg-surface p-6"
      aria-labelledby="publication-title"
    >
      <h2 id="publication-title" className="text-xl font-semibold">
        {t.title}
      </h2>
      <p className="text-sm font-medium">
        {publishedSlug
          ? dirty || publishedRevision !== revision
            ? t.changes
            : t.public
          : t.draft}
      </p>
      <p className="text-sm leading-relaxed text-foreground/70">{t.consent}</p>
      {!revision && <p className="text-sm text-foreground/70">{t.saveFirst}</p>}
      {revision > 0 && dirty && (
        <p className="text-sm text-foreground/70">{t.saveChanges}</p>
      )}
      {blockedNow && <p className="text-sm text-danger">{t.blocked}</p>}
      <form action={action} className="flex flex-wrap gap-3">
        <input type="hidden" name="revision" value={revision} />
        {(!publishedSlug || dirty || publishedRevision !== revision) && (
          <Button
            name="intent"
            value="publish"
            disabled={!revision || dirty || busy || pending || blockedNow}
          >
            {pending ? t.pending : publishedSlug ? t.update : t.publish}
          </Button>
        )}
        {publishedSlug && (
          <Button
            name="intent"
            value="unpublish"
            variant="outline"
            disabled={busy || pending}
          >
            {t.unpublish}
          </Button>
        )}
      </form>
      {publishedSlug && (
        <Link
          href={`/${locale}/p/${publishedSlug}`}
          target="_blank"
          rel="noopener noreferrer"
          prefetch={false}
          className="block text-sm underline underline-offset-4"
        >
          {t.open}
        </Link>
      )}
      <div role="status" aria-live="polite">
        {!pending && state.status === "error" && state.error && (
          <p className="text-sm text-danger">{t[state.error]}</p>
        )}
        {!pending &&
          (state.status === "published" || state.status === "unpublished") && (
            <p className="text-sm text-primary">{t[state.status]}</p>
          )}
      </div>
    </section>
  );
}
