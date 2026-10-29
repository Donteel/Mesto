import { z } from "zod";

const httpUrl = z.url({ protocol: /^https?$/ });

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: httpUrl,
  NEXT_PUBLIC_SUPABASE_URL: httpUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .trim()
    .startsWith("sb_publishable_")
    .min(22),
});

export function parsePublicEnv(input: Record<string, unknown>) {
  const result = publicEnvSchema.safeParse(input);
  if (!result.success) {
    const fields = [
      ...new Set(result.error.issues.map((issue) => issue.path[0])),
    ];
    // Never include input values or the full Zod error: they may contain secrets.
    throw new Error(`Invalid environment variables: ${fields.join(", ")}`);
  }
  return result.data;
}
