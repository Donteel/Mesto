// A client account and one post for the phone tests. Local database only.
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (url !== "http://127.0.0.1:54321")
  throw new Error("Phone test data may only go to the local test database");
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, process.env.SUPABASE_SECRET_KEY, options);
const check = ({ data, error }) => {
  if (error) throw error;
  return data;
};

check(
  await service.auth.admin.createUser({
    email: "phone@mesto.test",
    password: "phone-test-password",
    email_confirm: true,
  }),
);

const password = "phone-master-password";
const profile = check(
  await service
    .from("profiles")
    .select("owner_id")
    .eq("slug", "demo-anna-beauty")
    .single(),
);
check(await service.auth.admin.updateUserById(profile.owner_id, { password }));
const master = createClient(
  url,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  options,
);
check(
  await master.auth.signInWithPassword({
    email: "demo-anna-beauty@mesto.test",
    password,
  }),
);
check(
  await master.rpc("create_feed_post", {
    post_kind: "news",
    post_lang: "ru",
    post_body: "Запись на следующую неделю открыта.",
    media_ids: [],
    until_date: null,
    price_agorot: null,
    request_nonce: randomUUID(),
  }),
);
console.log("Phone test data is ready.");
