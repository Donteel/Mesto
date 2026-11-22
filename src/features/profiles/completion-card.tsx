import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Draft } from "./schema";
import { needsProfileSetup, profileCompleteness } from "./onboarding";
import { setupMessages } from "./setup-messages";
import { Button } from "@/components/ui/button";

const anchors = {
  displayName: "displayName",
  avatar: "avatar-file",
  cover: "cover-file",
  description: "description",
  categoryCode: "categoryCode",
  serviceArea: "service-areas",
  workingHours: "working-hours",
  contacts: "phone",
  products: "profile-products",
  works: "profile-works",
};

export function ProfileCompletionCard({
  locale,
  profile,
  products,
  works,
}: {
  locale: Locale;
  profile: Draft;
  products: number;
  works: number;
}) {
  const t = setupMessages[locale];
  const { percent, missing } = profileCompleteness(profile, products, works);
  const edit = `/${locale}/dashboard/profile`;
  const incomplete = needsProfileSetup(profile);
  return (
    <section
      aria-labelledby="profile-completeness-title"
      className="surface-card mb-6 flex flex-col gap-4 rounded-3xl border border-border bg-surface p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="profile-completeness-title" className="text-lg font-semibold">
          {t.completeness}
        </h2>
        <span className="text-sm font-semibold" dir="ltr">
          {percent}%
        </span>
      </div>
      <progress
        aria-label={t.completeness}
        max={100}
        value={percent}
        className="profile-completion block h-2 w-full"
      />
      <p className="text-sm leading-relaxed text-foreground/70">
        {missing.length ? t.advice : t.complete}
      </p>
      {incomplete ? (
        <Button asChild className="self-start">
          <Link href={edit}>{t.continue}</Link>
        </Button>
      ) : (
        missing.length > 0 && (
          <ul className="flex flex-wrap gap-x-5 gap-y-3 text-sm">
            {missing.map((key) => (
              <li key={key}>
                <Link
                  href={`${edit}#${anchors[key]}`}
                  className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
                >
                  {t.sections[key]}
                </Link>
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  );
}
