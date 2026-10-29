import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

export function runSupabase(args, capture = false) {
  const require = createRequire(import.meta.url);
  const shim = path.join(
    path.dirname(require.resolve("supabase/package.json")),
    "dist/supabase.js",
  );
  const env = { ...process.env };
  if (process.platform === "win32" && env.LOCALAPPDATA) {
    const bin = path.join(
      env.LOCALAPPDATA,
      "Programs/DockerDesktop/resources/bin",
    );
    if (existsSync(path.join(bin, "docker.exe"))) {
      const pathKeys = Object.keys(env).filter(
        (key) => key.toLowerCase() === "path",
      );
      const currentPath = pathKeys.map((key) => env[key]).find(Boolean) ?? "";
      for (const key of pathKeys) delete env[key];
      env.PATH = `${bin};${currentPath}`;
    }
  }
  const result = spawnSync(process.execPath, [shim, ...args], {
    env,
    encoding: "utf8",
    stdio: capture ? "pipe" : "inherit",
  });
  if (result.error || result.status !== 0)
    throw new Error(
      "Supabase CLI failed; run the command directly to inspect its diagnostics.",
    );
  return result.stdout ?? "";
}
