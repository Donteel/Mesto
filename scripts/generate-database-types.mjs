import { writeFile } from "node:fs/promises";
import { format } from "prettier";
import { runSupabase } from "./local-supabase.mjs";

try {
  const source = runSupabase(
    ["gen", "types", "typescript", "--local", "--schema", "public"],
    true,
  );
  if (!source.includes("export type Database"))
    throw new Error("Supabase did not return database types");
  await writeFile(
    new URL("../src/types/database.ts", import.meta.url),
    await format(source, { parser: "typescript" }),
  );
  console.log("Generated src/types/database.ts from local Supabase.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
