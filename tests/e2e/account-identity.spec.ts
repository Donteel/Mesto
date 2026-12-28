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

test("a client opens a page of their own and edits it in the settings", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/ru/dashboard");
  // The cabinet shows the person; nothing on it is a form.
  await expect(page.locator("main input")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "messenger-fixture@example.test",
  );
  await expect(
    page.getByRole("link", { name: /Анна Леви/ }).first(),
  ).toHaveAttribute("href", /\/ru\/messages\//);
  await expect(
    page.getByRole("link", { name: "Создать профиль мастера", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Редактировать профиль", exact: true })
    .click();
  await expect(page).toHaveURL(/\/ru\/settings\?next=.*#profile$/);
  await expect(
    page.getByRole("heading", { name: "Настройки профиля", exact: true }),
  ).toBeVisible();

  const name = page.getByLabel("Имя или название компании", { exact: true });
  const save = page
    .locator("#profile")
    .getByRole("button", { name: "Сохранить", exact: true });
  await expect(save).toBeDisabled();
  await name.fill("Мария Коэн");
  await expect(save).toBeEnabled();
  await name.fill("");
  await expect(save).toBeDisabled();
  await name.fill("Мария Коэн");
  await save.click();
  await expect(page.locator(".save-toast")).toContainText(
    "Изменения сохранены.",
  );
  await expect(save).toBeDisabled();

  const choose = async (color: string) => {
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
      .getByRole("button", { name: "Готово", exact: true })
      .click();
  };
  const avatar = page.getByRole("img", { name: "Аватар", exact: true });
  const remove = page.getByRole("button", {
    name: "Удалить фотографию",
    exact: true,
  });
  // A chosen photo waits for Save, and dropping it leaves nothing to save.
  await choose("#557766");
  await expect(avatar).toHaveAttribute("src", /^blob:/);
  // The preview is the chosen centre of the 4:3 picture, not its left edge.
  expect(
    await avatar.evaluate((image) => {
      const frame = image.parentElement!.getBoundingClientRect();
      const box = image.getBoundingClientRect();
      return Math.abs(box.x + box.width / 2 - (frame.x + frame.width / 2));
    }),
  ).toBeLessThan(2);
  expect(fixture.identity!.avatar_asset_id).toBeNull();
  await expect(save).toBeEnabled();
  await remove.click();
  await expect(avatar).toHaveCount(0);
  await expect(save).toBeDisabled();
  // Name and photo are saved together.
  await choose("#557766");
  await name.fill("Мария Леви");
  await save.click();
  await expect(page.locator(".save-toast")).toContainText(
    "Изменения сохранены.",
  );
  await expect(save).toBeDisabled();
  const firstPhoto = fixture.identity!.avatar_asset_id;
  expect(firstPhoto).toBeTruthy();
  expect(fixture.identity!.display_name).toBe("Мария Леви");
  await expect(avatar).toHaveAttribute("src", new RegExp(firstPhoto!));
  await expect(avatar).toHaveJSProperty("naturalWidth", 512);
  await page.screenshot({
    path: test.info().outputPath("settings-ru-desktop.png"),
    fullPage: true,
  });

  await page.getByRole("link", { name: "Назад", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Мария Леви",
  );
  await expect(avatar).toHaveAttribute("src", new RegExp(firstPhoto!));
  await page.screenshot({
    path: test.info().outputPath("cabinet-ru-desktop.png"),
    fullPage: true,
  });

  await page.goto("/ru/settings");
  await choose("#776655");
  await save.click();
  await expect(page.locator(".save-toast")).toContainText(
    "Изменения сохранены.",
  );
  await expect
    .poll(() => fixture.identity!.avatar_asset_id)
    .not.toBe(firstPhoto);
  await expect(save).toBeDisabled();
  await remove.click();
  expect(fixture.identity!.avatar_asset_id).toBeTruthy();
  await save.click();
  await expect(page.locator(".save-toast")).toContainText(
    "Изменения сохранены.",
  );
  await expect.poll(() => fixture.identity!.avatar_asset_id).toBeNull();
  await expect(save).toBeDisabled();
  await page.reload();
  await expect(avatar).toHaveCount(0);
  await expect(name).toHaveValue("Мария Леви");
  await page.goto("/ru/messages/new?profile=anna-fixture");
  // A known name is shown in the new chat instead of being asked again.
  await expect(page.getByText("Мария Леви").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("specialists reach every profile setting from the site settings", async ({
  page,
}) => {
  fixture.profile = { onboarding_step: 6 };
  await page.goto("/ru/settings");
  const section = page.locator("#profile");
  for (const [name, hash] of [
    ["Основное", "appearance"],
    ["Контакты и территория", "contacts"],
    ["График", "hours"],
    ["Работы и услуги", "catalog"],
    ["Видимость профиля", "profile-visibility"],
  ])
    await expect(
      section.getByRole("link", { name, exact: true }),
    ).toHaveAttribute("href", `/ru/dashboard/profile#${hash}`);
  // Their name and photo belong to the profile, so there is no second form.
  await expect(page.locator("#personal-name")).toHaveCount(0);
  await page.screenshot({
    path: test.info().outputPath("settings-specialist-ru.png"),
    fullPage: true,
  });
  for (const path of ["/ru/settings", "/he/settings"]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.screenshot({
    path: test.info().outputPath("settings-specialist-he.png"),
    fullPage: true,
  });
  fixture.profile = { onboarding_step: 2 };
  await page.goto("/ru/settings");
  await expect(section.getByRole("link")).toHaveText([
    "Продолжить регистрацию",
  ]);
  // The page is not ready yet, so the account name and photo still matter.
  await expect(section.locator("#personal-name")).toBeVisible();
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
  await page.goto("/ru/settings");
  await page.locator("#avatar-file").setInputFiles({
    name: "bad.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("invalid"),
  });
  // A file that is not a photo is refused before the crop dialog.
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Этот формат не поддерживается" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.locator("#avatar-file").setInputFiles({
    name: "broken.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]),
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
  await page
    .locator("#profile")
    .getByRole("button", { name: "Сохранить", exact: true })
    .click();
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
  await page.screenshot({
    path: test.info().outputPath("cabinet-he-mobile.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.goto("/he/settings");
  await page.getByLabel("שם או שם החברה", { exact: true }).fill("אנה לוי");
  await page
    .locator("#profile")
    .getByRole("button", { name: "שמירה", exact: true })
    .click();
  await expect(page.locator(".save-toast")).toContainText("השינויים נשמרו.");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: test.info().outputPath("settings-he-mobile.png"),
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
