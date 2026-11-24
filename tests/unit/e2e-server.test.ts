import { expect, it } from "vitest";
import {
  mkdtemp,
  mkdir,
  copyFile,
  writeFile,
  readFile,
  rm,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { spawnSync } from "node:child_process";

it.each([false, true])(
  "builds a fresh test app and preserves existing type files (existing: %s)",
  async (existing) => {
    const dir = await mkdtemp(join(tmpdir(), "mesto-e2e-isolation-"));
    try {
      await mkdir(join(dir, "scripts"));
      await mkdir(join(dir, "node_modules/next/dist/bin"), { recursive: true });
      await Promise.all([
        copyFile("scripts/e2e-server.mjs", join(dir, "scripts/e2e-server.mjs")),
        copyFile(
          "scripts/test-environment.ts",
          join(dir, "scripts/test-environment.ts"),
        ),
        writeFile(join(dir, "package.json"), '{"type":"module"}'),
        writeFile(join(dir, "tsconfig.json"), "original config"),
        ...(existing
          ? [writeFile(join(dir, "next-env.d.ts"), "original types")]
          : []),
      ]);
      // A tiny executable replaces Next, exercising the real launcher and child env
      // without compiling the app or connecting to any database.
      await writeFile(
        join(dir, "node_modules/next/dist/bin/next"),
        `
      const fs = require('node:fs');
      if (process.argv[2] === 'build') {
        fs.writeFileSync('tsconfig.json', 'modified config');
        fs.writeFileSync('next-env.d.ts', 'generated types');
      } else {
        fs.writeFileSync('started.json', JSON.stringify({
          args: process.argv.slice(2),
          database: process.env.NEXT_PUBLIC_SUPABASE_URL,
          mode: process.env.MESTO_E2E_TEST,
          mail: process.env.RESEND_API_KEY
        }));
      }
    `,
      );
      const result = spawnSync(process.execPath, ["scripts/e2e-server.mjs"], {
        cwd: dir,
        encoding: "utf8",
        timeout: 15_000,
        env: {
          ...process.env,
          NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
          NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3000",
          RESEND_API_KEY: "must-not-reach-test-app",
        },
      });
      expect(result.error).toBeUndefined();
      expect(result.stderr).toBe("");
      expect(result.status).toBe(0);
      expect(await readFile(join(dir, "tsconfig.json"), "utf8")).toBe(
        "original config",
      );
      expect(await readFile(join(dir, "next-env.d.ts"), "utf8")).toBe(
        existing ? "original types" : "generated types",
      );
      expect(
        JSON.parse(await readFile(join(dir, "started.json"), "utf8")),
      ).toEqual({
        args: ["start", "--hostname", "127.0.0.1", "--port", "3000"],
        database: "http://127.0.0.1:54321",
        mode: "1",
        mail: "",
      });
    } finally {
      if (!resolve(dir).startsWith(resolve(tmpdir()) + sep))
        throw new Error("Refusing cleanup outside the test temp directory");
      await rm(dir, { recursive: true, force: true });
    }
  },
);
