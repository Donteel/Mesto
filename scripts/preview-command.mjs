import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

// Load the preview environment before spawning Next. Passing Node --env-file
// directly to Next propagates it into worker NODE_OPTIONS, which Node rejects.
process.loadEnvFile(
  fileURLToPath(new URL("../.env.preview.local", import.meta.url)),
);
const [entry, ...args] = process.argv.slice(2);
if (!entry) throw new Error("A Next.js CLI entry is required");
const child = spawn(process.execPath, [entry, ...args], {
  cwd: process.cwd(),
  env: process.env,
  stdio: "inherit",
  windowsHide: true,
});
child.on("error", () => {
  console.error("Unable to start preview command");
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
process.on("SIGTERM", () => child.kill());
process.on("SIGINT", () => child.kill());
