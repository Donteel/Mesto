import { expect, type Page } from "@playwright/test";

/**
 * City and category fields are one Astryx search field that loads on first
 * touch (components/astryx/search-select.tsx). Returns its focused input.
 */
export async function openSearchSelect(page: Page, id: string) {
  const root = page.locator(`[data-search-select="${id}"]`);
  const standIn = root.locator("button.search-select-standin");
  if (await standIn.isVisible()) await standIn.click();
  const box = root.getByRole("combobox");
  await expect(box).toBeFocused();
  return box;
}

/** Types a query and clicks the suggestion with this exact name. */
export async function chooseSearchOption(
  page: Page,
  id: string,
  query: string,
  option: string,
) {
  const box = await openSearchSelect(page, id);
  await box.fill(query);
  await page
    .getByRole("listbox")
    .getByRole("option", { name: option, exact: true })
    .click();
  return box;
}

/**
 * Waits until the open list shows the results for the typed query rather
 * than the full list shown on focus, so Enter picks a real match.
 */
export async function waitForSearchResults(page: Page) {
  await expect
    .poll(() => page.getByRole("listbox").getByRole("option").count())
    .toBeLessThan(20);
}
