import type { Locale } from "@/i18n/config";
import { dictionaries } from "@/i18n/dictionaries";
import { Suspense } from "react";
import { legalLabels } from "@/features/legal/content";
import { viewerKind, type Viewer } from "@/features/auth/viewer";

type Column = { title: string; links: { label: string; path: string }[] };

// The specialists column depends on who is looking: guests are invited to
// sign up or sign in, a signed-in account without a page is offered to make
// one, and a specialist who already has a page only sees their own links.
const specialistColumns: Record<Locale, Record<Viewer, Column>> = {
  ru: {
    guest: {
      title: "Специалистам",
      links: [
        { label: "Как это работает", path: "/masters" },
        {
          label: "Регистрация специалиста",
          path: "/register?intent=specialist",
        },
        { label: "Вход", path: "/login" },
      ],
    },
    member: {
      title: "Специалистам",
      links: [
        { label: "Как это работает", path: "/masters" },
        { label: "Создать страницу", path: "/dashboard/profile" },
        { label: "Личный кабинет", path: "/dashboard" },
      ],
    },
    specialist: {
      title: "Мой аккаунт",
      links: [
        { label: "Личный кабинет", path: "/dashboard" },
        { label: "Сообщения", path: "/messages" },
      ],
    },
  },
  he: {
    guest: {
      title: "לבעלי מקצוע",
      links: [
        { label: "איך זה עובד", path: "/masters" },
        { label: "הרשמה לבעלי מקצוע", path: "/register?intent=specialist" },
        { label: "כניסה", path: "/login" },
      ],
    },
    member: {
      title: "לבעלי מקצוע",
      links: [
        { label: "איך זה עובד", path: "/masters" },
        { label: "יצירת עמוד", path: "/dashboard/profile" },
        { label: "האזור האישי", path: "/dashboard" },
      ],
    },
    specialist: {
      title: "החשבון שלי",
      links: [
        { label: "האזור האישי", path: "/dashboard" },
        { label: "הודעות", path: "/messages" },
      ],
    },
  },
};

// "specialists" marks where the account-dependent column goes.
const columns: Record<Locale, (Column | "specialists")[]> = {
  ru: [
    {
      title: "Клиентам",
      links: [
        { label: "Все услуги", path: "/services" },
        { label: "Каталог специалистов", path: "" },
        { label: "Вопросы и ответы", path: "/questions" },
      ],
    },
    "specialists",
    {
      title: "Mesto",
      links: [
        { label: "О Mesto", path: "/about" },
        { label: "Новости", path: "/news" },
        { label: legalLabels.ru.privacy, path: "/privacy" },
        { label: legalLabels.ru.terms, path: "/terms" },
      ],
    },
  ],
  he: [
    {
      title: "ללקוחות",
      links: [
        { label: "כל השירותים", path: "/services" },
        { label: "קטלוג בעלי מקצוע", path: "" },
        { label: "שאלות ותשובות", path: "/questions" },
      ],
    },
    "specialists",
    {
      title: "Mesto",
      links: [
        { label: "אודות", path: "/about" },
        { label: "חדשות", path: "/news" },
        { label: legalLabels.he.privacy, path: "/privacy" },
        { label: legalLabels.he.terms, path: "/terms" },
      ],
    },
  ],
};

/** Column footer: brand on the start side, three link groups after it. */
export function SiteFooter({ locale }: { locale: Locale }) {
  const t = dictionaries[locale];
  return (
    <footer className="site-footer border-t border-border py-10 text-sm">
      <div className="site-footer-brand">
        <span
          className="text-3xl font-bold tracking-tight text-[var(--brand-ink)]"
          dir="ltr"
        >
          mesto.
        </span>
        <p>{t.footer}</p>
        <p className="text-xs">{t.footerContext}</p>
      </div>
      {columns[locale].map((column) =>
        column === "specialists" ? (
          <Suspense key={column} fallback={<nav aria-hidden="true" />}>
            <SpecialistColumn locale={locale} />
          </Suspense>
        ) : (
          <FooterColumn key={column.title} locale={locale} column={column} />
        ),
      )}
    </footer>
  );
}

async function SpecialistColumn({ locale }: { locale: Locale }) {
  const column = specialistColumns[locale][await viewerKind()];
  return <FooterColumn locale={locale} column={column} />;
}

function FooterColumn({ locale, column }: { locale: Locale; column: Column }) {
  return (
    <nav aria-label={column.title}>
      <p className="site-footer-title">{column.title}</p>
      <ul>
        {column.links.map((link) => (
          <li key={link.path}>
            <a href={`/${locale}${link.path}`}>{link.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
