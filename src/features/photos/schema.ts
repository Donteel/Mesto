import { z } from "zod";
import { postMediaPath } from "@/features/feed/schema";
import { workMediaPath, type WorkItem } from "@/features/works/schema";

export const MAX_ALBUMS = 30;
export const MAX_ALBUM_TITLE = 60;
export const MAX_CAPTION = 200;
/** The automatic album with the photos of the master's posts. */
export const WALL_ALBUM = "wall";

export type PhotoAlbum = { id: string; title: string; photos: string[] };
export type PhotoCollections = { albums: PhotoAlbum[]; wall: WorkItem[] };
export const noPhotos: PhotoCollections = { albums: [], wall: [] };

const collectionsSchema = z.object({
  albums: z.array(
    z.object({ id: z.uuid(), title: z.string(), photos: z.array(z.uuid()) }),
  ),
  wall: z.array(
    z.object({
      id: z.uuid(),
      caption: z.string(),
      width: z.number(),
      height: z.number(),
    }),
  ),
});

/** Reads the answer of the photo functions of the database. */
export function parseCollections(value: unknown): PhotoCollections {
  const parsed = collectionsSchema.safeParse(value);
  if (!parsed.success) return noPhotos;
  return {
    albums: parsed.data.albums,
    wall: parsed.data.wall.map((photo) => ({
      assetId: photo.id,
      caption: photo.caption,
      kind: "image",
      width: photo.width,
      height: photo.height,
      duration: null,
      source: WALL_ALBUM,
    })),
  };
}

/** Photos of an album in the page's own order; unknown ids are left out. */
export function albumItems(album: PhotoAlbum, items: WorkItem[]) {
  const ids = new Set(album.photos);
  return items.filter((item) => ids.has(item.assetId));
}

export const photoPath = (item: WorkItem, poster = false) =>
  item.source === WALL_ALBUM
    ? postMediaPath(item.assetId)
    : workMediaPath(item.assetId, poster);

/** Link that opens one photo on the master's public page. */
export function photoShareUrl(pageUrl: string, item: WorkItem) {
  const url = new URL(pageUrl);
  url.searchParams.set("tab", "works");
  if (item.source === WALL_ALBUM) url.searchParams.set("album", WALL_ALBUM);
  url.searchParams.set("photo", item.assetId);
  return url.toString();
}
