import { test, expect } from "@playwright/test";
import type { Server } from "node:http";
import sharp from "sharp";
import {
  fixture,
  fixtureCookie,
  startMessengerFixture,
} from "../fixtures/messenger-server";
import { openHeaderMenu } from "./header-helpers";

let server: Server;
test.beforeAll(async () => {
  server = await startMessengerFixture();
});
test.afterAll(async () => {
  server?.closeAllConnections();
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
});
test.beforeEach(async ({ context }) => {
  fixture.reset();
  await context.addCookies([fixtureCookie()]);
});

test("ordinary user saves name and photo without a professional profile", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/ru/dashboard");
  await expect(
    page.getByRole("heading", { name: "Личные данные", exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Имя или название компании", { exact: true })
    .fill("Мария Коэн");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Личные данные сохранены.",
  );
  await page.reload();
  await expect(
    page.getByLabel("Имя или название компании", { exact: true }),
  ).toHaveValue("Мария Коэн");

  const upload = async (color: string) => {
    const buffer = await sharp({
      create: { width: 800, height: 600, channels: 3, background: color },
    })
      .jpeg()
      .toBuffer();
    await page
      .locator("#avatar-file")
      .setInputFiles({ name: "portrait.jpg", mimeType: "image/jpeg", buffer });
    await page
      .getByRole("dialog", { name: "Настроить аватар" })
      .getByRole("button", { name: "Сохранить аватар", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText(
      "Фотография сохранена.",
    );
  };
  await upload("#557766");
  const firstPhoto = fixture.identity!.avatar_asset_id;
  await expect(
    page.getByRole("img", { name: "Аватар", exact: true }),
  ).toHaveJSProperty("naturalWidth", 512);
  await page.reload();
  await expect(
    page.getByRole("img", { name: "Аватар", exact: true }),
  ).toHaveAttribute("src", new RegExp(firstPhoto!));
  await page.screenshot({
    path: test.info().outputPath("personal-data-desktop.png"),
    fullPage: true,
  });
  await upload("#776655");
  expect(fixture.identity!.avatar_asset_id).not.toBe(firstPhoto);
  await page
    .getByRole("button", { name: "Удалить фотографию", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Фотография удалена.");
  await page.reload();
  await expect(
    page.getByRole("img", { name: "Аватар", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Создать профиль мастера", exact: true }),
  ).toBeVisible();
  // The cabinet only offers a specialist page; the setup form stays behind it.
  await expect(
    page.getByRole("heading", { name: "Ваш профиль начинается здесь" }),
  ).toHaveCount(0);
  await page.goto("/ru/messages/new?profile=anna-fixture");
  await expect(page.locator("input[name=name], #chat-name")).toHaveValue(
    "Мария Коэн",
  );
  expect(errors).toEqual([]);
});

test("personal data navigation, stale tabs, upload feedback and mobile Hebrew", async ({
  page,
  context,
}) => {
  await page.goto("/ru");
  await openHeaderMenu(page);
  const menu = page.getByRole("dialog", { name: "Меню", exact: true });
  await expect(
    menu.getByRole("link", { name: "Настройки аккаунта", exact: true }),
  ).toHaveCount(0);
  await menu.getByRole("link", { name: "Личный кабинет", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/dashboard$/);
  await page.locator("#avatar-file").setInputFiles({
    name: "bad.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("invalid"),
  });
  // The crop dialog reports a decoding error without changing stored data.
  await expect(
    page.getByRole("dialog", { name: "Настроить аватар", exact: true }),
  ).toBeVisible();
  expect(fixture.identity).toBeNull();
  await page.keyboard.press("Escape");
  await page
    .getByLabel("Имя или название компании", { exact: true })
    .fill("Не потерять имя");
  fixture.identity = {
    display_name: "Другая вкладка",
    avatar_asset_id: null,
    revision: 1,
  };
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "другой вкладке" }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Имя или название компании", { exact: true }),
  ).toHaveValue("Не потерять имя");
  await page
    .getByRole("button", { name: "Обновить страницу", exact: true })
    .click();
  await expect(
    page.getByLabel("Имя или название компании", { exact: true }),
  ).toHaveValue("Другая вкладка");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/he/dashboard");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByLabel("שם או שם החברה", { exact: true }).fill("אנה לוי");
  await page.getByRole("button", { name: "שמירה", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("הפרטים האישיים נשמרו.");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("personal-data-he-mobile.png"),
    fullPage: true,
  });
  // Account settings moved to the settings page; old links land there.
  await page.goto("/ru/dashboard/personal");
  await expect(page).toHaveURL(/\/ru\/settings\?next=.*#account$/);
  await expect(
    page.getByRole("heading", { name: "Настройки аккаунта", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Удаление учётной записи", exact: true }),
  ).toBeVisible();
  await context.clearCookies();
  await page.goto("/ru/dashboard");
  await expect(page).toHaveURL(/\/ru\/login/);
});
