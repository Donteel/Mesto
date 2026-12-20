import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test("new specialist goes through six setup screens and retains unfinished input when going back", async ({
  page,
}) => {
  const api = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (
    !api ||
    !secret ||
    !["localhost", "127.0.0.1"].includes(new URL(api).hostname)
  )
    throw new Error("Profile setup test requires disposable local Supabase");
  const admin = createClient<Database>(api, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = `setup-${randomUUID()}@mesto.test`;
  const password = `Setup-${randomUUID()}!`;
  const { data, error } = await admin.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user)
    throw error ?? new Error("Unable to create setup test account");
  try {
    await page.goto("/ru/login?intent=specialist");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Продолжить", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Создадим ваш профиль" }),
    ).toBeVisible();
    await expect(page.locator("#description")).toHaveCount(0);
    await page.getByRole("button", { name: "Далее", exact: true }).click();
    await expect(page.locator("#setup-name-error")).toBeVisible();
    await page.locator("#displayName").fill("Специалист тест");
    await page.reload();
    await expect(page.locator("#displayName")).toHaveValue("Специалист тест");
    await page.getByRole("button", { name: "Далее", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Чем вы занимаетесь", exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Чем вы занимаетесь", exact: true }),
    ).toBeVisible();
    for (const next of [
      "Где вы работаете",
      "О себе и услугах",
      "Фото или логотип",
      "Как с вами связаться",
    ]) {
      await page
        .getByRole("button", { name: "Пропустить", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: next, exact: true }),
      ).toBeVisible();
    }
    await page.locator("#phone").fill("unfinished");
    await page.getByRole("button", { name: "Назад", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Фото или логотип", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Далее", exact: true }).click();
    await expect(page.locator("#phone")).toHaveValue("unfinished");
    await page
      .getByRole("button", { name: "Добавлю позже", exact: true })
      .click();
    await expect(page).toHaveURL(/\/ru\/dashboard$/);
    await expect(
      page.getByRole("progressbar", { name: "Заполнение профиля" }),
    ).toHaveAttribute("value", "10");
    const profile = await admin
      .from("profiles")
      .select("onboarding_step,phone,slug")
      .eq("owner_id", data.user.id)
      .single();
    expect(profile.error).toBeNull();
    expect(profile.data).toEqual({
      onboarding_step: 6,
      phone: null,
      slug: "spetsialist-test",
    });
    await page.goto("/ru/dashboard/profile");
    await expect(
      page.getByRole("heading", { name: "Настройки профиля" }),
    ).toBeVisible();
  } finally {
    const deleted = await admin.auth.admin.deleteUser(data.user.id);
    if (deleted.error) throw deleted.error;
  }
});
