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
