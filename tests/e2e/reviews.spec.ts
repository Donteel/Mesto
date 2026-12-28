import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Browser, type Page } from "@playwright/test";
import { confirmationLink } from "./mail-helpers";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test.describe.configure({ mode: "serial" });
const api = "http://127.0.0.1:54321";
const suffix = randomUUID().slice(0, 8);
const password = "Local-Reviews-12345!";
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const slugs = {
  rated: `rated-${suffix}`,
  fresh: `fresh-${suffix}`,
  low: `low-${suffix}`,
};
const email = (who: string) => `${who}-${suffix}@mesto.test`;
const clients = Array.from({ length: 7 }, (_, n) => `client${n}`);
const people = ["rated", "fresh", "low", "admin", "guest", ...clients];
const guestText = `Приехал вовремя, сделал аккуратно ${suffix}`;
let service: SupabaseClient<Database>;
const ids = new Map<string, string>();
const signed = new Map<string, SupabaseClient<Database>>();

test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== api ||
    process.env.NEXT_PUBLIC_SITE_URL !== "http://127.0.0.1:3000"
  )
    throw new Error("Review tests only accept local Supabase");
  service = createClient<Database>(
    api,
    process.env.SUPABASE_SECRET_KEY!,
    options,
  );
  for (const who of people) {
    const created = await service.auth.admin.createUser({
      user_metadata: { consent_version: CONSENT_VERSION },
      email: email(who),
      password,
      email_confirm: true,
    });
    if (!created.data.user) throw new Error("Unable to create a fixture");
    ids.set(who, created.data.user.id);
    const client = createClient<Database>(
      api,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      options,
    );
    await client.auth.signInWithPassword({ email: email(who), password });
    signed.set(who, client);
  }
  const role = await service
    .from("account_roles")
    .insert({ user_id: ids.get("admin")!, role: "admin" });
  if (role.error) throw new Error("Unable to assign the fixture role");
  for (const who of ["rated", "fresh", "low"] as const) {
    const client = signed.get(who)!;
    const draft = await client
      .from("profiles")
      .insert({
        slug: slugs[who],
        display_name: `Мастер ${who} ${suffix}`,
        description: "Reviews fixture",
        city_code: "haifa",
        category_code: "beauty",
      })
      .select("revision")
      .single();
    if (!draft.data) throw new Error("Unable to create a page");
    const published = await client.rpc("publish_profile", {
      expected_revision: draft.data.revision,
    });
    if (published.error) throw new Error("Unable to publish a page");
  }
});

test.afterAll(async () => {
  if (!service) return;
  await signed.get("admin")?.rpc("admin_set_reviews_enabled", {
    turn_on: false,
  });
  for (const id of ids.values())
    if ((await service.auth.admin.deleteUser(id)).error)
      throw new Error("Unable to remove a fixture");
});

async function login(page: Page, who: string) {
  await page.goto("/ru/login");
  await submitLogin(page, who);
}
async function submitLogin(page: Page, who: string) {
  await page.locator("#email").fill(email(who));
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}
/** A page of its own session, closed by the caller. */
async function as(browser: Browser, who: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, who);
  return page;
}
const block = (page: Page) => page.locator('[data-slot="reviews"]');
const header = (page: Page) => page.locator(".profile-rating");
const card = (page: Page, slug: string) =>
  page.locator(`[data-impression="${slug}"]`);
const catalog = (sort = "") => `/ru?view=catalog&city=&q=${suffix}${sort}`;

test("nothing changes on the site while reviews are off", async ({
  page,
  browser,
}) => {
  await page.goto(`/ru/p/${slugs.fresh}`);
  await expect(page.locator("h1")).toContainText("Мастер fresh");
  await expect(header(page)).toHaveCount(0);
  await expect(block(page)).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("Отзывы");
  await page.goto(catalog());
  await expect(card(page, slugs.fresh)).toBeVisible();
  await expect(page.locator(".card-rating, .catalog-sort")).toHaveCount(0);

  // The staff sees the block beforehand, and the administrator turns it on.
  const admin = await as(browser, "admin");
  await admin.goto(`/ru/p/${slugs.fresh}`);
  await expect(block(admin)).toContainText("видит только команда");
  await admin.goto("/ru/admin/reviews");
  await expect(admin.locator("[data-reviews-state=off]")).toBeVisible();
  admin.once("dialog", (question) => void question.accept());
  await admin.getByRole("button", { name: "Включить отзывы" }).click();
  await expect(admin.locator("[data-reviews-state=on]")).toBeVisible();
  await admin.context().close();
});

test("a new master has a neutral label and no zero rating", async ({
  page,
}) => {
  await page.goto(`/ru/p/${slugs.fresh}`);
  await expect(header(page)).toHaveText("Пока нет отзывов");
  await expect(block(page)).toContainText("Пока нет отзывов");
  await expect(block(page)).not.toContainText(/0[.,]0/);
  await expect(page.locator(".rating-stars")).toHaveCount(0);
  await expect(page.locator(".rating-badge")).toHaveCount(0);
  expect(await page.content()).not.toContain("AggregateRating");
  await page.goto(catalog());
  await expect(card(page, slugs.fresh).locator(".card-rating")).toHaveText(
    "Пока нет отзывов",
  );
  // Nobody has a rating yet, so there is nothing to sort by.
  await expect(page.locator(".catalog-sort")).toHaveCount(0);
  await page.goto(`/he/p/${slugs.fresh}`);
  await expect(header(page)).toHaveText("עדיין אין ביקורות");
});

test("a guest has to sign in first, then writes, edits and deletes a review", async ({
  page,
}) => {
  await page.goto(`/ru/p/${slugs.fresh}`);
  await header(page).getByRole("link").click();
  await expect(page).toHaveURL(/tab=reviews/);
  await expect(block(page)).toBeInViewport();
  await block(page).getByRole("button", { name: "Оставить отзыв" }).click();
  const dialog = page.getByRole("dialog");
  // No form for a guest, only the way in, and the form opens on return.
  await expect(dialog).toHaveAccessibleName("Войдите, чтобы оставить отзыв");
  await expect(dialog.locator("form, textarea, .star-picker")).toHaveCount(0);
  await expect(
    dialog.getByRole("link", { name: "Зарегистрироваться" }),
  ).toHaveAttribute("href", /\/ru\/register\?next=/);
  await dialog.getByRole("link", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await submitLogin(page, "guest");
  await expect(page).toHaveURL(new RegExp(`/p/${slugs.fresh}\\?tab=reviews`));
  await expect(dialog).toHaveAccessibleName("Ваш отзыв");
  const publish = dialog.getByRole("button", { name: "Опубликовать" });
  // Stars are required, a text is not, but a typed one needs ten characters.
  await publish.click();
  await expect(dialog.getByRole("alert")).toHaveText("Поставьте оценку.");
  await dialog.locator(".star-picker label").nth(3).click();
  await expect(dialog.locator(".star-picker label[data-on]")).toHaveCount(4);
  await expect(dialog.locator(".star-picker")).toContainText("Хорошо");
  await dialog.locator("textarea").fill("Коротко");
  await publish.click();
  await expect(dialog.getByRole("alert")).toContainText("10 символов");
  await dialog.locator("textarea").fill(guestText);
  // Closing the window by accident keeps what was typed.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await block(page).getByRole("button", { name: "Оставить отзыв" }).click();
  await expect(dialog.locator("textarea")).toHaveValue(guestText);
  // A session that ended meanwhile does not take the text with it.
  await page.context().clearCookies();
  await publish.click();
  await expect(dialog).toHaveAccessibleName(/Войдите/);
  await dialog.getByRole("link", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await submitLogin(page, "guest");
  await expect(page).toHaveURL(new RegExp(`/p/${slugs.fresh}\\?tab=reviews`));
  await expect(dialog.locator("textarea")).toHaveValue(guestText);
  await expect(dialog.locator(".star-picker label[data-on]")).toHaveCount(4);
  await publish.click();
  await expect(dialog).toBeHidden();
  await expect(page.locator(".save-toast")).toHaveText("Отзыв опубликован");
  await expect(block(page).locator(".review-card")).toHaveCount(1);
  await expect(block(page)).toContainText(guestText);
  await expect(header(page)).toContainText("4,0");
  await expect(header(page)).toContainText("(1 отзыв)");
  await expect(block(page).locator(".reviews-average")).toContainText("4,0");
  // One review per person: the button is gone, the review can be changed.
  await expect(
    block(page).getByRole("button", { name: "Оставить отзыв" }),
  ).toHaveCount(0);
  await block(page).getByRole("button", { name: "Изменить" }).click();
  await expect(dialog).toHaveAccessibleName("Изменить отзыв");
  await dialog.locator(".star-picker label").nth(4).click();
  await dialog.getByRole("button", { name: "Сохранить" }).click();
  await expect(header(page)).toContainText("5,0");
  await expect(block(page)).toContainText("изменён");
  await expect(block(page).locator(".review-card")).toHaveCount(1);
  page.once("dialog", (question) => void question.accept());
  await block(page).getByRole("button", { name: "Удалить" }).click();
  await expect(header(page)).toHaveText("Пока нет отзывов");
  await expect(block(page).locator(".review-card")).toHaveCount(0);
  // Links are refused by the server, and the text stays in the form.
  await block(page).getByRole("button", { name: "Оставить отзыв" }).click();
  await dialog.locator(".star-picker label").first().click();
  await dialog.locator("textarea").fill("Лучше сюда: https://spam.test/x");
  await publish.click();
  await expect(dialog.getByRole("alert")).toContainText("Ссылки");
  await dialog.getByRole("button", { name: "Отмена" }).click();
  await expect(dialog).toBeHidden();
});

for (const sameBrowser of [true, false])
  test(`a new account comes back to its review: letter opened in ${sameBrowser ? "the same" : "another"} browser`, async ({
    page,
    browser,
    request,
  }) => {
    const who = `new-${sameBrowser ? "same" : "other"}`;
    await page.goto(`/ru/p/${slugs.fresh}`);
    await block(page).getByRole("button", { name: "Оставить отзыв" }).click();
    await page
      .getByRole("dialog")
      .getByRole("link", { name: "Зарегистрироваться" })
      .click();
    await expect(page).toHaveURL(/\/ru\/register\?next=/);
    await page.locator("#email").fill(email(who));
    await page.locator("#password").fill(password);
    await page.locator("#consent-terms").check();
    await page.getByRole("button", { name: "Продолжить", exact: true }).click();
    await expect(page).toHaveURL(/\/login\?notice=check-email/);
    const { data } = await service.auth.admin.listUsers({ perPage: 1000 });
    ids.set(who, data.users.find((user) => user.email === email(who))!.id);

    const link = await confirmationLink(request, email(who), new Set());
    const context = sameBrowser ? page.context() : await browser.newContext();
    const back = sameBrowser ? page : await context.newPage();
    await back.goto(link);
    if (!sameBrowser) await submitLogin(back, who);
    await expect(back.getByRole("dialog")).toHaveAccessibleName("Ваш отзыв");
    // Reloading the page does not open the form again.
    await expect(back).toHaveURL(
      new RegExp(`/p/${slugs.fresh}\\?tab=reviews$`),
    );
    if (!sameBrowser) await context.close();
  });

test("the server refuses what the page does not offer", async ({
  page,
  browser,
}) => {
  const send = (
    target: Page,
    data: unknown,
    origin = "http://127.0.0.1:3000",
  ) =>
    target.request
      .post("/api/reviews", { data, headers: { Origin: origin } })
      .then((response) => response.status());
  const review = { slug: slugs.rated, stars: 5, body: "", date: null };
  expect(await send(page, review)).toBe(401);
  const master = await as(browser, "rated");
  expect(await send(master, review)).toBe(403);
  await master.context().close();
  await login(page, "client0");
  expect(await send(page, review, "https://evil.test")).toBe(403);
  expect(await send(page, { ...review, stars: 6 })).toBe(422);
  expect(await send(page, { ...review, stars: 4.5 })).toBe(422);
  expect(await send(page, { ...review, slug: "no-such-master" })).toBe(404);
  // The counters cannot be written around the functions either.
  const direct = await signed
    .get("rated")!
    .from("published_profiles")
    .update({ rating_count: 99, rating_sum: 495 })
    .eq("slug", slugs.rated)
    .select("slug");
  expect(direct.data ?? []).toEqual([]);
  // Not staff: the panel is closed.
  await page.goto("/ru/admin/reviews");
  await expect(page.locator("main")).toBeVisible();
  await expect(
    page.locator("[data-reviews-state], [data-admin-review]"),
  ).toHaveCount(0);
});

test("ratings add up, show in the catalog and sort it", async ({ page }) => {
  // Six fives and one four: 34 / 7 = 4.857 is 4,9 with the badge.
  for (const [n, who] of clients.entries()) {
    const saved = await signed.get(who)!.rpc("save_review", {
      target_slug: slugs.rated,
      stars: n === 0 ? 4 : 5,
      review_body: `Отзыв номер ${n} от клиента ${suffix}`,
    });
    expect(saved.error).toBeNull();
  }
  for (const who of clients.slice(0, 2)) {
    const saved = await signed.get(who)!.rpc("save_review", {
      target_slug: slugs.low,
      stars: 1,
      review_body: "",
    });
    expect(saved.error).toBeNull();
  }
  await page.goto(`/ru/p/${slugs.rated}`);
  await expect(header(page)).toContainText("4,9");
  await expect(header(page)).toContainText("(7 отзывов)");
  await expect(header(page).locator(".rating-badge")).toHaveText(
    "Высокий рейтинг",
  );
  await expect(block(page).locator(".reviews-bars li")).toHaveCount(5);
  await expect(block(page).locator(".review-card")).toHaveCount(5);
  await block(page).getByRole("button", { name: "Показать ещё" }).click();
  await expect(block(page).locator(".review-card")).toHaveCount(7);
  await expect(
    block(page).getByRole("button", { name: "Показать ещё" }),
  ).toHaveCount(0);
  const markup = JSON.parse(
    (await page
      .locator('script[type="application/ld+json"]')
      .first()
      .textContent())!,
  );
  const business = markup["@graph"].find(
    (item: { "@type": string }) => item["@type"] === "ProfessionalService",
  );
  expect(business.aggregateRating).toMatchObject({
    ratingValue: 4.9,
    reviewCount: 7,
  });

  await page.goto(catalog());
  const rated = card(page, slugs.rated).locator(".card-rating");
  await expect(rated).toContainText("4,9");
  await expect(rated).toContainText("(7 отзывов)");
  await expect(rated.locator(".rating-badge")).toBeVisible();
  await expect(card(page, slugs.low).locator(".card-rating")).toContainText(
    "(2 отзыва)",
  );
  await expect(card(page, slugs.low).locator(".rating-badge")).toHaveCount(0);
  const order = () =>
    page
      .locator("[data-impression]")
      .evaluateAll((rows) =>
        rows.map((row) => row.getAttribute("data-impression")),
      );
  // A good rating lifts a master; no reviews is neutral, not a punishment.
  expect((await order())[0]).toBe(slugs.rated);
  await page.getByRole("link", { name: "По рейтингу" }).click();
  await expect(page).toHaveURL(/sort=rating/);
  await expect(page.getByRole("link", { name: "По рейтингу" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect.poll(order).toEqual([slugs.rated, slugs.fresh, slugs.low]);
  // The same card on a landing page and in a section.
  await page.goto("/ru/c/beauty");
  await expect(card(page, slugs.rated).locator(".card-rating")).toContainText(
    "4,9",
  );
});

test("a master answers once and complains but cannot moderate", async ({
  page,
}) => {
  await login(page, "rated");
  await page.goto("/ru/dashboard?tab=reviews");
  await expect(page.locator(".profile-tabs [aria-current=page]")).toHaveText(
    "Отзывы",
  );
  await expect(
    block(page).getByRole("button", { name: "Попросить отзыв" }),
  ).toBeVisible();
  const review = block(page).locator(".review-card").first();
  for (const name of ["Удалить", "Изменить", "Скрыть"])
    await expect(review.getByRole("button", { name })).toHaveCount(0);
  await review.getByRole("button", { name: "Ответить" }).click();
  await review.locator("textarea").fill("Спасибо, приходите ещё!");
  await review.getByRole("button", { name: "Опубликовать" }).click();
  await expect(review).toContainText("Ответ специалиста");
  await expect(review.getByRole("button", { name: "Ответить" })).toHaveCount(0);
  await review.getByRole("button", { name: "Изменить ответ" }).click();
  await review.locator("textarea").fill("Спасибо за отзыв!");
  await review.getByRole("button", { name: "Опубликовать" }).click();
  await expect(review.locator(".review-reply")).toContainText(
    "Спасибо за отзыв!",
  );
  await review.getByRole("button", { name: "Пожаловаться" }).click();
  const dialog = page.getByRole("dialog", { name: "Жалоба на отзыв" });
  await expect(dialog.getByRole("radio")).toHaveCount(6);
  await dialog.getByLabel("Ложная информация").check();
  await dialog.getByRole("button", { name: "Отправить жалобу" }).click();
  await expect(dialog.getByRole("status")).toBeVisible();
  await dialog
    .getByRole("button", { name: "Закрыть", exact: true })
    .last()
    .click();
  // Own public page: no form to rate oneself, and the complaint hid nothing.
  await page.goto(`/ru/p/${slugs.rated}`);
  await expect(header(page)).toContainText("(7 отзывов)");
  await expect(
    block(page).getByRole("button", { name: "Оставить отзыв" }),
  ).toHaveCount(0);
  await expect(block(page)).toContainText("Спасибо за отзыв!");
});

test("the staff hides, restores and deletes, and the rating follows", async ({
  page,
}) => {
  await login(page, "admin");
  await page.goto("/ru/admin/reviews?filter=reported");
  const row = page.locator("[data-admin-review]");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Ложная информация");
  await expect(row).toContainText("от специалиста");
  const id = await row.getAttribute("data-admin-review");
  await row.getByLabel("Причина скрытия").fill("Проверяем жалобу");
  await row.getByRole("button", { name: "Скрыть" }).click();
  await expect(row).toHaveCount(0);
  await page.goto(`/ru/p/${slugs.rated}`);
  await expect(header(page)).toContainText("(6 отзывов)");
  await page.goto("/ru/admin/reviews?filter=hidden");
  const hidden = page.locator(`[data-admin-review="${id}"]`);
  await expect(hidden).toContainText("Проверяем жалобу");
  await hidden.getByRole("button", { name: "Восстановить" }).click();
  await expect(hidden).toHaveCount(0);
  await page.goto(`/ru/p/${slugs.rated}`);
  await expect(header(page)).toContainText("(7 отзывов)");
  // By stars: the only four of this master.
  await page.goto("/ru/admin/reviews?stars=4");
  await expect(page.locator("[data-admin-review]")).toHaveCount(1);
  page.once("dialog", (question) => void question.accept());
  await page
    .locator("[data-admin-review]")
    .getByRole("button", { name: "Удалить" })
    .click();
  await expect(page.locator("[data-admin-review]")).toHaveCount(0);
  await page.goto(`/ru/p/${slugs.rated}`);
  await expect(header(page)).toContainText("5,0");
  await expect(header(page)).toContainText("(6 отзывов)");
});

for (const [locale, theme] of [
  ["ru", "light"],
  ["he", "dark"],
] as const)
  test(`fits a phone: ${locale}, ${theme}`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 360, height: 640 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const open = async () => {
      await page.goto(`/${locale}/p/${slugs.rated}?tab=reviews`);
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
      }, theme);
      await expect(block(page)).toBeVisible();
    };
    await open();
    await block(page).locator(".review-write").tap();
    await expect(page.locator(".review-sign-in a")).toHaveCount(2);
    if (process.env.SHOTS)
      await page.screenshot({ path: `${process.env.SHOTS}/${locale}.png` });
    await login(page, "guest");
    await open();
    const overflow = () =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
    expect(await overflow()).toBeLessThanOrEqual(0);
    // The active tab is not cut off at the edge of the row of tabs.
    const tab = (await page
      .locator(".profile-tabs [aria-current=page]")
      .boundingBox())!;
    expect(tab.x).toBeGreaterThanOrEqual(0);
    expect(tab.x + tab.width).toBeLessThanOrEqual(360);
    await block(page).locator(".review-write").tap();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const stars = dialog.locator(".star-picker label");
    const [first, last] = [
      (await stars.first().boundingBox())!,
      (await stars.last().boundingBox())!,
    ];
    // One star is on the reading side: left in Russian, right in Hebrew.
    expect(first.x < last.x).toBe(locale === "ru");
    expect(first.width).toBeGreaterThanOrEqual(44);
    expect(first.height).toBeGreaterThanOrEqual(44);
    await stars.nth(4).tap();
    await expect(dialog.locator(".star-picker label[data-on]")).toHaveCount(5);
    // The publish button can be reached on a low screen.
    const submit = dialog.locator('button[type="submit"]');
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeInViewport();
    const box = (await dialog.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(641);
    await page.goto(`/${locale}?view=catalog&city=&q=${suffix}`);
    await expect(card(page, slugs.rated).locator(".card-rating")).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
    await context.close();
  });
