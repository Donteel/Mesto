import { expect, type Locator, type Page } from "@playwright/test";

/**
 * City and category fields are one Astryx search field that loads on first
 * touch (components/astryx/search-select.tsx). Returns its focused input.
 */
export async function openSearchSelect(page: Page, id: string) {
  const root = page.locator(`[data-search-select="${id}"]`);
  const standIn = root.locator("button.search-select-standin");
  const box = root.getByRole("combobox");
  // Before hydration the field is a plain <select>; wait for the stand-in
  // (or a search field loaded by an earlier touch) before clicking it.
  // A late navigation (after a language switch, say) can render the page
  // again with the catalog filters folded, so unfold them while waiting.
  const folded = page.locator("details.catalog-filter-toggle:not([open])", {
    has: root,
  });
  await expect(async () => {
    if (await folded.count()) await folded.locator("summary").click();
    await expect(standIn.or(box)).toBeVisible({ timeout: 1000 });
  }).toPass();
  if (await standIn.isVisible()) await standIn.click();
  else await box.click();
  // On slow CI runners another field's closing list can keep the focus for a
  // moment; a second tap on the field is what a person would do then.
  try {
    await expect(box).toBeFocused({ timeout: 2000 });
  } catch {
    await box.click();
    await expect(box).toBeFocused();
  }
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
 * Types a query and waits until the list shows its results, not the full
 * list or the previous results, so Enter picks a real match. Clearing first
 * shows the full list, which makes the change to filtered results visible.
 */
export async function searchFor(page: Page, box: Locator, query: string) {
  const options = page.getByRole("listbox").getByRole("option");
  await box.fill("");
  await expect.poll(() => options.count()).toBeGreaterThanOrEqual(20);
  await box.fill(query);
  await expect.poll(() => options.count()).toBeLessThan(20);
}

/** Adds a city to "Where I work" (an Astryx Tokenizer) by name. */
export async function addServiceCity(page: Page, query: string, name = query) {
  const box = page.locator("#service-cities").getByRole("combobox");
  await box.fill(query);
  await page
    .getByRole("listbox")
    .getByRole("option", { name, exact: true })
    .click();
  await expect(
    page.locator("#service-areas input[name=serviceCities]"),
  ).not.toHaveCount(0);
}
