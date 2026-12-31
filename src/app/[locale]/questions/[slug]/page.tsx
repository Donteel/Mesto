import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { publicMetadata } from "@/features/seo/metadata";
import { searchTitle } from "@/features/seo/title";
import { questionStructuredData } from "@/features/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { publicImagePath } from "@/features/profiles/public-data";
import { avatarAlt } from "@/features/seo/image-alt";
import { withThumbWidth } from "@/features/uploads/thumb-width";
import { initials } from "@/features/catalog/presentation";
import { summary } from "@/features/profiles/presentation";
import {
  readAnswers,
  readMastersFor,
  readOwnAnswer,
  readQuestion,
  readQuestionLabels,
  readRelated,
  readTopicPair,
} from "@/features/questions/data";
import { questionMessages } from "@/features/questions/messages";
import { AnswerText, plainAnswer } from "@/features/questions/answer-text";
import { AnswerForm } from "@/features/questions/forms";
import { TeamAvatar } from "@/features/questions/team-avatar";
import { isAdmin } from "@/features/admin/access";
import type { Section } from "@/features/questions/schema";

type Props = { params: Promise<{ locale: string; slug: string }> };

// A question lives in one language. Another language opens its translation or the list.
async function load(locale: Locale, slug: string) {
  const question = await readQuestion(slug);
  if (!question) notFound();
  if (question.locale !== locale) {
    const pair = question.topic
      ? await readTopicPair(question.topic, locale)
      : null;
    if (pair) permanentRedirect(`/${locale}/questions/${pair}`);
    redirect(`/${locale}/questions`);
  }
  return question;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const question = await load(locale, slug);
  const origin = siteOrigin();
  const answers = await readAnswers(question.id);
  const first = answers[0]?.body;
  const base = publicMetadata(
    origin,
    locale,
    `/questions/${slug}`,
    `${question.title} · Mesto`,
    summary(first ? plainAnswer(first) : question.body || question.title),
  );
  const other: Locale = locale === "ru" ? "he" : "ru";
  const pair = question.topic
    ? await readTopicPair(question.topic, other)
    : null;
  const own = `${origin}/${locale}/questions/${slug}`;
  const languages: Record<string, string> = { [locale]: own };
  if (pair) languages[other] = `${origin}/${other}/questions/${pair}`;
  languages["x-default"] = languages.ru ?? own;
  return {
    ...base,
    title: searchTitle(`${question.title} · Mesto`, question.title),
    alternates: { canonical: own, languages },
    openGraph: { ...base.openGraph, type: "article", url: own },
    // A question without answers is not useful in search yet.
    ...(answers.length ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function QuestionPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const t = questionMessages[locale];
  const question = await load(locale, slug);
  const section = (question.section as Section) ?? "other";
  const [answers, labels, related] = await Promise.all([
    readAnswers(question.id),
    readQuestionLabels(locale),
    readRelated(locale, question),
  ]);
  const category = labels.categories.find(
    (row) => row.code === question.category_code,
  );
  const city =
    labels.cities.find((row) => row.code === question.city_code) ?? null;
  const masters = category
    ? await readMastersFor(category.code, city?.code ?? null)
    : { masters: [], count: 0 };
  const catalogHref = `/${locale}?${new URLSearchParams({
    view: "catalog",
    ...(category ? { category: category.code } : {}),
    city: city?.code ?? "",
  })}#catalog`;

  // Who is reading: decides what the answer box shows. An administrator
  // answers as the Mesto team; any other account answers once per question
  // (as the master when it has a visible page, otherwise as a user).
  let viewer: "guest" | "member" | "team" = "guest";
  let ownStatus: string | null = null;
  try {
    const client = await createClient(locale);
    const {
      data: { user },
    } = await client.auth.getUser();
    if (user && !user.is_anonymous) {
      viewer = (await isAdmin(client, user.id)) ? "team" : "member";
      if (viewer === "member")
        ownStatus = await readOwnAnswer(client, question.id, user.id);
    }
  } catch {
    /* The page stays readable when sign-in is unavailable. */
  }

  const origin = siteOrigin();
  const date = (value: string | null) =>
    value
      ? new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "ru-RU", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Asia/Jerusalem",
        }).format(new Date(value))
      : "";
  const categoryName = (code: string | null) =>
    labels.categories.find((row) => row.code === code)?.label ?? null;
  const cityName = (code: string | null) =>
    labels.cities.find((row) => row.code === code)?.label ?? null;

  return (
    <div className="mx-auto max-w-6xl py-8 sm:py-12">
      {answers.length > 0 && (
        <JsonLd
          data={questionStructuredData(
            origin,
            locale,
            question,
            answers.map((row) => ({
              id: row.id,
              text: plainAnswer(row.body),
              published_at: row.published_at,
              author:
                row.author_kind === "team"
                  ? { name: "Mesto", organization: true }
                  : row.author_kind === "user"
                    ? { name: row.user_name || t.userName, organization: false }
                    : {
                        name: row.master_name ?? "",
                        url: `${origin}/${locale}/p/${row.master_slug}`,
                        organization: false,
                      },
            })),
            [
              { name: t.home, path: `/${locale}` },
              { name: t.title, path: `/${locale}/questions` },
              { name: question.title, path: `/${locale}/questions/${slug}` },
            ],
          )}
        />
      )}
      <nav
        aria-label={t.title}
        className="mb-4 flex flex-wrap gap-1.5 text-sm text-foreground/65"
      >
        <Link href={`/${locale}`} className="hover:underline">
          {t.home}
        </Link>
        <span aria-hidden="true">›</span>
        <Link href={`/${locale}/questions`} className="hover:underline">
          {t.title}
        </Link>
        <span aria-hidden="true">›</span>
        <Link
          href={`/${locale}/questions?section=${section}`}
          className="hover:underline"
        >
          {t.sections[section] ?? t.sections.other}
        </Link>
      </nav>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:gap-8">
        <div className="min-w-0 space-y-5">
          <article className="surface-card rounded-[1.5rem] border border-border bg-surface p-5 sm:p-7">
            <h1
              dir="auto"
              className="wrap-anywhere text-3xl font-semibold leading-tight tracking-tight sm:text-4xl"
            >
              {question.title}
            </h1>
            <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-foreground/65">
              {question.asked_by_team ? (
                <>
                  <TeamAvatar size="sm" />
                  <span className="font-semibold text-foreground">
                    {t.teamName}
                  </span>
                  <span className="rounded-full bg-emerald-600/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    ✓ {t.teamMark}
                  </span>
                </>
              ) : (
                <>
                  <span
                    aria-hidden="true"
                    className="flex size-8 items-center justify-center rounded-full bg-muted font-semibold"
                  >
                    ?
                  </span>
                  <span>{t.askedBy}</span>
                </>
              )}
              {question.published_at && (
                <span>· {date(question.published_at)}</span>
              )}
              {category && (
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {category.label}
                </span>
              )}
              {city && <span>{city.label}</span>}
            </p>
            {question.body && (
              <p
                dir="auto"
                className="wrap-anywhere mt-4 whitespace-pre-line leading-relaxed"
              >
                {question.body}
              </p>
            )}
            <p className="mt-4 text-sm text-foreground/65">
              {answers.length ? t.answers(answers.length) : t.noAnswers}
            </p>
          </article>

          {answers.map((row) => {
            const team = row.author_kind === "team";
            const user = row.author_kind === "user";
            const userName = row.user_name || t.userName;
            const profileHref = `/${locale}/p/${row.master_slug}`;
            return (
              <article
                key={row.id}
                id={`answer-${row.id}`}
                className="surface-card rounded-[1.5rem] border border-border bg-surface p-5 sm:p-7"
              >
                <header className="mb-4 flex flex-wrap items-center gap-3">
                  {team ? (
                    <TeamAvatar />
                  ) : user ? (
                    <span
                      aria-hidden="true"
                      className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted font-semibold"
                    >
                      {initials(userName)}
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="catalog-avatar relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold"
                      style={
                        {
                          "--tone": row.master_tone ?? "#6b7f99",
                        } as CSSProperties
                      }
                    >
                      {row.master_avatar ? (
                        <Image
                          src={withThumbWidth(
                            publicImagePath(row.master_avatar),
                            192,
                          )}
                          alt={avatarAlt(locale, row.master_name ?? "")}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        initials(row.master_name ?? "")
                      )}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {team ? (
                        t.teamName
                      ) : user ? (
                        <bdi>{userName}</bdi>
                      ) : (
                        <Link href={profileHref} className="hover:underline">
                          <bdi>{row.master_name}</bdi>
                        </Link>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${team ? "bg-emerald-600/10 text-emerald-700 dark:text-emerald-300" : "bg-muted text-primary"}`}
                      >
                        {team
                          ? `✓ ${t.teamBadge}`
                          : user
                            ? t.userBadge
                            : t.masterBadge}
                      </span>
                    </p>
                    {!user && (
                      <p className="text-sm text-foreground/65">
                        {team
                          ? t.teamRole
                          : [
                              categoryName(row.master_category),
                              cityName(row.master_city),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                      </p>
                    )}
                  </div>
                  {!team && !user && (
                    <Link
                      href={profileHref}
                      className="text-sm font-semibold text-primary"
                    >
                      {t.profile} {locale === "he" ? "←" : "→"}
                    </Link>
                  )}
                </header>
                <div dir="auto">
                  <AnswerText text={row.body} />
                </div>
              </article>
            );
          })}

          <section
            id="your-answer"
            className="surface-card scroll-mt-24 rounded-[1.5rem] border border-border bg-surface p-5 sm:p-7"
          >
            <h2 className="mb-3 text-lg font-semibold">{t.yourAnswer}</h2>
            {!answers.length && <p className="mb-3 text-sm">{t.waiting}</p>}
            <p className="mb-4 rounded-xl bg-muted p-3 text-sm text-foreground/75">
              {viewer === "team" ? t.teamAnswerHint : t.answerRules}
            </p>
            {viewer === "team" && (
              <AnswerForm
                locale={locale}
                slug={slug}
                questionId={question.id}
                again
              />
            )}
            {viewer === "guest" && (
              <Link
                href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/questions/${slug}`)}`}
                className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-medium text-primary-foreground"
              >
                {t.signIn}
              </Link>
            )}
            {viewer === "member" &&
              (ownStatus === "pending" ? (
                // Answers sent before instant publishing may still wait.
                <p className="text-sm font-medium">{t.ownPending}</p>
              ) : ownStatus === "published" ? null : (
                <AnswerForm
                  locale={locale}
                  slug={slug}
                  questionId={question.id}
                />
              ))}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-[1.5rem] bg-primary p-6 text-primary-foreground">
            <h2 className="text-xl font-semibold">
              {category
                ? t.ctaTitle(category.label, city?.label ?? null)
                : t.ctaFallback}
            </h2>
            <p className="mt-2 text-sm opacity-90">
              {t.ctaMasters(masters.count)}
            </p>
            {masters.masters.length > 0 && (
              <ul className="mt-4 space-y-2">
                {masters.masters.map((master) => (
                  <li key={master.slug}>
                    <Link
                      href={`/${locale}/p/${master.slug}`}
                      className="flex items-center gap-3 rounded-xl bg-primary-foreground/12 px-3 py-2 text-sm hover:bg-primary-foreground/20"
                    >
                      <span
                        aria-hidden="true"
                        className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-foreground/25 font-semibold"
                      >
                        {master.avatar_asset_id ? (
                          <Image
                            src={withThumbWidth(
                              publicImagePath(master.avatar_asset_id),
                              192,
                            )}
                            alt={avatarAlt(locale, master.display_name)}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        ) : (
                          initials(master.display_name)
                        )}
                      </span>
                      <bdi className="truncate">{master.display_name}</bdi>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link
              href={catalogHref}
              className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-surface px-5 font-medium text-primary"
            >
              {t.ctaButton} {locale === "he" ? "←" : "→"}
            </Link>
          </section>
          {related.length > 0 && (
            <section className="rounded-[1.5rem] border border-border bg-surface p-6">
              <h2 className="mb-2 text-lg font-semibold">{t.related}</h2>
              <ul className="divide-y divide-border">
                {related.map((row) => (
                  <li key={row.slug}>
                    <Link
                      href={`/${locale}/questions/${row.slug}`}
                      dir="auto"
                      className="block py-3 hover:text-primary"
                    >
                      {row.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="space-y-3 rounded-[1.5rem] border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold">{t.notFound}</h2>
            <p className="text-sm text-foreground/70">{t.notFoundHint}</p>
            <Link
              href={`/${locale}/questions/ask`}
              className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 font-medium"
            >
              {t.ask}
            </Link>
            <Link
              href={`/${locale}/questions/rules`}
              className="block text-sm text-foreground/70 underline"
            >
              {t.rules}
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
