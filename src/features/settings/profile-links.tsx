import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { profileMessages } from "@/features/profiles/messages";
import { settingsSections } from "@/features/profiles/settings-sections";
import { setupMessages } from "@/features/profiles/setup-messages";
import { settingsMessages } from "./messages";
import styles from "./settings.module.css";

/** Ways into the specialist's profile settings from the site settings. */
export function ProfileSettingsLinks({
  locale,
  unfinished,
}: {
  locale: Locale;
  /** The page is still being created: only the setup can be opened. */
  unfinished: boolean;
}) {
  const edit = `/${locale}/dashboard/profile`;
  const links = unfinished
    ? [{ href: edit, label: setupMessages[locale].continue }]
    : [
        ...settingsSections.map((name) => ({
          href: `${edit}#${name}`,
          label: profileMessages[locale].sections[name],
        })),
        {
          href: `${edit}#profile-visibility`,
          label: settingsMessages[locale].visibility,
        },
      ];
  return (
    <ul className={styles.links}>
      {links.map(({ href, label }) => (
        <li key={href}>
          <Link href={href}>
            {label}
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </Link>
        </li>
      ))}
    </ul>
  );
}
