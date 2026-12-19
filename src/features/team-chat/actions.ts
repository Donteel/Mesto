"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isLocale, type Locale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";

const replySchema = z.object({
  thread: z.uuid(),
  nonce: z.uuid(),
  text: z.string().trim().min(1).max(2000),
});

/** An administrator answers a master as «Команда Mesto». */
export async function replyAsTeam(locale: Locale, form: FormData) {
  if (!isLocale(locale)) return;
  const { client } = await requireAdmin(locale);
  const parsed = replySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  const { error } = await client.rpc("admin_team_reply", {
    target_thread: parsed.data.thread,
    message_body: parsed.data.text,
    request_nonce: parsed.data.nonce,
  });
  const path = `/${locale}/admin/team/${parsed.data.thread}`;
  revalidatePath(path);
  redirect(
    error
      ? `${path}?error=${error.code === "42501" ? "blocked" : "failed"}`
      : path,
  );
}
