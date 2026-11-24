import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { isolatedTestEnvironment } from "./test-environment.ts";

// Never start an old build: NEXT_PUBLIC_* values are frozen at build time.
const env = { ...process.env, ...isolatedTestEnvironment(process.env) };
const next = "node_modules/next/dist/bin/next";
const originals = await Promise.all(
  ["tsconfig.json", "next-env.d.ts"].map(async (path) => [
    path,
    await readFile(path).catch((error) => {
      if (error.code === "ENOENT" && path === "next-env.d.ts") return undefined;
      throw error;
    }),
  ]),
);
let child;
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child?.kill(signal));
let exit;
try {
  child = spawn(process.execPath, [next, "build"], { env, stdio: "inherit" });
  exit = await new Promise((resolve, reject) => {
    child.on("exit", resolve);
    child.on("error", reject);
  });
} finally {
  await Promise.all(
    originals
      .filter(([, contents]) => contents !== undefined)
      .map(([path, contents]) => writeFile(path, contents)),
  );
}
if (exit !== 0) process.exit(exit ?? 1);
child = spawn(
  process.execPath,
  [next, "start", "--hostname", "127.0.0.1", "--port", "3000"],
  {
    env,
    stdio: "inherit",
  },
);
child.on("error", () => process.exit(1));
child.on("exit", (code) => process.exit(code ?? 1));
