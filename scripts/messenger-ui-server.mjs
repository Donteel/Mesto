import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";

// Separate output keeps the fixture configuration out of production builds.
const next = "node_modules/next/dist/bin/next";
const originals = await Promise.all(
  ["tsconfig.json", "next-env.d.ts"].map(async (path) => [
    path,
    await readFile(path),
  ]),
);
let exit;
try {
  const build = spawn(process.execPath, [next, "build"], { stdio: "inherit" });
  exit = await new Promise((resolve, reject) => {
    build.on("exit", resolve);
    build.on("error", reject);
  });
} finally {
  // Next adds its custom output types to these files during the test build.
  await Promise.all(
    originals.map(([path, contents]) => writeFile(path, contents)),
  );
}
if (exit !== 0) process.exit(exit ?? 1);
const server = spawn(
  process.execPath,
  [next, "start", "--hostname", "127.0.0.1", "--port", "3105"],
  { stdio: "inherit" },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code ?? 1));
