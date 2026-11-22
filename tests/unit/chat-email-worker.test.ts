import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("polls the private endpoint without a browser and authenticates its POST", async () => {
  const secret = "worker-test-secret-".repeat(3);
  let resolveRequest: (value: {
    method?: string;
    path?: string;
    auth?: string;
  }) => void;
  const request = new Promise<{
    method?: string;
    path?: string;
    auth?: string;
  }>((resolve) => {
    resolveRequest = resolve;
  });
  const server = createServer((req, res) => {
    resolveRequest({
      method: req.method,
      path: req.url,
      auth: req.headers.authorization,
    });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end('{"sent":0,"failed":0,"skipped":0}');
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Missing test port");
  const worker = spawn(
    process.execPath,
    [
      fileURLToPath(
        new URL("../../scripts/chat-email-worker.mjs", import.meta.url),
      ),
    ],
    {
      env: {
        ...process.env,
        CHAT_EMAIL_CRON_SECRET: secret,
        CHAT_EMAIL_WORKER_URL: `http://127.0.0.1:${address.port}/api/internal/chat-email`,
      },
      windowsHide: true,
      stdio: ["ignore", "ignore", "pipe"],
    },
  );
  let workerErrors = "";
  worker.stderr?.on("data", (chunk) => {
    workerErrors += chunk.toString();
  });
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      request,
      once(worker, "error").then(([error]) => {
        throw error;
      }),
      once(worker, "exit").then(() => {
        throw new Error("Worker exited before polling");
      }),
      new Promise<never>((_resolve, reject) => {
        timeout = setTimeout(
          () => reject(new Error(`Worker did not poll: ${workerErrors}`)),
          5000,
        );
      }),
    ]);
    expect(result).toEqual({
      method: "POST",
      path: "/api/internal/chat-email",
      auth: `Bearer ${secret}`,
    });
  } finally {
    clearTimeout(timeout);
    if (worker.exitCode === null && worker.signalCode === null) {
      const exited = once(worker, "exit");
      worker.kill();
      await exited;
    }
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}, 10_000);
