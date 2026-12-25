import { expect, type Page } from "@playwright/test";

export async function openHeaderMenu(page: Page) {
  const trigger = page.locator("[data-header-menu-trigger]");
  if ((await trigger.getAttribute("aria-expanded")) !== "true")
    await trigger.click();
  await expect(
    page.getByRole("dialog", { name: /^(Меню|תפריט)$/ }),
  ).toBeVisible();
  await expect(page.getByRole("dialog", { name: /^(Меню|תפריט)$/ })).toHaveCSS(
    "opacity",
    "1",
  );
}

export async function openSettingsPage(page: Page) {
  if (/\/(ru|he)\/settings(?:[?#]|$)/.test(page.url())) return;
  await openHeaderMenu(page);
  await page
    .getByRole("dialog")
    .getByRole("link", { name: /^(Настройки|הגדרות)$/ })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /^(Настройки|הגדרות)$/,
  );
}

export async function returnFromSettings(page: Page) {
  await page
    .getByRole("main")
    .getByRole("link", { name: /^(Назад|חזרה)$/ })
    .click();
  await expect(page).not.toHaveURL(/\/(ru|he)\/settings(?:[?#]|$)/);
}

export async function switchSiteLanguage(page: Page, language: string) {
  await openSettingsPage(page);
  await page.getByRole("link", { name: language, exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "lang",
    language === "עברית" ? "he" : "ru",
  );
  await returnFromSettings(page);
}

export async function setSiteTheme(page: Page, label: string) {
  await openSettingsPage(page);
  // The header has the same switch.
  await page
    .getByRole("main")
    .getByRole("button", { name: label, exact: true })
    .click();
  await returnFromSettings(page);
}

export async function setSitePalette(page: Page, label: string) {
  await openSettingsPage(page);
  await page.getByRole("button", { name: label, exact: true }).click();
  await returnFromSettings(page);
}

// Sign-out lives in the header menu, not on the dashboard page.
export async function signOutFromMenu(page: Page) {
  await openHeaderMenu(page);
  await page
    .getByRole("dialog", { name: /^(Меню|תפריט)$/ })
    .getByRole("button", { name: /^(Выйти|יציאה)$/ })
    .click();
  // The header outlives the page, so the menu must not stay open over login.
  await expect(page).toHaveURL(/\/(ru|he)\/login(?:[?#]|$)/);
  await expect(
    page.getByRole("dialog", { name: /^(Меню|תפריט)$/ }),
  ).toHaveCount(0);
}

// The signed-in email is shown in the header menu, not on the dashboard page.
export async function expectMenuEmail(page: Page, email: string) {
  await openHeaderMenu(page);
  await expect(
    page
      .getByRole("dialog", { name: /^(Меню|תפריט)$/ })
      .getByText(email, { exact: true }),
  ).toBeVisible();
}
