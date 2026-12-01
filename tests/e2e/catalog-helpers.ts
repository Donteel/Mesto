import { expect, type Page } from "@playwright/test";

/** Guests see the catalog filters folded under a "Filters" toggle. */
export async function openCatalogFilters(page: Page) {
  await page.waitForLoadState("load");
  const toggle = page.locator("details.catalog-filter-toggle");
  if (!(await toggle.count())) return;
  // The catalog streams in after navigation, so retry until the form shows.
  await expect(async () => {
    if (!(await toggle.evaluate((el) => (el as HTMLDetailsElement).open)))
      await toggle.locator("summary").click();
    await expect(page.locator("form.catalog-filter")).toBeVisible({
      timeout: 1000,
    });
  }).toPass();
}
