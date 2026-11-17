import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export const authenticated = cache(async () => {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )
    return false;
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  return Boolean(user && !user.is_anonymous);
});
