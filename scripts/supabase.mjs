import { runSupabase } from "./local-supabase.mjs";

try {
  runSupabase(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
