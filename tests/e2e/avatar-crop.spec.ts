import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test("avatar crop is explicit, keeps the selected region and permits replacing or cancelling a photo", async ({
  page,
}) => {
  const api = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (
    !api ||
    !secret ||
    !["localhost", "127.0.0.1"].includes(new URL(api).hostname)
  )
    throw new Error("Avatar test requires disposable local Supabase");
  const admin = createClient<Database>(api, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = `avatar-${randomUUID()}@mesto.test`;
  const password = `Avatar-${randomUUID()}!`;
  const { data, error } = await admin.auth.admin.createUser({
    user_metadata: { consent_version: CONSENT_VERSION },
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user)
    throw error ?? new Error("Unable to create avatar test account");
  const userId = data.user.id;
  try {
    const inserted = await admin.from("profiles").insert({
      owner_id: userId,
      slug: `avatar-${randomUUID()}`,
      display_name: "Avatar test",
    });
    expect(inserted.error).toBeNull();
    await page.goto("/ru/login?intent=specialist");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Продолжить", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Настройки профиля" }),
    ).toBeVisible();
    const pixels = Buffer.alloc(800 * 400 * 3);
    for (let y = 0; y < 400; y++)
      for (let x = 0; x < 800; x++)
        pixels[(y * 800 + x) * 3 + (x < 400 ? 0 : 2)] = 255;
    const png = await sharp(pixels, {
      raw: { width: 800, height: 400, channels: 3 },
    })
      .png()
      .toBuffer();
    const file = { name: "split.png", mimeType: "image/png", buffer: png };
    const modal = page.getByRole("dialog", { name: "Настроить аватар" });
    await page.locator("#avatar-file").setInputFiles(file);
    await expect(modal).toBeVisible();
    const nativeDefaults = await modal
      .getByRole("group", { name: "Кадр аватара", exact: true })
      .evaluate((element) => {
        const touch = new Event("touchmove", {
          bubbles: true,
          cancelable: true,
        });
        const gesture = new Event("gesturechange", {
          bubbles: true,
          cancelable: true,
        });
        element.dispatchEvent(touch);
        element.dispatchEvent(gesture);
        return {
          touch: touch.defaultPrevented,
          gesture: gesture.defaultPrevented,
        };
      });
    expect(nativeDefaults).toEqual({ touch: true, gesture: true });
    await modal.getByRole("button", { name: "Отмена", exact: true }).click();
    await expect(modal).toHaveCount(0);
    expect(
      (
        await admin
          .from("profiles")
          .select("avatar_asset_id")
          .eq("owner_id", userId)
          .single()
      ).data?.avatar_asset_id,
    ).toBeNull();
    await page.locator("#avatar-file").setInputFiles(file);
    await expect(modal.getByRole("slider")).toHaveCount(0);
    await expect(modal.locator("[data-avatar-grid]")).toBeVisible();
    const frame = modal.getByRole("group", {
      name: "Кадр аватара",
      exact: true,
    });
    await frame.focus();
    for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowRight");
    const frameBounds = await frame.boundingBox();
    const crossBounds = await modal
      .getByRole("button", { name: "Убрать выбранное фото" })
      .boundingBox();
    expect(crossBounds!.y + crossBounds!.height + 16).toBeLessThanOrEqual(
      frameBounds!.y,
    );
    await modal
      .getByRole("button", { name: "Сохранить аватар", exact: true })
      .click();
    await expect(modal).toHaveCount(0);
    const avatar = await admin
      .from("profiles")
      .select("avatar_asset_id")
      .eq("owner_id", userId)
      .single();
    expect(avatar.data?.avatar_asset_id).toBeTruthy();
    const response = await page.request.get(
      `/api/profile-images/${avatar.data!.avatar_asset_id}`,
    );
    expect(response.status()).toBe(200);
    const stats = await sharp(await response.body()).stats();
    expect(stats.channels[0].mean).toBeGreaterThan(240);
    expect(stats.channels[2].mean).toBeLessThan(15);
    await expect(
      page.locator('[data-profile-image-picker="avatar"] img'),
    ).toHaveAttribute(
      "src",
      `/api/profile-images/${avatar.data!.avatar_asset_id}`,
    );
    // The reason is named, and a phone's HEIC opens although Chrome cannot
    // read it.
    await page.locator("#cover-file").setInputFiles({
      name: "cover.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("GIF89a not a photo"),
    });
    await expect(
      page.getByText("Этот формат не поддерживается."),
    ).toBeVisible();
    await page.locator("#cover-file").setInputFiles({
      name: "IMG_0001.HEIC",
      mimeType: "image/heic",
      buffer: await readFile(
        new URL("../fixtures/portfolio.heic", import.meta.url),
      ),
    });
    const coverModal = page.getByRole("dialog", { name: "Настроить обложку" });
    const coverFrame = await coverModal
      .getByRole("group", { name: "Кадр обложки", exact: true })
      .boundingBox();
    expect(coverFrame!.width / coverFrame!.height).toBeCloseTo(16 / 9, 1);
    await coverModal
      .getByRole("button", { name: "Сохранить обложку", exact: true })
      .click();
    await expect(coverModal).toHaveCount(0);
    const coverRecord = await admin
      .from("profiles")
      .select("cover_asset_id")
      .eq("owner_id", userId)
      .single();
    await expect(
      page.locator('[data-profile-image-picker="cover"] img'),
    ).toHaveAttribute(
      "src",
      `/api/profile-images/${coverRecord.data!.cover_asset_id}`,
    );
    await page.reload();
    await expect(
      page.locator('[data-profile-image-picker="avatar"] img'),
    ).toBeVisible();
    await expect(
      page.locator('[data-profile-image-picker="cover"] img'),
    ).toBeVisible();
    await page.locator("#avatar-file").setInputFiles(file);
    const blue = await sharp({
      create: { width: 600, height: 900, channels: 3, background: "blue" },
    })
      .png()
      .toBuffer();
    await modal.getByRole("button", { name: "Убрать выбранное фото" }).click();
    await expect(modal).toHaveCount(0);
    await page
      .locator("#avatar-file")
      .setInputFiles({ name: "new.png", mimeType: "image/png", buffer: blue });
    await expect(
      modal.getByRole("button", { name: "Сохранить аватар", exact: true }),
    ).toBeEnabled();
    await page.keyboard.press("Escape");
    await expect(modal).toHaveCount(0);
    expect(
      (
        await admin
          .from("profiles")
          .select("avatar_asset_id")
          .eq("owner_id", userId)
          .single()
      ).data?.avatar_asset_id,
    ).toBe(avatar.data!.avatar_asset_id);
  } finally {
    const profile = await admin
      .from("profiles")
      .select("id")
      .eq("owner_id", userId)
      .maybeSingle();
    const assets = profile.data
      ? await admin
          .from("profile_assets")
          .select("object_path")
          .eq("profile_id", profile.data.id)
      : null;
    const deleted = await admin.auth.admin.deleteUser(userId);
    if (deleted.error) throw deleted.error;
    if (assets?.data?.length) {
      const removed = await admin.storage
        .from("profile-images")
        .remove(assets.data.map((asset) => asset.object_path));
      if (removed.error) throw removed.error;
    }
  }
});
