import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { CONSENT_VERSION } from "./consent-version.mjs";

process.loadEnvFile(".env.local");
if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321")
  throw new Error("Only local test accounts are allowed");
const origin = new URL(
  process.env.MESTO_CONTAINER_URL || "http://127.0.0.1:3105",
).origin;
if (!["127.0.0.1", "localhost"].includes(new URL(origin).hostname))
  throw new Error("Only a loopback container may be tested");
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
const slug = "container-" + randomUUID().slice(0, 8),
  email = slug + "@mesto.test",
  password = randomUUID() + "!";
let id, browser;
try {
  const made = await service.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email,
    password,
    email_confirm: true,
  });
  assert.ok(made.data.user);
  id = made.data.user.id;
  assert.equal(
    (await owner.auth.signInWithPassword({ email, password })).error,
    null,
  );
  assert.equal(
    (
      await owner.from("profiles").insert({
        slug,
        display_name: "Container verification",
        description: "Temporary deployment test",
        phone: "+972501234567",
        city_code: "haifa",
        service_city_codes: ["haifa"],
        category_code: "beauty",
      })
    ).error,
    null,
  );
  browser = await chromium.launch();
  const page = await browser.newPage();
  page.setDefaultTimeout(60_000);
  await page.goto(origin + "/ru/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await page.waitForURL(origin + "/ru/dashboard");
  await page
    .getByRole("link", { name: "Редактировать профиль", exact: true })
    .click();
  // Works live in the catalog section of the settings editor.
  await page
    .getByRole("navigation", { name: "Разделы настроек профиля" })
    .getByRole("link", { name: "Работы и услуги", exact: true })
    .click();
  const photo = await sharp({
    create: { width: 1200, height: 900, channels: 3, background: "#235c48" },
  })
    .jpeg()
    .toBuffer();
  const area = page.getByRole("region", { name: "Мои работы", exact: true });
  await area
    .getByLabel("Добавить фото или видео", { exact: true })
    .setInputFiles([
      { name: "work.jpg", mimeType: "image/jpeg", buffer: photo },
      {
        name: "IMG_0001.HEIC",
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
    .filter({ hasText: /Работы сохранены|Не удалось добавить/ })
    .first();
  await worksNotice.waitFor({ timeout: 150_000 });
  assert.match(await worksNotice.innerText(), /Работы сохранены/);
  const works = await owner
    .from("profile_works")
    .select("asset_id,work_assets(kind)");
  assert.equal(works.error, null);
  assert.equal(works.data.length, 3);
  for (const work of works.data)
    assert.equal(
      (await fetch(origin + "/api/work-media/" + work.asset_id)).status,
      404,
    );
  // Work uploads are staged; saving the catalog section applies them.
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await page
    .getByText("Изменения сохранены. Профиль пока виден только вам.", {
      exact: true,
    })
    .waitFor();
  await page
    .getByRole("button", { name: "Сделать профиль видимым", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Посмотреть профиль", exact: true })
    .waitFor();
  const video = works.data.find((w) => w.work_assets.kind === "video").asset_id;
  const range = await fetch(origin + "/api/work-media/" + video, {
    headers: { Range: "bytes=0-31" },
  });
  assert.equal(range.status, 206);
  assert.equal((await range.arrayBuffer()).byteLength, 32);
  assert.equal(
    (await fetch(origin + "/api/work-media/" + video + "?poster=1")).status,
    200,
  );
  await page.goto(origin + "/he/p/" + slug);
  await page
    .getByRole("heading", { name: "העבודות שלי", exact: true })
    .waitFor();
  // Videos play inside the album dialog, not inline on the profile.
  assert.equal(await page.locator("video").count(), 0);
  await page.getByRole("button", { name: "פתיחת האלבום", exact: true }).click();
  const album = page.getByRole("dialog");
  // The album opens as a grid; the first tile opens the full-screen viewer.
  await album
    .getByLabel("כל העבודות", { exact: true })
    .getByRole("button")
    .first()
    .click();
  const viewer = page.locator("dialog.astryx-lightbox[open]");
  await viewer.waitFor();
  for (let step = 0; step < 3; step++) {
    if (await viewer.locator("video").count()) break;
    await viewer.getByRole("button", { name: "הבא", exact: true }).click();
  }
  assert.equal(await viewer.locator("video[controls]").count(), 1);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  assert.equal((await owner.rpc("unpublish_profile")).error, null);
  assert.equal((await fetch(origin + "/api/work-media/" + video)).status, 404);
  console.log(
    "Linux container: login, JPEG, HEIC worker, FFmpeg/video/poster, private files, publication, Range and mobile RTL PASS",
  );
} finally {
  if (browser) await browser.close();
  if (id) {
    await owner.rpc("unpublish_profile");
    const profile = await service
      .from("profiles")
      .select("id")
      .eq("owner_id", id)
      .maybeSingle();
    if (profile.data) {
      const assets = await service
        .from("work_assets")
        .select("id,object_path,kind")
        .eq("profile_id", profile.data.id);
      const paths = assets.data?.flatMap((w) =>
        w.kind === "video"
          ? [w.object_path, w.id + "-poster.webp"]
          : [w.object_path],
      );
      if (paths?.length)
        await service.storage.from("profile-works").remove(paths);
    }
    assert.equal((await service.auth.admin.deleteUser(id)).error, null);
  }
}
