import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { actForOwner } from "@/features/profiles/editor-access";
import { readEditor } from "@/features/profiles/data";
import { ProfileEditor } from "@/features/profiles/editor";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

export default async function AdminProfileEditPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !z.uuid().safeParse(id).success) notFound();
  const { client, user } = await requireStaff(locale, "profiles.edit");
  const profile = await client
    .from("profiles")
    .select("owner_id")
    .eq("id", id)
    .maybeSingle();
  if (profile.error) throw new Error("Unable to load profile");
  if (!profile.data) notFound();
  const editor = await actForOwner(client, user, profile.data.owner_id, locale);
  if (!editor) notFound();
  const data = await readEditor(editor.client, editor.ownerId, locale);
  return (
    <div className="pt-6 sm:pt-8">
      <ProfileEditor
        key={editor.ownerId}
        ownerId={editor.ownerId}
        editOwner={editor.ownerId}
        locale={locale}
        {...data}
      />
    </div>
  );
}
