"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { centerMessages } from "./center-messages";
import { adminSections, sectionLabel, staffCan, type StaffRole } from "./roles";

export function AdminNavigation({
  locale,
  role,
}: {
  locale: Locale;
  role: StaffRole;
}) {
  const pathname = usePathname();
  const t = centerMessages[locale];
  return (
    <nav
      aria-label={t.title}
      className="flex flex-wrap gap-2 border-b border-border pb-4"
    >
      {[
        ["", t.overview] as const,
        ...adminSections
          .filter(([, permission]) => staffCan(role, permission))
          .map(
            ([section]) => [`/${section}`, t[sectionLabel[section]]] as const,
          ),
      ].map(([path, label]) => {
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
