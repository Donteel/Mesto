import { appendFile, readFile, writeFile } from "node:fs/promises";
import { runSupabase } from "./local-supabase.mjs";

try {
  const text = runSupabase(["status", "--output", "json"], true);
  const status = (text.match(/\{[^{}]*\}/g) ?? [])
    .map((value) => JSON.parse(value))
    .find((value) => value.API_URL && value.PUBLISHABLE_KEY);
  if (!status) throw new Error("Local Supabase status is unavailable");
  if (
    status.API_URL !== "http://127.0.0.1:54321" ||
    !status.PUBLISHABLE_KEY?.startsWith("sb_publishable_")
  )
    throw new Error("Unexpected local Supabase configuration");
  const uploads = process.argv.includes("--uploads");
  if (uploads && !status.SECRET_KEY?.startsWith("sb_secret_"))
    throw new Error("Local Storage secret is unavailable");
  const target = new URL("../.env.local", import.meta.url);
  const secretLine = uploads
    ? `SUPABASE_SECRET_KEY=${status.SECRET_KEY}\n`
    : "";
  const content = `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3000\nNEXT_PUBLIC_SUPABASE_URL=${status.API_URL}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${status.PUBLISHABLE_KEY}\n${secretLine}`;
  try {
    await writeFile(target, content, { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST" || !uploads) throw error;
    const existing = await readFile(target, "utf8");
    if (
      !/^NEXT_PUBLIC_SUPABASE_URL=http:\/\/127\.0\.0\.1:54321\s*$/m.test(
        existing,
      )
    )
      throw new Error(
        "Only local Supabase env files can be extended automatically",
      );
    if (!/^SUPABASE_SECRET_KEY=.+$/m.test(existing))
      await appendFile(target, `\n${secretLine}`);
  }
  console.log(
    uploads
      ? "Local server-only Storage key configured in ignored .env.local."
      : "Created ignored .env.local with local URL and publishable key only.",
  );
} catch (error) {
  console.error(
    error.code === "EEXIST"
      ? ".env.local already exists; it was not overwritten."
      : error.message,
  );
  process.exitCode = 1;
}
