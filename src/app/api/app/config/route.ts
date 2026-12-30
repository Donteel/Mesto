import { googleClientId, googleSignInEnabled } from "@/features/auth/providers";
import { CONSENT_VERSION } from "@/features/consent/version";
import { feedEnabled } from "@/features/feed/data";
import { getServerEnv } from "@/lib/env";

// Runtime switches (feed, Google) must reach the phones without a new build.
export const dynamic = "force-dynamic";

/** What the phone app asks at start. Only values every visitor already has. */
export function GET() {
  const env = getServerEnv();
  return Response.json(
    {
      supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
      supabaseKey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      feed: feedEnabled(),
      googleClientId: googleSignInEnabled() ? (googleClientId() ?? null) : null,
      consentVersion: CONSENT_VERSION,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
