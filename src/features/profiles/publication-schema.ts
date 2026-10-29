import { z } from "zod";

export const publicationSchema = z.object({
  intent: z.enum(["publish", "unpublish"]),
  revision: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
});
export type PublicationState = {
  status: "idle" | "published" | "unpublished" | "error";
  error?:
    | "invalid"
    | "conflict"
    | "incomplete"
    | "blocked"
    | "unavailable"
    | "saveFirst";
  publishedSlug?: string | null;
  publishedRevision?: number | null;
  slugLocked?: boolean;
};
