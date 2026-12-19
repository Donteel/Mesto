"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { centerMessages } from "./center-messages";

export function AdminNavigation({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const t = centerMessages[locale];
  return (
    <nav
      aria-label={t.title}
      className="flex flex-wrap gap-2 border-b border-border pb-4"
    >
      {(
        [
          ["", t.overview],
          ["/accounts", t.accounts],
          ["/profiles", t.profiles],
          ["/news", t.news],
          ["/questions", t.questions],
          ["/team", t.team],
          ["/categories", t.categories],
          ["/analytics", t.analytics],
          ["/links", t.links],
        ] as const
      ).map(([path, label]) => {
        const href = `/${locale}/admin${path}`;
        const active = path
          ? pathname === href || pathname.startsWith(`${href}/`)
          : pathname === href;
        return (
          <Link
            key={path}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`rounded-xl px-4 py-3 text-sm font-medium transition-colors ${active ? "bg-primary text-primary-foreground" : "text-foreground/75 hover:bg-surface"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
