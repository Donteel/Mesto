import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { noPhotos, parseCollections, type PhotoCollections } from "./schema";

type Client = SupabaseClient<Database>;

/** Albums and post photos of a visible page. The page works without them. */
export async function readProfilePhotos(
  client: Client,
  slug: string,
): Promise<PhotoCollections> {
  const result = await client.rpc("profile_photos", { target_slug: slug });
  if (result.error) {
    console.error("Unable to load photo albums", result.error.code);
    return noPhotos;
  }
  return parseCollections(result.data);
}

export async function readOwnPhotos(client: Client): Promise<PhotoCollections> {
  const result = await client.rpc("own_photos");
  if (result.error) {
    console.error("Unable to load own photo albums", result.error.code);
    return noPhotos;
  }
  return parseCollections(result.data);
}
