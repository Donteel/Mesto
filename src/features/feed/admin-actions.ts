"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isLocale, type Locale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";

const target = z.object({ id: z.uuid() });
const hideSchema = target.extend({ reason: z.string().trim().min(3).max(300) });

function refresh() {
  for (const language of ["ru", "he"]) {
    revalidatePath(`/${language}/admin/feed`);
    revalidatePath(`/${language}/feed`);
  }
}

async function run(
  locale: Locale,
  call: (
    client: Awaited<ReturnType<typeof requireStaff>>["client"],
  ) => PromiseLike<{ error: unknown }>,
) {
  if (!isLocale(locale)) return;
  const { client } = await requireStaff(locale, "feed.moderate");
  const result = await call(client);
  if (result.error) throw new Error("Feed moderation failed");
  refresh();
}

/** Hides a post; the master gets the reason in the «Команда Mesto» chat. */
export async function hidePost(locale: Locale, form: FormData) {
  const parsed = hideSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  await run(locale, (client) =>
    client.rpc("admin_hide_feed_post", {
      target_post: parsed.data.id,
      reason: parsed.data.reason,
    }),
  );
}

export async function restorePost(locale: Locale, form: FormData) {
  const parsed = target.safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  await run(locale, (client) =>
    client.rpc("admin_restore_feed_post", { target_post: parsed.data.id }),
  );
}

export async function dismissReports(locale: Locale, form: FormData) {
  const parsed = target.safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  await run(locale, (client) =>
    client.rpc("admin_dismiss_feed_reports", { target_post: parsed.data.id }),
  );
}

export async function deletePost(locale: Locale, form: FormData) {
  const parsed = target.safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  await run(locale, (client) =>
    client.rpc("delete_feed_post", { target_post: parsed.data.id }),
  );
}
