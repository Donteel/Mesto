import Link from "next/link";
import { connection } from "next/server";
import type { Locale } from "@/i18n/config";
import styles from "@/components/layout/site-header.module.css";
import { feedEnabled } from "./data";
import { feedMessages } from "./messages";

/** «Лента» in the site menu, only once the feed is switched on. */
export async function FeedMenuLink({ locale }: { locale: Locale }) {
  // Read the flag per request, not at build time.
  await connection();
  if (!feedEnabled()) return null;
  return (
    <Link href={`/${locale}/feed`} className={styles.catalogLink}>
      <span>{feedMessages[locale].feedTitle}</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      >
        <path d="M4 5h16v5H4zM4 14h16v5H4z" />
      </svg>
    </Link>
  );
}
