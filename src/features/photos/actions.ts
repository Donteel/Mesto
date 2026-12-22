"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
import { MAX_ALBUM_TITLE, MAX_CAPTION } from "./schema";

export type PhotoResult =
  | { ok: true; id?: string }
  | { ok: false; error: "invalid" | "limit" | "missing" | "unavailable" };

const failure = (code?: string): PhotoResult => ({
  ok: false,
  error:
    code === "22023"
      ? "invalid"
      : code === "23514"
        ? "limit"
        : code === "P0002"
          ? "missing"
          : "unavailable",
});
const invalid: PhotoResult = { ok: false, error: "invalid" };
const titleSchema = z.string().trim().min(1).max(MAX_ALBUM_TITLE);
const captionSchema = z.string().trim().max(MAX_CAPTION);

type Client = Awaited<ReturnType<typeof requireUser>>["client"];

async function change(
  locale: Locale,
  run: (
    client: Client,
  ) => PromiseLike<{ data: unknown; error: { code: string } | null }>,
): Promise<PhotoResult> {
  if (!isLocale(locale)) return invalid;
  const { client } = await requireUser(locale);
  try {
    const result = await run(client);
    if (result.error) return failure(result.error.code);
    revalidatePath(`/${locale}/dashboard`);
    return {
      ok: true,
      id: typeof result.data === "string" ? result.data : undefined,
    };
  } catch {
    return failure();
  }
}

/** Creates an album, or renames the given one. Returns its id. */
export async function saveAlbum(
  locale: Locale,
  title: string,
  album?: string,
): Promise<PhotoResult> {
  const name = titleSchema.safeParse(title);
  const id = z.uuid().optional().safeParse(album);
  if (!name.success || !id.success) return invalid;
  return change(locale, (client) =>
    client.rpc("save_photo_album", {
      album_title: name.data,
      target_album: id.data,
    }),
  );
}

/** Deletes an album; its photos stay on the page. */
export async function deleteAlbum(
  locale: Locale,
  album: string,
): Promise<PhotoResult> {
  if (!z.uuid().safeParse(album).success) return invalid;
  return change(locale, (client) =>
    client.rpc("delete_photo_album", { target_album: album }),
  );
}

export async function movePhoto(
  locale: Locale,
  photo: string,
  album: string | null,
): Promise<PhotoResult> {
  if (
    !z.uuid().safeParse(photo).success ||
    !z.uuid().nullable().safeParse(album).success
  )
    return invalid;
  return change(locale, (client) =>
    client.rpc("move_photo", {
      target_asset: photo,
      target_album: album ?? undefined,
    }),
  );
}

/** Caption or removal of a photo that belongs to one of the owner's posts. */
export async function changeWallPhoto(
  locale: Locale,
  photo: string,
  edit: { caption: string } | { remove: true },
): Promise<PhotoResult> {
  const remove = "remove" in edit;
  const caption = captionSchema.safeParse(remove ? "" : edit.caption);
  if (!z.uuid().safeParse(photo).success || !caption.success) return invalid;
  return change(locale, (client) =>
    client.rpc("change_wall_photo", {
      target_media: photo,
      new_caption: caption.data,
      remove_photo: remove,
    }),
  );
}
