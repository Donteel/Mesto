import type { Locale } from "@/i18n/config";
import { dictionaries } from "@/i18n/dictionaries";
import { legalLabels } from "@/features/legal/content";

const columns: Record<
  Locale,
  { title: string; links: { label: string; path: string }[] }[]
> = {
  ru: [
    {
      title: "Клиентам",
      links: [
        { label: "Все услуги", path: "/services" },
        { label: "Каталог специалистов", path: "" },
        { label: "Вопросы и ответы", path: "/questions" },
      ],
    },
    {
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
    {
      title: "Mesto",
      links: [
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
    {
      title: "לבעלי מקצוע",
      links: [
        { label: "איך זה עובד", path: "/masters" },
        { label: "הרשמה לבעלי מקצוע", path: "/register?intent=specialist" },
        { label: "כניסה", path: "/login" },
      ],
    },
    {
      title: "Mesto",
      links: [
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
      {columns[locale].map((column) => (
        <nav key={column.title} aria-label={column.title}>
          <p className="site-footer-title">{column.title}</p>
          <ul>
            {column.links.map((link) => (
              <li key={link.path}>
                <a href={`/${locale}${link.path}`}>{link.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </footer>
  );
}
