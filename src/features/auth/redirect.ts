import type { Locale } from "@/i18n/config";

// Deliberately small allowlist: no arbitrary return URLs, encodings or hosts.
export function authDestination(value: string | null, locale: Locale) {
  const allowed = [
    `/${locale}`,
    `/${locale}/dashboard`,
    `/${locale}/dashboard/profile`,
    `/${locale}/reset-password`,
    `/${locale}/messages`,
    // Destination pages still requireAdmin; allowing a return URL grants no role.
    `/${locale}/admin/news`,
    `/${locale}/admin/news/new`,
  ];
  const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
  const chat =
    value &&
    value.length <= 160 &&
    (new RegExp(`^/${locale}/messages/${uuid}(\\?product=${uuid})?$`).test(
      value,
    ) ||
      new RegExp(
        `^/${locale}/messages/new\\?profile=[a-z0-9]+([_-][a-z0-9]+)*(&product=${uuid})?$`,
      ).test(value));
  // Any admin page (no query): the page itself still checks the role.
  const admin =
    value &&
    value.length <= 160 &&
    new RegExp(`^/${locale}/admin(/[a-z0-9-]+)*$`).test(value);
  // The reviews of a master: a guest comes back to the review they typed.
  const reviews =
    value &&
    value.length <= 160 &&
    new RegExp(`^/${locale}/p/[a-z0-9]+([_-][a-z0-9]+)*\\?tab=reviews$`).test(
      value,
    );
  return value && (allowed.includes(value) || chat || admin || reviews)
    ? value
    : `/${locale}`;
}
