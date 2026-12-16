"use server";
import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";
import {
  assignSchema,
  saveLinkSchema,
  unlinkSchema,
  type AssignState,
  type LinkFormState,
} from "./schema";

const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
const randomCode = () =>
  Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join(
    "",
  );

function refresh(linkId?: string) {
  for (const language of ["ru", "he"]) {
    revalidatePath(`/${language}/admin/links`);
    if (linkId) revalidatePath(`/${language}/admin/links/${linkId}`);
  }
}

/** Create a link (then open it) or change its name, note, address or state. */
export async function saveReferralLink(
  locale: Locale,
  _previous: LinkFormState,
  form: FormData,
): Promise<LinkFormState> {
  if (!isLocale(locale)) return { status: "error", error: "invalid" };
  const { client } = await requireAdmin(locale);
  const parsed = saveLinkSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", error: "invalid" };
  const { linkId, name, note, code } = parsed.data;
  let saved: string | null = null;
  try {
    // A generated address is retried if it happens to be taken.
    for (let attempt = 0; attempt < (code ? 1 : 4) && !saved; attempt++) {
      const result = await client.rpc("admin_save_referral_link", {
        ...(linkId ? { target_link: linkId } : {}),
        link_name: name,
        link_note: note,
        link_code: code ?? randomCode(),
        is_active: linkId ? parsed.data.active === "yes" : true,
      });
      if (!result.error) saved = result.data;
      else if (result.error.code === "P0002")
        return { status: "error", error: "missing" };
      else if (result.error.code !== "23505" || code)
        return {
          status: "error",
          error: result.error.code === "23505" ? "codeTaken" : "unavailable",
        };
    }
  } catch {
    return { status: "error", error: "unavailable" };
  }
  if (!saved) return { status: "error", error: "unavailable" };
  refresh(saved);
  if (!linkId) redirect(`/${locale}/admin/links/${saved}`);
  return { status: "saved" };
}

export async function assignReferralAccount(
  locale: Locale,
  _previous: AssignState,
  form: FormData,
): Promise<AssignState> {
  if (!isLocale(locale)) return { status: "error", error: "invalid" };
  const { client } = await requireAdmin(locale);
  const parsed = assignSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", error: "invalid" };
  try {
    const result = await client.rpc("admin_assign_referral", {
      account_email: parsed.data.email,
      target_link: parsed.data.linkId,
    });
    if (result.error)
      return {
        status: "error",
        error:
          result.error.code === "P0002"
            ? result.error.message.includes("Account")
              ? "accountMissing"
              : "missing"
            : "unavailable",
      };
  } catch {
    return { status: "error", error: "unavailable" };
  }
  refresh(parsed.data.linkId);
  return { status: "assigned" };
}

export async function unlinkReferralAccount(locale: Locale, form: FormData) {
  if (!isLocale(locale)) return;
  const { client } = await requireAdmin(locale);
  const parsed = unlinkSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return;
  try {
    await client.rpc("admin_unassign_referral", {
      target_user: parsed.data.userId,
    });
  } catch {
    // The list simply stays as it was.
  }
  refresh(parsed.data.linkId);
}
