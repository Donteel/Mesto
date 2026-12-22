import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { CONSENT_VERSION } from "./consent-version.mjs";

process.loadEnvFile(".env.local");
if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321")
  throw new Error("Only the local preview may be tested");
const { origin } = JSON.parse(
  await readFile(
    join(homedir(), ".cache", "mesto-preview", "preview-state.json"),
    "utf8",
  ),
);
if (!new URL(origin).hostname.endsWith(".trycloudflare.com"))
  throw new Error("Unexpected preview origin");
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  options,
);
const owner = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  options,
);
const slug = "preview-qa-" + randomUUID().slice(0, 8);
const email = slug + "@mesto.test";
const password = randomUUID() + "!";
const made = await service.auth.admin.createUser({
  user_metadata: { consent_version: CONSENT_VERSION },
  email,
  password,
  email_confirm: true,
});
assert.ok(made.data.user);
let browser;
try {
  const link = await service.auth.admin.generateLink({
    type: "recovery",
    email,
    options: {
      redirectTo: origin + "/auth/callback?locale=ru&next=/ru/reset-password",
    },
  });
  assert.equal(link.error, null);
  const action = new URL(link.data.properties.action_link);
  assert.equal(action.origin, origin);
  assert.equal(action.pathname, "/supabase/auth/v1/verify");
  assert.ok(
    action.searchParams
      .get("redirect_to")
      .startsWith(origin + "/auth/callback"),
  );
  await owner.auth.signInWithPassword({ email, password });
  browser = await chromium.launch();
  const page = await browser.newPage();
  page.setDefaultTimeout(60_000);
  await page.goto(origin + "/ru/login?intent=specialist");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await page.waitForURL(origin + "/ru/dashboard/profile");
  await page
    .getByRole("heading", { name: "Создать профиль", exact: true })
    .waitFor();
  await page.locator("#slug").fill(slug);
  await page
    .getByLabel("Имя или название", { exact: true })
    .fill("Preview QA · временный тест");
  await page
    .getByLabel("О себе и услугах", { exact: true })
    .fill("Temporary verification profile");
  await page.getByLabel("Город", { exact: true }).selectOption("haifa");
  await page.getByLabel("Категория", { exact: true }).selectOption("manicure");
  await page
    .getByRole("button", { name: "Сохранить изменения", exact: true })
    .click();
  await page
    .getByText("Изменения сохранены. Профиль пока виден только вам.", {
      exact: true,
    })
    .waitFor();
  const uploadResponse = page.waitForResponse(
    (r) => r.url().endsWith("/api/images") && r.request().method() === "POST",
  );
  const bytes = await sharp({
    create: { width: 120, height: 120, channels: 3, background: "#235c48" },
  })
    .png()
    .toBuffer();
  await page.getByLabel("Аватар", { exact: true }).setInputFiles({
    name: "preview.png",
    mimeType: "image/png",
    buffer: bytes,
  });
  await page
    .getByRole("dialog", { name: "Настроить аватар" })
    .getByRole("button", { name: "Сохранить аватар", exact: true })
    .click();
  const upload = await uploadResponse;
  assert.equal(upload.status(), 200);
  const image = await upload.json();
  assert.ok(image.url.startsWith("/api/profile-images/"));
  assert.equal((await page.request.get(image.url)).status(), 200);
  await page.getByText("Изображение сохранено.", { exact: true }).waitFor();
  const area = page.getByRole("region", { name: "Мои работы", exact: true });
  await area
    .getByLabel("Добавить фото или видео", { exact: true })
    .setInputFiles([
      { name: "work.png", mimeType: "image/png", buffer: bytes },
      {
        name: "IMG_0002.HEIC",
        mimeType: "application/octet-stream",
        buffer: await readFile(
          new URL("../tests/fixtures/portfolio.heic", import.meta.url),
        ),
      },
      {
        name: "work.mp4",
        mimeType: "video/mp4",
        buffer: await readFile(
          new URL("../tests/fixtures/portfolio-short.mp4", import.meta.url),
        ),
      },
    ]);
  await area.getByRole("button", { name: /^Загрузить \(\d+\)$/ }).click();
  // The "saved" notice is a toast outside the works block.
  const worksNotice = page
    .getByRole("status")
    .filter({ hasText: /Работы сохранены|Добавлено:/ })
    .first();
  await worksNotice.waitFor({ timeout: 120_000 });
  assert.match(await worksNotice.innerText(), /Работы сохранены/);
  const workRows = await owner
    .from("profile_works")
    .select("asset_id,work_assets(kind)");
  assert.equal(workRows.error, null);
  assert.equal(workRows.data.length, 3);
  for (const work of workRows.data)
    assert.equal(
      (await fetch(origin + "/api/work-media/" + work.asset_id)).status,
      404,
    );
  await page
    .getByRole("button", { name: "Сделать профиль видимым", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Посмотреть профиль", exact: true })
    .waitFor();
  assert.equal((await fetch(origin + "/ru/p/" + slug)).status, 200);
  await page.goto(origin + "/ru/dashboard");
  await page
    .getByRole("heading", { name: "Мой профиль", exact: true })
    .waitFor();
  await expect(
    page.getByRole("img", { name: "Аватар", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Сообщения", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("link", { name: "Добавить обложку", exact: true })
    .click();
  await expect(page).toHaveURL(origin + "/ru/dashboard/profile#cover-file");
  const cover = await sharp({
    create: { width: 1600, height: 900, channels: 3, background: "#bd8a6b" },
  })
    .png()
    .toBuffer();
  const coverResponse = page.waitForResponse(
    (r) => r.url().endsWith("/api/images") && r.request().method() === "POST",
  );
  await page
    .locator("#cover-file")
    .setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: cover });
  await page
    .getByRole("dialog", { name: "Настроить обложку" })
    .getByRole("button", { name: "Сохранить обложку", exact: true })
    .click();
  assert.equal((await coverResponse).status(), 200);
  await page.getByText("Изображение сохранено.", { exact: true }).waitFor();
  assert.equal(
    (
      await owner
        .from("published_profiles")
        .select("cover_asset_id")
        .eq("slug", slug)
        .single()
    ).data?.cover_asset_id,
    null,
  );
  await page
    .getByRole("button", { name: "Обновить профиль", exact: true })
    .click();
  await page
    .getByText("Профиль обновлён и виден посетителям.", { exact: true })
    .waitFor();
  await page
    .getByRole("navigation", { name: "Разделы кабинета", exact: true })
    .getByRole("link", { name: "Мой профиль", exact: true })
    .click();
  await expect(
    page.getByRole("img", { name: "Обложка профиля", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: join(
      homedir(),
      ".cache",
      "mesto-preview",
      "account-preview-desktop.png",
    ),
    fullPage: true,
  });
  await page
    .getByRole("link", { name: "Редактировать профиль", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Редактировать профиль", exact: true })
    .waitFor();
  const movie = workRows.data.find(
    (w) => w.work_assets.kind === "video",
  ).asset_id;
  const ranged = await fetch(origin + "/api/work-media/" + movie, {
    headers: { Range: "bytes=0-31" },
  });
  assert.equal(ranged.status, 206);
  assert.equal((await ranged.arrayBuffer()).byteLength, 32);
  assert.equal(
    (await fetch(origin + "/api/work-media/" + movie + "?poster=1")).status,
    200,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/he/p/" + slug);
  await page
    .getByRole("heading", { name: "העבודות שלי", exact: true })
    .waitFor();
  assert.equal(await page.locator("video").count(), 1);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await page.screenshot({
    path: join(homedir(), ".cache", "mesto-preview", "portfolio-mobile.png"),
    fullPage: true,
  });
  await page.goto(origin + "/he/dashboard");
  await page
    .getByRole("heading", { name: "הפרופיל שלי", exact: true })
    .waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await page.screenshot({
    path: join(
      homedir(),
      ".cache",
      "mesto-preview",
      "account-preview-mobile-he.png",
    ),
    fullPage: true,
  });
  await page.goto(origin + "/he/dashboard/profile");
  await page
    .getByRole("heading", { name: "עריכת הפרופיל", exact: true })
    .waitFor();
  await page
    .getByRole("region", { name: "נראות הפרופיל", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "הסתרת הפרופיל", exact: true })
    .waitFor();
  await page.locator('[aria-labelledby="publication-title"]').screenshot({
    path: join(
      homedir(),
      ".cache",
      "mesto-preview",
      "profile-visibility-he.png",
    ),
  });
  assert.equal((await owner.rpc("unpublish_profile")).error, null);
  assert.equal((await fetch(origin + "/api/work-media/" + movie)).status, 404);
  console.log(
    "Public HTTPS: profile-first account, cover editing, portfolio, visibility, Range, mobile RTL and unpublish PASS",
  );
} finally {
  if (browser) await browser.close();
  await owner.rpc("unpublish_profile");
  const profile = await service
    .from("profiles")
    .select("id")
    .eq("owner_id", made.data.user.id)
    .maybeSingle();
  if (profile.data) {
    const works = await service
      .from("work_assets")
      .select("object_path,id,kind")
      .eq("profile_id", profile.data.id);
    const paths = works.data?.flatMap((w) =>
      w.kind === "video"
        ? [w.object_path, w.id + "-poster.webp"]
        : [w.object_path],
    );
    if (paths?.length)
      await service.storage.from("profile-works").remove(paths);
    const files = await service
      .from("profile_assets")
      .select("object_path")
      .eq("profile_id", profile.data.id);
    if (files.data?.length)
      await service.storage
        .from("profile-images")
        .remove(files.data.map((f) => f.object_path));
  }
  assert.equal(
    (await service.auth.admin.deleteUser(made.data.user.id)).error,
    null,
  );
}
