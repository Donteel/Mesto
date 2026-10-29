import http from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const statePath = join(
  homedir(),
  ".cache",
  "mesto-preview",
  "preview-state.json",
);
const state = JSON.parse(await readFile(statePath, "utf8"));
const root = fileURLToPath(new URL("../", import.meta.url));
if (resolve(state.root).toLowerCase() !== resolve(root).toLowerCase())
  throw new Error("Preview state belongs to a different project");

function docker(method, path) {
  return new Promise((resolveResult, reject) => {
    const request = http.request(
      {
        socketPath: "\\\\.\\pipe\\dockerDesktopLinuxEngine",
        path: "/v1.56" + path,
        method,
      },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () =>
          resolveResult({
            status: response.statusCode,
            body: Buffer.concat(chunks).toString(),
          }),
        );
      },
    );
    request.on("error", reject);
    request.end();
  });
}

// Check each saved process command before stopping it: a PID may have been reused.
for (const [key, expected] of [
  ["tunnelPid", "cloudflared"],
  ["gatewayPid", "preview-gateway.mjs"],
  ["webPid", "3101"],
]) {
  const pid = state[key];
  if (!Number.isInteger(pid) || pid < 1) continue;
  const result = execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-Command",
      `Get-CimInstance Win32_Process -Filter 'ProcessId = ${pid}' | Select-Object CommandLine | ConvertTo-Json -Compress`,
    ],
    { windowsHide: true, encoding: "utf8" },
  );
  const processInfo = result.trim() ? JSON.parse(result) : null;
  if (
    processInfo?.CommandLine?.includes(expected) &&
    (key !== "tunnelPid" ||
      processInfo.CommandLine.includes("http://127.0.0.1:3102")) &&
    (key !== "webPid" ||
      (processInfo.CommandLine.includes("next") &&
        processInfo.CommandLine.includes("start")))
  ) {
    execFileSync("taskkill.exe", ["/PID", String(pid), "/T", "/F"], {
      windowsHide: true,
      stdio: "ignore",
    });
  }
}

if (state.authReplaced) {
  if (!/^[a-f0-9]{64}$/.test(state.originalAuthId))
    throw new Error("Invalid original Auth identity");
  const original = await docker(
    "GET",
    "/containers/" + state.originalAuthId + "/json",
  );
  if (original.status !== 200)
    throw new Error(
      "Original Auth container is unavailable; no container was removed",
    );
  if (state.previewAuthId) {
    if (!/^[a-f0-9]{64}$/.test(state.previewAuthId))
      throw new Error("Invalid preview Auth identity");
    const current = await docker(
      "GET",
      "/containers/" + state.previewAuthId + "/json",
    );
    if (current.status === 200) {
      if (JSON.parse(current.body).Config.Labels["mesto.preview"] !== "true")
        throw new Error("Refusing to remove an unrelated Auth container");
      const removed = await docker(
        "DELETE",
        "/containers/" + state.previewAuthId + "?force=true",
      );
      if (removed.status !== 204)
        throw new Error("Unable to stop preview Auth");
    }
  }
  if (JSON.parse(original.body).Name !== "/supabase_auth_mesto") {
    const renamed = await docker(
      "POST",
      "/containers/" +
        state.originalAuthId +
        "/rename?name=supabase_auth_mesto",
    );
    if (renamed.status !== 204)
      throw new Error("Unable to restore original Auth name");
  }
  const started = await docker(
    "POST",
    "/containers/" + state.originalAuthId + "/start",
  );
  if (![204, 304].includes(started.status))
    throw new Error("Unable to restore local Auth");
}
await writeFile(
  statePath,
  JSON.stringify({ ...state, active: false, authReplaced: false }, null, 2),
);
console.log(
  "Public preview stopped. Original local Auth configuration restored. Profiles and database data retained.",
);
