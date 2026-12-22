import { z } from "zod";
import { slugPattern } from "@/features/profiles/slug";
import type { PaletteId } from "@/features/appearance/palettes";
// Order is the order of the swatches in dialog settings.
export const chatBackgrounds = [
  "none",
  "gradient",
  "dots",
  "lines",
  "grid",
  "waves",
] as const;
export type ChatBackground = (typeof chatBackgrounds)[number];
export function chatBackground(value: unknown): ChatBackground {
  return chatBackgrounds.includes(value as ChatBackground)
    ? (value as ChatBackground)
    : "none";
}
export const contactSlug = z.string().min(3).max(60).regex(slugPattern);
export const startMessageSchema = z
  .object({
    profile: contactSlug,
    name: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .refine((value) =>
        Array.from(value).every(
          (character) =>
            character.charCodeAt(0) >= 32 && character.charCodeAt(0) !== 127,
        ),
      ),
    text: z.string().trim().min(1).max(2000),
    nonce: z.uuid(),
    productId: z.uuid().optional(),
  })
  .strict();
export const chatActionSchema = z.discriminatedUnion("intent", [
  z
    .object({
      intent: z.literal("send"),
      text: z.string().trim().min(1).max(2000),
      nonce: z.uuid(),
      productId: z.uuid().optional(),
    })
    .strict(),
  z
    .object({
      intent: z.literal("read"),
      messageId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    })
    .strict(),
  z.object({ intent: z.literal("block"), blocked: z.boolean() }).strict(),
  z
    .object({
      intent: z.literal("background"),
      background: z.enum(chatBackgrounds),
    })
    .strict(),
]);
export type ChatThread = {
  id: string;
  label: string;
  profileSlug: string;
  isProfessional: boolean;
  blockedByMe: boolean;
  blockedByOther: boolean;
  otherReadId?: number;
  avatarAssetId?: string | null;
  avatarUrl?: string | null;
  /** The site's own «Команда Mesto» conversation. */
  team?: boolean;
  /** The other person deleted their account; history stays, sending is closed. */
  peerDeleted?: boolean;
  /** This viewer's own background for the conversation. */
  background?: ChatBackground;
  /** Palette of the master's page the conversation belongs to. */
  palette?: PaletteId | null;
};
export type ChatMessage = {
  id: number;
  text: string;
  mine: boolean;
  createdAt: string;
  product?: import("@/features/products/schema").ProductAttachment | null;
  card?: import("./team").TeamCard | null;
};
export type ThreadSummary = {
  id: string;
  label: string;
  is_professional: boolean;
  blocked_by_me: boolean;
  blocked_by_other: boolean;
  last_body: string | null;
  updated_at: string;
  unread_count: number;
  avatar_asset_id?: string | null;
  avatar_url?: string | null;
  team?: boolean;
  /** Card of the latest team message, so the list can show it localized. */
  team_card?: import("./team").TeamCard | null;
  peer_deleted?: boolean;
};
