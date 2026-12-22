"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/config";
import {
  syncPublicRevision,
  type OwnerSnapshot,
} from "@/features/profiles/owner-controls";
import type { WorkItem } from "@/features/works/schema";
import { sendWorkForm } from "@/features/works/upload";
import { changeWallPhoto, movePhoto } from "./actions";
import { photoError, photoMessages } from "./messages";
import { WALL_ALBUM } from "./schema";

/** What the owner's own page needs to add and change photos. */
export type PhotoOwner = OwnerSnapshot & {
  works: number;
  videos: number;
  albums: { id: string; title: string; photos: string[] }[];
};

/**
 * Changes to one photo, made from the owner's page. Each returns an error text
 * or null, and refreshes the page. Photos of the page also change the public
 * copy when the page is visible; photos of posts are public by themselves.
 */
export function usePhotoChanges(locale: Locale, owner?: PhotoOwner) {
  const router = useRouter();
  const t = photoMessages[locale];
  // Two quick changes in a row: the second one must not wait for the refresh.
  const latest = useRef(0);

  async function changeWork(form: FormData, item: WorkItem) {
    if (!owner) return t.failed;
    form.set("assetId", item.assetId);
    form.set("revision", String(Math.max(latest.current, owner.revision)));
    const { status, data } = await sendWorkForm("/api/works", "PATCH", form);
    if (status < 200 || status > 299 || !data.revision)
      return photoError(t, data.error);
    latest.current = data.revision;
    const synced = await syncPublicRevision(
      locale,
      owner,
      "catalog",
      data.revision,
    );
    if (synced === null) return t.notPublic;
    latest.current = synced;
    return null;
  }

  async function run(action: () => Promise<string | null>) {
    try {
      const error = await action();
      router.refresh();
      return error;
    } catch {
      return t.failed;
    }
  }

  return {
    saveCaption: (item: WorkItem, caption: string) =>
      run(async () => {
        if (item.source === WALL_ALBUM) {
          const result = await changeWallPhoto(locale, item.assetId, {
            caption,
          });
          return result.ok ? null : photoError(t, result.error);
        }
        const form = new FormData();
        form.set("intent", "caption");
        form.set("caption", caption);
        return changeWork(form, item);
      }),
    remove: (item: WorkItem) =>
      run(async () => {
        if (item.source === WALL_ALBUM) {
          const result = await changeWallPhoto(locale, item.assetId, {
            remove: true,
          });
          return result.ok ? null : photoError(t, result.error);
        }
        const form = new FormData();
        form.set("intent", "remove");
        return changeWork(form, item);
      }),
    move: (item: WorkItem, album: string | null) =>
      run(async () => {
        const result = await movePhoto(locale, item.assetId, album);
        return result.ok ? null : photoError(t, result.error);
      }),
  };
}
