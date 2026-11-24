import { z } from "zod";

export const identityNameSchema = z
  .string()
  .trim()
  .max(80)
  .refine((value) => !/[\u0000-\u001f\u007f-\u009f]/u.test(value));
export const identityRevisionSchema = z
  .number()
  .int()
  .min(0)
  .max(Number.MAX_SAFE_INTEGER);
export const identityMutationSchema = z
  .object({
    revision: identityRevisionSchema,
    displayName: identityNameSchema.optional(),
    removeAvatar: z.literal(true).optional(),
  })
  .strict()
  .refine(
    (value) => value.displayName !== undefined || value.removeAvatar === true,
  );

export type AccountIdentity = {
  displayName: string;
  avatarUrl: string | null;
  revision: number;
};
