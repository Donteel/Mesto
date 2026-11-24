import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

// Run from the application's environment (manually or by the deployment scheduler).
// Claims are service-only and prevent any concurrent editor from reattaching files.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key?.startsWith("sb_secret_"))
  throw new Error("News image cleanup requires the server environment");
const service = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
let removed = 0;
for (let batch = 0; batch < 20; batch++) {
  const claimed = await service.rpc("claim_news_asset_cleanup", {});
  if (claimed.error) throw new Error("Unable to claim unused news images");
  if (!claimed.data.length) break;
  let progress = 0;
  for (const asset of claimed.data) {
    const result = await service.storage
      .from("news-images")
      .remove([asset.object_path]);
    if (result.error) continue;
    const deleted = await service
      .from("news_assets")
      .delete()
      .eq("id", asset.id)
      .eq("status", "deleting")
      .select("id");
    if (!deleted.error && deleted.data?.length) {
      progress++;
      removed++;
    }
  }
  if (!progress)
    throw new Error(
      "News image cleanup could not remove claimed files; retry later",
    );
}
console.log(`Removed ${removed} unused news images.`);
