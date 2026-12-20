import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { readNewsDraft, readNewsAssets } from "@/features/news/data";
import { NewsEditor } from "@/features/news/editor";
import { newsMessages } from "@/features/news/messages";
import { newsIdSchema } from "@/features/news/schema";
export const metadata: Metadata = {
  title: "Mesto · Edit News",
  robots: { index: false, follow: false },
};
export default async function EditNews({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{
    saved?: string;
    published?: string;
    unpublished?: string;
  }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const { client } = await requireStaff(locale, "news.edit");
  if (!newsIdSchema.safeParse(id).success) notFound();
  const post = await readNewsDraft(client, id);
  if (!post) notFound();
  const assets = await readNewsAssets(client, id);
  const t = newsMessages[locale];
  const query = await searchParams;
  const notice =
    query.published === "1"
      ? t.published
      : query.unpublished === "1"
        ? t.unpublished
        : query.saved === "1"
          ? t.saved
          : null;
  return (
    <section className="mx-auto max-w-3xl space-y-6 py-10 sm:py-16">
      <Link href={`/${locale}/admin/news`} className="text-sm underline">
        {t.manage}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">{t.edit}</h1>
        <span className="rounded-full bg-primary/10 px-3 py-1 text-sm text-primary">
          {post.published_news ? t.published : t.draft}
        </span>
      </div>
      {notice && (
        <p
          id="news-save-feedback"
          role="status"
          className="sticky top-3 z-20 rounded-xl border border-primary/30 bg-surface p-4 text-sm font-medium shadow-md"
        >
          {notice}
        </p>
      )}
      <NewsEditor
        key={post.revision}
        locale={locale}
        id={id}
        revision={post.revision}
        initialTitleRu={post.title}
        initialBodyRu={post.body}
        initialTitleHe={post.title_he}
        initialBodyHe={post.body_he}
        initialDocumentRu={post.document_ru}
        initialDocumentHe={post.document_he}
        initialAssets={assets}
        published={Boolean(post.published_news)}
      />
    </section>
  );
}
