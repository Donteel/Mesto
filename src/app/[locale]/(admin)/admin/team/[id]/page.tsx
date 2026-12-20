import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { randomUUID } from "node:crypto";
import { isLocale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";
import { teamAdminMessages } from "@/features/team-chat/messages";
import { replyAsTeam } from "@/features/team-chat/actions";
import { teamCardSchema } from "@/features/messages/team";
import { TeamCardView } from "@/features/messages/team-card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

export default async function AdminTeamThreadPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { error } = await searchParams;
  const { client } = await requireAdmin(locale);
  const t = teamAdminMessages[locale];
  const thread = await client
    .from("chat_threads")
    .select(
      "id,profile_slug,professional_id,professional_name,professional_blocked",
    )
    .eq("id", id)
    .eq("team", true)
    .maybeSingle();
  if (thread.error) throw new Error("Team conversation unavailable");
  if (!thread.data) notFound();
  const rows = await client
    .from("chat_messages")
    .select("id,body,sender_id,created_at,card")
    .eq("thread_id", id)
    .order("id", { ascending: false })
    .limit(100);
  if (rows.error) throw new Error("Team conversation unavailable");
  const messages = rows.data.reverse();
  const last = messages.at(-1);
  if (last)
    await client.rpc("admin_team_mark_read", {
      target_thread: id,
      message_id: last.id,
    });
  const time = new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jerusalem",
  });
  const fromMaster = (sender: string | null) =>
    sender === thread.data!.professional_id;
  return (
    <section className="space-y-6 py-8 sm:py-12">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <Link href={`/${locale}/admin/team`} className="underline">
          {t.back}
        </Link>
        <Link
          href={`/${locale}/p/${thread.data.profile_slug}`}
          target="_blank"
          className="underline"
        >
          {t.page}
        </Link>
      </div>
      <h1 dir="auto" className="text-3xl font-semibold">
        {thread.data.professional_name}
      </h1>
      <ol className="space-y-3">
        {messages.map((message) => {
          const card = teamCardSchema.safeParse(message.card).data;
          const master = fromMaster(message.sender_id);
          return (
            <li
              key={message.id}
              className={`max-w-xl rounded-2xl border border-border p-4 ${master ? "ms-auto bg-primary/10" : "bg-surface"}`}
            >
              <p className="mb-2 text-xs font-semibold text-foreground/70">
                {master
                  ? `${t.master}: ${thread.data!.professional_name}`
                  : t.team}{" "}
                · {time.format(new Date(message.created_at))}
              </p>
              {card ? (
                <TeamCardView card={card} locale={locale} />
              ) : (
                <p dir="auto" className="whitespace-pre-wrap">
                  {message.body}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {thread.data.professional_blocked ? (
        <p role="status">{t.blocked}</p>
      ) : (
        <form
          action={replyAsTeam.bind(null, locale)}
          className="max-w-xl space-y-3"
        >
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error === "blocked" ? t.blocked : t.failed}
            </p>
          )}
          <input type="hidden" name="thread" value={id} />
          <input type="hidden" name="nonce" value={randomUUID()} />
          <label className="grid gap-2 text-sm font-medium">
            {t.reply}
            <textarea
              name="text"
              required
              maxLength={2000}
              rows={4}
              dir="auto"
              className="rounded-xl border border-border bg-background p-3 text-base font-normal"
            />
          </label>
          <Button type="submit">{t.send}</Button>
        </form>
      )}
    </section>
  );
}
