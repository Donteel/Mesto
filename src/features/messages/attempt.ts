import { z } from "zod";

export const chatAttemptSchema = z.object({
  nonce: z.uuid(),
  text: z.string().max(2000),
  productId: z.uuid().nullable(),
  name: z.string().max(80).nullable(),
});
export type ChatAttempt = z.infer<typeof chatAttemptSchema>;

// Keep the retry identity with its payload when a response may have been lost.
export function prepareChatAttempt(
  previous: ChatAttempt | null,
  payload: { text: string; productId?: string; name?: string },
  freshNonce: string,
): ChatAttempt {
  const next = {
    text: payload.text,
    productId: payload.productId ?? null,
    name: payload.name ?? null,
  };
  return previous &&
    previous.text === next.text &&
    previous.productId === next.productId &&
    previous.name === next.name
    ? previous
    : { ...next, nonce: freshNonce };
}
