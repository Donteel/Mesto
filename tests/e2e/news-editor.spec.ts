import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { test, expect } from "@playwright/test";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test("illustrated bilingual article preserves snapshots, image privacy and editor state", async ({
  page,
  browser,
}) => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    !process.env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_")
  )
    throw new Error("Requires disposable local Supabase");
  const service = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false } },
  );
  const email = `news-editor-${randomUUID()}@mesto.test`,
    password = "Local-News-Editor-123!";
  const account = await service.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email,
    password,
    email_confirm: true,
  });
  const user = account.data.user;
  if (!user) throw new Error("Cannot create disposable admin");
  let id: string | undefined;
  const reader = await browser.newContext();
  try {
    await service
      .from("account_roles")
      .insert({ user_id: user.id, role: "admin" });
    await page.goto("/ru/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Продолжить", exact: true }).click();
    await expect(page).not.toHaveURL(/\/login$/);
    await page.goto("/ru/admin/news/new");
    await page
      .getByLabel("Заголовок на русском", { exact: true })
      .fill("Статья с фотографией");
    const body = page.getByRole("textbox", {
      name: "Текст на русском",
      exact: true,
    });
    await body.fill("Первый абзац");
    await body.press("End");
    await body.press("Enter");
    await page
      .getByRole("tabpanel")
      .getByLabel("Загрузить изображение", { exact: true })
      .setInputFiles({
        name: "portrait.png",
        mimeType: "image/png",
        buffer: await sharp({
          create: {
            width: 600,
            height: 900,
            channels: 3,
            background: "#72906b",
          },
        })
          .png()
          .toBuffer(),
      });
    const figure = page.getByRole("tabpanel").locator("[data-news-image]");
    await expect(figure).toHaveCount(1);
    await figure
      .getByLabel("Подпись к изображению", { exact: true })
      .fill("Фотография между абзацами");
    await figure
      .getByLabel("Описание изображения", { exact: true })
      .fill("Зелёная иллюстрация");
    await body.press("Control+End");
    await page.keyboard.type("Второй абзац");
    const imageUrl = await figure.locator("img").getAttribute("src");
    expect((await reader.request.get(imageUrl!)).status()).toBe(404);
    await page
      .getByRole("button", { name: "Предпросмотр", exact: true })
      .click();
    await expect(page.getByRole("article")).toContainText(
      "Фотография между абзацами",
    );
    await page
      .getByRole("button", { name: "Вернуться к редактированию", exact: true })
      .click();
    await page.getByRole("tab", { name: "Иврит · עברית", exact: true }).click();
    await page
      .getByLabel("Заголовок на иврите", { exact: true })
      .fill("מאמר עם תמונה");
    await page
      .getByRole("textbox", { name: "Текст на иврите", exact: true })
      .fill("תוכן בעברית");
    await page
      .getByRole("button", { name: "Изображения этой новости", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Вставить изображение 1", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Опубликовать", exact: true })
      .click();
    await expect(page).toHaveURL(/published=1/);
    id = new URL(page.url()).pathname.split("/").pop();
    const publicPage = await reader.newPage();
    await publicPage.goto(`/ru/news/${id}`);
    await expect(publicPage.locator("article img")).toHaveAttribute(
      "alt",
      "Зелёная иллюстрация",
    );
    expect((await reader.request.get(imageUrl!)).status()).toBe(200);
    const order = await publicPage
      .locator(".news-prose")
      .evaluate((el) => Array.from(el.children).map((child) => child.tagName));
    expect(order).toEqual(["P", "FIGURE", "P"]);
    await page
      .getByRole("tabpanel")
      .locator("[data-news-image]")
      .getByRole("button", { name: "Удалить изображение", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Сохранить черновик", exact: true })
      .click();
    await expect(page).toHaveURL(/saved=1/);
    const savedNotice = page
      .getByRole("status")
      .filter({ hasText: "Черновик сохранён" });
    await expect(savedNotice).toBeInViewport();
    await page
      .getByRole("textbox", { name: "Текст на русском", exact: true })
      .fill("Абзац черновика\n\n".repeat(40));
    const repeatedSave = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        new URL(response.url()).pathname === `/ru/admin/news/${id}`,
    );
    await page
      .getByRole("button", { name: "Сохранить черновик", exact: true })
      .click();
    await repeatedSave;
    await expect(
      page.getByRole("button", { name: "Сохранить черновик", exact: true }),
    ).toBeEnabled();
    await expect(savedNotice).toBeInViewport();
    await publicPage.reload();
    await expect(publicPage.locator("article img")).toHaveCount(1);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/he/admin/news/${id}`);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      await page
        .getByLabel("כותרת בעברית", { exact: true })
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await page.goto(`/ru/admin/news/${id}`);
    await page
      .getByRole("button", { name: "Снять с публикации", exact: true })
      .click();
    await expect(page).toHaveURL(/unpublished=1/);
    expect((await reader.request.get(imageUrl!)).status()).toBe(404);
  } finally {
    if (id) await service.from("news_posts").delete().eq("id", id);
    await service.auth.admin.deleteUser(user.id);
    await reader.close();
  }
});
