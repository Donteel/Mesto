import { randomUUID } from "node:crypto";
import { readFile, mkdir } from "node:fs/promises";
import sharp from "sharp";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "@playwright/test";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test.describe.configure({ mode: "serial" });
const api = "http://127.0.0.1:54321";
const suffix = randomUUID().slice(0, 8);
const slug = `works-${suffix}`;
const email = `${slug}@mesto.test`;
const password = "Local-Works-12345!";
let service: SupabaseClient<Database>;
let owner: SupabaseClient<Database>;
let other: SupabaseClient<Database>;
let ownerId: string;
let otherId: string;
let profileId: string;
let photo: Buffer;
let video: Buffer;
let longVideo: Buffer;
let videoId: string;
let revision: number;

test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== api ||
    process.env.NEXT_PUBLIC_SITE_URL !== "http://127.0.0.1:3000"
  )
    throw new Error("Portfolio tests only accept local Supabase");
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  service = createClient<Database>(
    api,
    process.env.SUPABASE_SECRET_KEY!,
    options,
  );
  owner = createClient<Database>(
    api,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  other = createClient<Database>(
    api,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  const a = await service.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email,
    password,
    email_confirm: true,
  });
  const b = await service.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email: `other-${email}`,
    password,
    email_confirm: true,
  });
  if (!a.data.user || !b.data.user)
    throw new Error("Unable to create portfolio fixtures");
  ownerId = a.data.user.id;
  otherId = b.data.user.id;
  await owner.auth.signInWithPassword({ email, password });
  await other.auth.signInWithPassword({ email: `other-${email}`, password });
  const profile = await owner
    .from("profiles")
    .insert({
      slug,
      display_name: "Portfolio test",
      description: "Testing works",
      phone: "+972501234567",
      city_code: "haifa",
      category_code: "photography",
    })
    .select("id,revision")
    .single();
  if (!profile.data) throw new Error("Unable to create work profile");
  profileId = profile.data.id;
  revision = profile.data.revision;
  photo = await sharp({
    create: { width: 400, height: 700, channels: 3, background: "#235c48" },
  })
    .jpeg()
    .toBuffer();
  video = await readFile(
    new URL("../fixtures/portfolio-short.mp4", import.meta.url),
  );
  longVideo = await readFile(
    new URL("../fixtures/portfolio-long.mp4", import.meta.url),
  );
});
test.afterAll(async () => {
  if (!service) return;
  if (owner) await owner.rpc("unpublish_profile");
  if (profileId) {
    const assets = await service
      .from("work_assets")
      .select("object_path,id,kind")
      .eq("profile_id", profileId);
    const paths = assets.data?.flatMap((a) =>
      a.kind === "video"
        ? [a.object_path, a.id + "-poster.webp"]
        : [a.object_path],
    );
    if (paths?.length)
      await service.storage.from("profile-works").remove(paths);
  }
  for (const id of [ownerId, otherId].filter(Boolean))
    if ((await service.auth.admin.deleteUser(id)).error)
      throw new Error("Unable to clean portfolio fixtures");
});
async function edit(page: Page) {
  await page.goto("/ru/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/dashboard$/);
  await page.goto("/ru/dashboard/profile");
  await expect(page.locator("#displayName")).toBeEnabled();
  // Works live in the catalog section of the settings editor.
  await page
    .getByRole("navigation", { name: "Разделы настроек профиля" })
    .getByRole("link", { name: "Работы и услуги", exact: true })
    .click();
  await expect(page.locator("#settings-heading")).toHaveText("Работы и услуги");
}
// Work changes are staged; saving the catalog section applies them.
async function saveCatalog(page: Page) {
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(
    page.getByText("Изменения сохранены. Профиль пока виден только вам.", {
      exact: true,
    }),
  ).toBeVisible();
}
async function currentRevision() {
  return (
    await owner.from("profiles").select("revision").eq("id", profileId).single()
  ).data!.revision;
}

test("photos remain private until publication; captions and removals preserve the published snapshot", async ({
  page,
  request,
}) => {
  await edit(page);
  const area = page.getByRole("region", { name: "Мои работы", exact: true });
  await area
    .getByLabel("Добавить фото или видео", { exact: true })
    .setInputFiles({ name: "work.jpg", mimeType: "image/jpeg", buffer: photo });
  await area.getByRole("button", { name: /^Загрузить \(\d+\)$/ }).click();
  await expect(page.getByText(/^Работы сохранены/)).toBeVisible();
  const asset = (
    await owner
      .from("profile_works")
      .select("asset_id")
      .eq("profile_id", profileId)
      .single()
  ).data!.asset_id;
  expect((await request.get(`/api/work-media/${asset}`)).status()).toBe(404);
  expect((await page.request.get(`/api/work-media/${asset}`)).status()).toBe(
    200,
  );
  const stored = (
    await owner
      .from("work_assets")
      .select("width,height")
      .eq("id", asset)
      .single()
  ).data!;
  expect(stored).toEqual({ width: 400, height: 700 });
  await area
    .getByLabel("Описание 1", { exact: true })
    .fill("До и после · לפני ואחרי");
  await expect(
    page.getByRole("button", { name: "Сделать профиль видимым", exact: true }),
  ).toBeDisabled();
  await area
    .getByRole("button", { name: "Сохранить описание", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Сделать профиль видимым", exact: true }),
  ).toBeDisabled();
  await saveCatalog(page);
  await expect(
    page.getByRole("button", { name: "Сделать профиль видимым", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Сделать профиль видимым", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Посмотреть профиль", exact: true }),
  ).toBeVisible();
  expect((await request.get(`/api/work-media/${asset}`)).status()).toBe(200);
  const single = await page.context().newPage();
  await single.goto("/ru/p/" + slug);
  const singleAlbum = single.getByRole("region", {
    name: "Мои работы",
    exact: true,
  });
  await singleAlbum.getByRole("button", { name: /^Фото 1/ }).click();
  // A single work opens straight in the viewer, with nothing to page to.
  const singleViewer = single.locator("dialog.astryx-lightbox[open]");
  await expect(singleViewer).toBeVisible();
  await expect(
    singleViewer.getByRole("button", { name: "Далее", exact: true }),
  ).toHaveCount(0);
  await expect(
    singleViewer.getByText("До и после · לפני ואחרי", { exact: true }),
  ).toBeVisible();
  await single.close();
  await expect(area.getByLabel("Описание 1", { exact: true })).toBeEnabled();
  await area.getByLabel("Описание 1", { exact: true }).fill("Draft caption");
  await area
    .getByRole("button", { name: "Сохранить описание", exact: true })
    .click();
  await expect(
    area.getByRole("button", { name: "Сохранить описание", exact: true }),
  ).toBeDisabled();
  // On a visible page a saved caption goes live by itself.
  await expect
    .poll(
      async () =>
        (
          await owner
            .from("published_works")
            .select("caption")
            .eq("asset_id", asset)
            .single()
        ).data?.caption,
    )
    .toBe("Draft caption");
  await area
    .getByRole("button", { name: "Удалить материал 1", exact: true })
    .click();
  await expect(area.locator("textarea")).toHaveCount(0);
  // On a visible page the removal goes live by itself.
  await expect
    .poll(async () => (await request.get(`/api/work-media/${asset}`)).status())
    .toBe(404);
  // The unused file is cleaned up right after the page is updated.
  await expect
    .poll(
      async () =>
        (await service.from("work_assets").select("id").eq("id", asset)).data,
    )
    .toEqual([]);
  revision = await currentRevision();
  const stale = await page.request.post("/api/works", {
    headers: { origin: "http://127.0.0.1:3000" },
    multipart: {
      revision: String(revision - 1),
      file: { name: "work.jpg", mimeType: "image/jpeg", buffer: photo },
    },
  });
  expect(stale.status()).toBe(409);
});

test("videos are converted, poster and byte ranges work, and blocked profiles cannot expose works", async ({
  page,
  request,
  browser,
}) => {
  await edit(page);
  const area = page.getByRole("region", { name: "Мои работы", exact: true });
  await area
    .getByLabel("Добавить фото или видео", { exact: true })
    .setInputFiles({ name: "movie.mp4", mimeType: "video/mp4", buffer: video });
  await area.getByRole("button", { name: /^Загрузить \(\d+\)$/ }).click();
  await expect(page.getByText(/^Работы сохранены/)).toBeVisible({
    timeout: 80_000,
  });
  videoId = (
    await owner
      .from("profile_works")
      .select("asset_id")
      .eq("profile_id", profileId)
      .single()
  ).data!.asset_id;
  // On a visible page a new video goes live by itself.
  await expect
    .poll(async () =>
      (await request.get(`/api/work-media/${videoId}`)).status(),
    )
    .not.toBe(404);
  const range = await request.get(`/api/work-media/${videoId}`, {
    headers: { range: "bytes=0-31" },
  });
  expect(range.status()).toBe(206);
  expect((await range.body()).length).toBe(32);
  expect(range.headers()["content-type"]).toBe("video/mp4");
  // Published videos play straight from Storage, not through the app server.
  const redirect = await request.get(`/api/work-media/${videoId}`, {
    maxRedirects: 0,
  });
  expect(redirect.status()).toBe(302);
  expect(redirect.headers()["location"]).toContain(
    "/storage/v1/object/sign/profile-works/",
  );
  expect(
    (await request.get(`/api/work-media/${videoId}?poster=1`)).headers()[
      "content-type"
    ],
  ).toBe("image/webp");
  const publicContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  try {
    const publicPage = await publicContext.newPage();
    await publicPage.goto(`http://127.0.0.1:3000/he/p/${slug}`);
    await expect(
      publicPage.getByRole("heading", { name: "העבודות שלי", exact: true }),
    ).toBeVisible();
    await expect(publicPage.locator("video")).toHaveCount(0);
    await publicPage
      .getByRole("region", { name: "העבודות שלי", exact: true })
      .getByRole("button", { name: /^סרטון 1/ })
      .click();
    await expect(
      publicPage.locator("dialog.astryx-lightbox[open] video"),
    ).toHaveAttribute("controls", "");
    expect(
      await publicPage.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await publicContext.close();
  }
  expect(
    (await other.from("work_assets").select("id").eq("id", videoId)).data,
  ).toEqual([]);
  expect(
    (
      await other.rpc("change_profile_work", {
        target_asset_id: videoId,
        expected_revision: 1,
        new_caption: "attack",
      })
    ).error?.code,
  ).toBe("42501");
  await service
    .from("account_roles")
    .insert({ user_id: otherId, role: "admin" });
  expect(
    (
      await other.rpc("admin_unpublish_profile", {
        target_profile_id: profileId,
      })
    ).error,
  ).toBeNull();
  expect((await request.get(`/api/work-media/${videoId}`)).status()).toBe(404);
  expect(
    (await request.get(`/api/work-media/${videoId}?poster=1`)).status(),
  ).toBe(404);
  expect(
    (
      await owner.rpc("publish_profile", {
        expected_revision: await currentRevision(),
      })
    ).error?.code,
  ).toBe("42501");
  await other.rpc("admin_allow_publication", { target_profile_id: profileId });
  expect(
    (
      await owner.rpc("publish_profile", {
        expected_revision: await currentRevision(),
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await request.get(`/api/work-media/${videoId}`, {
        headers: { range: "bytes=0-31" },
      })
    ).status(),
  ).toBe(206);
});

test("malformed images, fake video, excessive duration, foreign origins and direct writes are rejected", async ({
  page,
  request,
}) => {
  await edit(page);
  revision = await currentRevision();
  const post = (
    buffer: Buffer,
    mimeType: string,
    origin = "http://127.0.0.1:3000",
  ) =>
    page.request.post("/api/works", {
      headers: { origin },
      multipart: {
        revision: String(revision),
        file: { name: "untrusted", mimeType, buffer },
      },
    });
  expect((await post(Buffer.from("<svg/>"), "image/svg+xml")).status()).toBe(
    415,
  );
  expect((await post(Buffer.from("not a video"), "video/mp4")).status()).toBe(
    415,
  );
  expect((await post(Buffer.from("fake image"), "image/jpeg")).status()).toBe(
    415,
  );
  expect((await post(longVideo, "video/mp4")).status()).toBe(413);
  expect(
    (await post(photo, "image/jpeg", "https://untrusted.test")).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/works", {
        headers: { origin: "http://127.0.0.1:3000" },
        multipart: {
          revision: String(revision),
          file: { name: "work.jpg", mimeType: "image/jpeg", buffer: photo },
        },
      })
    ).status(),
  ).toBe(401);
  expect(
    (await owner.from("profile_works").delete().eq("asset_id", videoId)).error
      ?.code,
  ).toBe("42501");
  expect(await currentRevision()).toBe(revision);
});

test("batch phone photos are sequential, retain successful files and report individual failures", async ({
  page,
}) => {
  await edit(page);
  const area = page.getByRole("region", { name: "Мои работы", exact: true });
  const input = area.getByLabel("Добавить фото или видео", { exact: true });
  await expect(input).toHaveAttribute("multiple", "");
  const before = await currentRevision();
  const phone = await sharp({
    create: { width: 8064, height: 6048, channels: 3, background: "#235c48" },
  })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  const heic = await readFile(
    new URL("../fixtures/portfolio.heic", import.meta.url),
  );
  // Messengers save WebP under a .jpg name.
  const messenger = await sharp(photo).webp().toBuffer();
  await input.setInputFiles([
    { name: "IMG_0001.JPG", mimeType: "image/jpeg", buffer: phone },
    {
      name: "broken.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("invalid"),
    },
    {
      name: "IMG_0002.HEIC",
      mimeType: "application/octet-stream",
      buffer: heic,
    },
    { name: "IMG_0003.JPG", mimeType: "image/jpeg", buffer: messenger },
  ]);
  await area.getByRole("button", { name: /^Загрузить \(\d+\)$/ }).click();
  await expect(area.getByRole("status")).toContainText("Добавлено: 3/4", {
    timeout: 90_000,
  });
  await expect(area.getByRole("status")).toContainText(
    "broken.jpg: Этот формат не поддерживается",
  );
  await expect(input).toBeEnabled();
  expect(await currentRevision()).toBe(before + 3);
  const assets = await owner
    .from("work_assets")
    .select("width,height,kind")
    .eq("profile_id", profileId)
    .eq("kind", "image");
  expect(assets.data).toEqual(
    expect.arrayContaining([
      { width: 1200, height: 1600, kind: "image" },
      { width: 1280, height: 854, kind: "image" },
      { width: 400, height: 700, kind: "image" },
    ]),
  );
  const count = await owner
    .from("profile_works")
    .select("asset_id")
    .eq("profile_id", profileId);
  await input.setInputFiles(
    Array.from({ length: 98 }, (_, index) => ({
      name: `${index}.jpg`,
      mimeType: "image/jpeg",
      buffer: photo,
    })),
  );
  await expect(area.getByRole("status")).toContainText("Достигнут лимит");
  expect(
    (
      await owner
        .from("profile_works")
        .select("asset_id")
        .eq("profile_id", profileId)
    ).data,
  ).toEqual(count.data);
  // Reorder: move the first work one place later and check the saved order.
  const order = async () =>
    (
      await owner
        .from("profile_works")
        .select("asset_id")
        .eq("profile_id", profileId)
        .order("position")
        .order("asset_id")
    ).data!.map((row) => row.asset_id);
  const initialOrder = await order();
  const reordered = currentRevision();
  await area
    .getByRole("button", { name: "Переместить позже 1", exact: true })
    .click();
  await expect(page.getByText(/^Работы сохранены/)).toBeVisible();
  await expect
    .poll(order)
    .toEqual([initialOrder[1], initialOrder[0], ...initialOrder.slice(2)]);
  expect(await currentRevision()).toBe((await reordered) + 1);
  // Restore the order: the album test below expects the original first work.
  await area
    .getByRole("button", { name: "Переместить раньше 2", exact: true })
    .click();
  await expect.poll(order).toEqual(initialOrder);
});

test("work album opens compactly, navigates mixed media, restores focus and supports mobile RTL", async ({
  browser,
  page: editorPage,
}) => {
  const third = (
    await owner
      .from("profile_works")
      .select("asset_id")
      .eq("profile_id", profileId)
      .order("position")
      .order("asset_id")
  ).data![2];
  expect(
    (
      await owner.rpc("change_profile_work", {
        target_asset_id: third.asset_id,
        expected_revision: await currentRevision(),
        new_caption: "Пример работы с подробной подписью. לפני ואחרי. "
          .repeat(4)
          .slice(0, 190),
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await owner.rpc("publish_profile", {
        expected_revision: await currentRevision(),
      })
    ).error,
  ).toBeNull();
  await mkdir(".impeccable/review/album", { recursive: true });
  await edit(editorPage);
  await editorPage.setViewportSize({ width: 1440, height: 900 });
  await editorPage
    .locator("#profile-works")
    .screenshot({ path: ".impeccable/review/album/editor-1440-ru.png" });
  await editorPage.setViewportSize({ width: 390, height: 900 });
  await editorPage.goto("/he/dashboard/profile#catalog");
  await editorPage
    .locator("#profile-works")
    .screenshot({ path: ".impeccable/review/album/editor-390-he.png" });
  await editorPage.goto("/ru/dashboard");
  await editorPage.getByRole("link", { name: /^Все · / }).click();
  await expect(
    editorPage.getByRole("heading", { name: /^Все фото/ }),
  ).toBeVisible();
  for (const [width, locale] of [
    [1440, "ru"],
    [768, "ru"],
    [390, "ru"],
    [320, "ru"],
    [390, "he"],
  ] as const) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    if (locale === "he")
      await page.addInitScript(() =>
        localStorage.setItem("mesto-theme", "dark"),
      );
    try {
      await page.goto(`/${locale}/p/${slug}`);
      const album = page.getByRole("region", {
        name: locale === "ru" ? "Мои работы" : "העבודות שלי",
        exact: true,
      });
      // The strip on the first tab shows all four photos and videos.
      await expect(album.locator("img")).toHaveCount(4);
      await expect(page.locator("video")).toHaveCount(0);
      await album.screenshot({
        path: `.impeccable/review/album/cover-${width}-${locale}.png`,
      });
      if (width === 1440 || width === 390)
        await page.screenshot({
          path:
            ".impeccable/review/album/profile-" + width + "-" + locale + ".png",
          fullPage: true,
        });
      // "All" leads to the photos tab: a large grid, three a row.
      await album
        .getByRole("link", {
          name: locale === "ru" ? /^Все · 4/ : /^הכול · 4/,
        })
        .click();
      await expect(page).toHaveURL(/tab=works/);
      const tiles = album.locator("button[data-photo]");
      await expect(tiles).toHaveCount(4);
      const tops = await tiles.evaluateAll((els) =>
        els.map((el) => el.getBoundingClientRect().top),
      );
      expect(tops[0]).toBe(tops[2]);
      expect(tops[3]).toBeGreaterThan(tops[0]);
      await album.screenshot({
        path: `.impeccable/review/album/grid-${width}-${locale}.png`,
      });
      await tiles.first().click();
      // One work at a time opens in the full-screen viewer (Astryx Lightbox).
      const viewer = page.locator("dialog.astryx-lightbox[open]");
      await expect(viewer).toBeVisible();
      const prev = viewer.getByRole("button", {
        name: locale === "ru" ? "Назад" : "הקודם",
        exact: true,
      });
      const next = viewer.getByRole("button", {
        name: locale === "ru" ? "Далее" : "הבא",
        exact: true,
      });
      const close = viewer.getByRole("button", {
        name: locale === "ru" ? "Закрыть" : "סגור",
        exact: true,
      });
      await expect(viewer.getByText("1 / 4", { exact: true })).toBeVisible();
      await expect(viewer.locator("video[controls]")).toBeVisible();
      // The video starts by itself: nobody has to find the small play button.
      await expect
        .poll(() =>
          viewer
            .locator("video")
            .evaluate(
              (video: HTMLVideoElement) =>
                (video.currentTime > 0 || video.ended) && video.playsInline,
            ),
        )
        .toBe(true);
      await next.click();
      await expect(viewer.getByText("2 / 4", { exact: true })).toBeVisible();
      await prev.click();
      await expect(viewer.getByText("1 / 4", { exact: true })).toBeVisible();
      await next.click();
      await expect(viewer.getByText("2 / 4", { exact: true })).toBeVisible();
      await close.focus();
      await page.keyboard.press(locale === "ru" ? "ArrowRight" : "ArrowLeft");
      await expect(viewer.getByText("3 / 4", { exact: true })).toBeVisible();
      await expect
        .poll(() =>
          viewer
            .locator("img")
            .first()
            .evaluate(
              (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
            ),
        )
        .toBe(true);
      await page.screenshot({
        path: `.impeccable/review/album/viewer-${width}-${locale}.png`,
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      // Visitors get one action over a photo: share.
      await viewer
        .getByRole("button", {
          name: locale === "ru" ? "Действия с фото" : "פעולות בתמונה",
        })
        .click();
      await expect(viewer.getByRole("menuitem")).toHaveText([
        locale === "ru" ? "Поделиться" : "שיתוף",
      ]);
      // Escape closes the menu first and the viewer next.
      await page.keyboard.press("Escape");
      await expect(viewer.getByRole("menuitem")).toHaveCount(0);
      await expect(viewer).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(viewer).toHaveCount(0);
      await expect(page).not.toHaveURL(/photo=/);
      // The browser's Back button closes a photo too.
      await tiles.nth(2).click();
      await expect(viewer.getByText("3 / 4", { exact: true })).toBeVisible();
      await page.goBack();
      await expect(viewer).toHaveCount(0);
      await expect(tiles).toHaveCount(4);
      // From the strip, the viewer returns the focus to the same photo.
      await page
        .getByRole("link", {
          name: locale === "ru" ? "Главная" : "ראשי",
          exact: true,
        })
        .click();
      await tiles.nth(2).click();
      await expect(viewer.getByText("3 / 4", { exact: true })).toBeVisible();
      await page.keyboard.press(locale === "ru" ? "ArrowRight" : "ArrowLeft");
      await expect(viewer.getByText("4 / 4", { exact: true })).toBeVisible();
      await close.click();
      await expect(viewer).toHaveCount(0);
      await expect(tiles.nth(2)).toBeFocused();
      if (width === 1440) {
        await page.route("**/api/work-media/**", (route) =>
          route.request().url().includes(videoId)
            ? route.continue()
            : route.abort(),
        );
        await page.reload();
        await expect(album.locator("[data-preview-failed]")).toHaveCount(3);
        await album.screenshot({
          path: ".impeccable/review/album/failure-cover-1440-ru.png",
        });
      }
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  }
});

test("ten photos get their own descriptions on upload; albums, viewer menu and post photos work", async ({
  page,
  browser,
}) => {
  await edit(page);
  await page.goto("/ru/dashboard?tab=works");
  const photos = page.getByRole("region", { name: "Мои работы", exact: true });
  const tiles = photos.locator("button[data-photo]");
  await expect(tiles).toHaveCount(4);

  await photos.getByRole("button", { name: /Создать альбом/ }).click();
  await page.getByLabel("Название альбома").fill("Свадебные торты");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(
    photos.getByRole("heading", { name: /Свадебные торты/ }),
  ).toBeVisible();
  await expect(tiles).toHaveCount(0);

  await photos.locator('input[type="file"]').setInputFiles(
    Array.from({ length: 10 }, (_, index) => ({
      name: `cake-${index + 1}.jpg`,
      mimeType: "image/jpeg",
      buffer: photo,
    })),
  );
  const upload = page.getByRole("dialog", { name: "Новые фото" });
  for (let index = 1; index <= 10; index++)
    await upload
      .getByLabel(`Описание: cake-${index}.jpg`, { exact: true })
      .fill(`Торт ${index}`);
  // Typed descriptions are not lost to an accidental Escape.
  page.once("dialog", (question) => {
    expect(question.message()).toContain("Описания фото не сохранятся");
    void question.dismiss();
  });
  await page.keyboard.press("Escape");
  await expect(
    upload.getByLabel("Описание: cake-10.jpg", { exact: true }),
  ).toHaveValue("Торт 10");
  await upload.getByRole("button", { name: "Загрузить (10)" }).click();
  await expect(upload).toHaveCount(0, { timeout: 60_000 });
  await expect(tiles).toHaveCount(10);
  await expect(
    photos.getByRole("button", { name: "Фото 10: Торт 10", exact: true }),
  ).toBeVisible();

  // The visitor sees the album and the descriptions at once.
  const context = await browser.newContext();
  const visitor = await context.newPage();
  await visitor.goto(`http://127.0.0.1:3000/ru/p/${slug}?tab=works`);
  await visitor.getByRole("button", { name: /Свадебные торты/ }).click();
  await expect(visitor.getByRole("button", { name: /Торт/ })).toHaveCount(10);
  await expect(
    visitor.getByRole("button", { name: /Создать альбом/ }),
  ).toHaveCount(0);

  // Description, move and removal from the menu of an open photo.
  const viewer = page.locator("dialog.astryx-lightbox[open]");
  const menu = async (name: string) => {
    await viewer.getByRole("button", { name: "Действия с фото" }).click();
    await viewer.getByRole("menuitem", { name, exact: true }).click();
  };
  await tiles.first().click();
  await menu("Изменить описание");
  await viewer.getByRole("textbox").fill("Новое описание");
  await viewer.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(
    viewer.getByText("Новое описание", { exact: true }).first(),
  ).toBeVisible();
  await menu("Переместить в альбом");
  await viewer.getByRole("button", { name: "Без альбома" }).click();
  await expect(tiles).toHaveCount(9);
  await expect(viewer).toHaveCount(0);
  await tiles.first().click();
  page.once("dialog", (dialog) => void dialog.accept());
  await menu("Удалить");
  await expect(viewer).toHaveCount(0);
  await expect(tiles).toHaveCount(8);
  await expect
    .poll(async () =>
      (
        await owner
          .from("published_works")
          .select("caption")
          .eq("profile_slug", slug)
      ).data?.map((row) => row.caption),
    )
    .not.toContain("Торт 2");

  // A shared link opens the same photo for a visitor.
  const shared = (
    await owner
      .from("published_works")
      .select("asset_id")
      .eq("caption", "Новое описание")
      .single()
  ).data!.asset_id;
  await visitor.goto(
    `http://127.0.0.1:3000/p/${slug}?tab=works&photo=${shared}`,
  );
  await expect(
    visitor
      .locator("dialog.astryx-lightbox[open]")
      .getByText("Новое описание", { exact: true })
      .first(),
  ).toBeVisible();
  await context.close();

  // Deleting the album keeps its photos on the page.
  page.once("dialog", (dialog) => void dialog.accept());
  await photos.getByRole("button", { name: "Действия с альбомом" }).click();
  await page.getByRole("menuitem", { name: "Удалить альбом" }).click();
  await expect(
    photos.getByRole("heading", { name: /^Все фото/ }),
  ).toBeVisible();
  await expect(tiles).toHaveCount(13);
});
