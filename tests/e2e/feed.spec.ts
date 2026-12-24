import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, type Page } from "@playwright/test";
import { chooseSearchOption } from "./search-select-helpers";
import type { Database } from "../../src/types/database";
import { CONSENT_VERSION } from "../../src/features/consent/version";

test.describe.configure({ mode: "serial" });
const api = "http://127.0.0.1:54321";
const suffix = randomUUID().slice(0, 8);
const slug = `feed-${suffix}`;
const password = "Local-Feed-12345!";
const emails = {
  owner: `${slug}@mesto.test`,
  reader: `reader-${slug}@mesto.test`,
  admin: `admin-${slug}@mesto.test`,
};
const asked = `Как подготовить стены к покраске ${suffix}?`;
const newsText = `Уходим в отпуск с 1 по 7 января, запись на после праздников открыта ${suffix}`;
const workText = `Свежая работа: покраска стены в гостиной ${suffix}`;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
let service: SupabaseClient<Database>;
let owner: SupabaseClient<Database>;
let reader: SupabaseClient<Database>;
const ids: string[] = [];
const question = {
  slug: `q-${slug}`,
  title: `Сколько стоит проверить карточку ${suffix}?`,
  answer: `Ответ команды для карточки в ленте ${suffix}`,
};
const news = {
  id: randomUUID(),
  title: `Новость для ленты ${suffix}`,
  body: `Начало новости сайта ${suffix}`,
  titleHe: `חדשות לפיד ${suffix}`,
  bodyHe: `תחילת החדשות ${suffix}`,
};
let profileId = "";

test.beforeAll(async () => {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL !== api ||
    process.env.NEXT_PUBLIC_SITE_URL !== "http://127.0.0.1:3000"
  )
    throw new Error("Feed tests only accept local Supabase");
  service = createClient<Database>(
    api,
    process.env.SUPABASE_SECRET_KEY!,
    options,
  );
  for (const email of Object.values(emails)) {
    const created = await service.auth.admin.createUser({
      user_metadata: { consent_version: CONSENT_VERSION },
      email,
      password,
      email_confirm: true,
    });
    if (!created.data.user) throw new Error("Unable to create feed fixture");
    ids.push(created.data.user.id);
  }
  if (
    (
      await service
        .from("account_roles")
        .insert({ user_id: ids[2], role: "admin" })
    ).error
  )
    throw new Error("Unable to assign fixture role");
  owner = createClient<Database>(
    api,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  reader = createClient<Database>(
    api,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    options,
  );
  await owner.auth.signInWithPassword({ email: emails.owner, password });
  await reader.auth.signInWithPassword({ email: emails.reader, password });
  const draft = await owner
    .from("profiles")
    .insert({
      slug,
      display_name: `Мастер ${suffix}`,
      description: "Feed fixture",
      city_code: "haifa",
      category_code: "beauty",
    })
    .select("id,revision")
    .single();
  if (!draft.data) throw new Error("Unable to create feed profile");
  profileId = draft.data.id;
  const published = await owner.rpc("publish_profile", {
    expected_revision: draft.data.revision,
  });
  if (published.error) throw new Error("Unable to publish feed fixture");
});

test.afterAll(async () => {
  if (!service) return;
  const media = await service
    .from("feed_post_media")
    .select("object_path")
    .eq("profile_id", profileId);
  const paths = (media.data ?? []).map((row) => row.object_path);
  if (paths.length) await service.storage.from("post-media").remove(paths);
  await service.from("qa_questions").delete().eq("slug", question.slug);
  await service.from("news_posts").delete().eq("id", news.id);
  await service.from("qa_questions").delete().eq("title", asked);
  for (const id of ids)
    if ((await service.auth.admin.deleteUser(id)).error)
      throw new Error("Unable to remove feed fixture");
});

async function login(page: Page, email: string) {
  await page.goto("/ru/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test("a master writes plain posts and marks one as an offer", async ({
  page,
}) => {
  await login(page, emails.owner);
  await page.goto("/ru/dashboard");
  const section = page.locator('[data-slot="posts"]');
  await expect(section.getByRole("heading", { name: "Записи" })).toBeVisible();

  // One kind of post: no tabs and no language choice.
  await section.getByRole("button", { name: "Что у вас нового?" }).click();
  const dialog = page.getByRole("dialog", { name: "Пост в ленту" });
  // Centred on a computer, not stuck to the top corner.
  const box = (await dialog.boundingBox())!;
  const { width, height } = page.viewportSize()!;
  expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(12);
  expect(Math.abs(box.y + box.height / 2 - height / 2)).toBeLessThan(12);
  await expect(dialog.getByRole("radio")).toHaveCount(0);
  await expect(dialog.locator("select")).toHaveCount(0);
  const publish = dialog.getByRole("button", { name: "Опубликовать" });
  await expect(publish).toBeDisabled();
  await dialog.locator("textarea").fill(newsText);
  await expect(dialog.locator('input[type="date"]')).toHaveCount(0);
  await dialog.getByLabel("Это акция").check();
  await expect(dialog.locator('input[type="date"]')).toBeVisible();
  await dialog.locator('input[name="price"]').fill("150");
  await publish.click();
  await expect(dialog).toBeHidden();
  const first = section.locator("[data-own-post]").first();
  await expect(first).toContainText(newsText);
  await expect(first).toContainText("Акция");
  await expect(first).toContainText("от 150");

  // A plain post with a photo has no badge.
  await section.getByRole("button", { name: "Что у вас нового?" }).click();
  await dialog.locator("textarea").fill(workText);
  const photo = await sharp({
    create: { width: 900, height: 700, channels: 3, background: "#2d6a4f" },
  })
    .jpeg()
    .toBuffer();
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "work.jpg",
    mimeType: "image/jpeg",
    buffer: photo,
  });
  await expect(dialog.locator("[data-busy]")).toHaveCount(0, {
    timeout: 30_000,
  });
  // Closing by accident does not throw away the photo without a question.
  page.once("dialog", (question) => {
    expect(question.message()).toContain("фото не сохранятся");
    void question.dismiss();
  });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".feed-upload")).toHaveCount(1);
  await publish.click();
  await expect(dialog).toBeHidden();
  await expect(section.locator("[data-own-post]")).toHaveCount(2);
  const second = section.locator("[data-own-post]").first();
  await expect(second).toContainText(workText);
  await expect(second.locator(".feed-kind")).toHaveCount(0);

  // The keyboard goes back to the control that opened the dialog or the menu,
  // and a dialog with nothing to lose closes without a question.
  const prompt = section.getByRole("button", { name: "Что у вас нового?" });
  await prompt.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(prompt).toBeFocused();
  const menu = second.getByRole("button", { name: "Действия с постом" });
  await menu.click();
  await expect(second.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await menu.click();
  await second.getByRole("menuitem", { name: "Изменить" }).click();
  const edit = page.locator("dialog.feed-dialog[open]");
  await edit.locator("textarea").fill(`${workText} — правка`);
  page.once("dialog", (question) => void question.dismiss());
  await edit.getByRole("button", { name: "Закрыть" }).click();
  await expect(edit.locator("textarea")).toHaveValue(`${workText} — правка`);
  page.once("dialog", (question) => void question.accept());
  await page.keyboard.press("Escape");
  await expect(edit).toHaveCount(0);
  await expect(menu).toBeFocused();
});

test("posts are plain: no contact buttons, the author leads to the page, likes work", async ({
  page,
}) => {
  await page.goto(`/ru/p/${slug}`);
  const block = page.locator('[data-slot="posts"]');
  await expect(block.getByRole("heading", { name: "Записи" })).toBeVisible();
  const news = block.locator("[data-post]", { hasText: newsText });
  await expect(news).toBeVisible();
  await expect(news.locator('a[href*="wa.me"], a[href^="tel:"]')).toHaveCount(
    0,
  );
  await expect(news.getByRole("link", { name: /Написать/ })).toHaveCount(0);

  // A guest sees the feed; the photo is served and the author opens the page.
  await page.goto("/ru/feed");
  const card = page.locator("[data-post]", { hasText: workText });
  await expect(card).toBeVisible();
  const image = card.locator("img").last();
  await expect(image).toHaveJSProperty("complete", true);
  expect(
    await image.evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(0);
  await card
    .getByRole("link", { name: `Мастер ${suffix}` })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`/ru/p/${slug}$`));

  await login(page, emails.reader);
  await page.goto("/ru/feed");
  const like = page
    .locator("[data-post]", { hasText: workText })
    .getByRole("button", { name: "Нравится" });
  await like.click();
  await expect(
    page
      .locator("[data-post]", { hasText: workText })
      .getByRole("button", { name: "Убрать отметку" }),
  ).toHaveAttribute("aria-pressed", "true");
  // The heart turns at once; the count follows the server.
  await expect
    .poll(async () => {
      const own = await owner.rpc("own_feed_posts", { page_size: 10 });
      return own.data?.find((post) => post.body === workText)?.like_count;
    })
    .toBe(1);
});

test("the feed shows a question card that opens the original question", async ({
  page,
}) => {
  const created = await service
    .from("qa_questions")
    .insert({
      slug: question.slug,
      locale: "ru",
      section: "home",
      title: question.title,
      status: "published",
    })
    .select("id")
    .single();
  expect(created.error).toBeNull();
  const answered = await service.from("qa_answers").insert({
    question_id: created.data!.id,
    author_kind: "team",
    body: question.answer,
    status: "published",
  });
  expect(answered.error).toBeNull();
  const card = page.locator(`[data-question="${question.slug}"]`);

  // Offers and the Hebrew feed do not show a Russian question.
  await page.goto("/ru/feed?kind=offer");
  await expect(page.locator("[data-question]")).toHaveCount(0);
  await page.goto("/he/feed");
  await expect(page.locator("h1")).toBeVisible();
  await expect(card).toHaveCount(0);

  await page.goto("/ru/feed");
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("Вопрос");
  await expect(card).toContainText(question.answer);
  await expect(card).toContainText("1 ответ");
  // The whole card is the link, not only its title.
  await card.click({ position: { x: 30, y: 12 } });
  await expect(page).toHaveURL(new RegExp(`/ru/questions/${question.slug}$`));
  await expect(page.locator("h1")).toHaveText(question.title);
});

test("a guest's question reaches the master of that category", async ({
  page,
}) => {
  const category = await service
    .from("categories")
    .select("name_ru")
    .eq("code", "beauty")
    .single();
  await page.goto("/ru/questions/ask");
  await page.locator('input[name="title"]').fill(asked);
  await chooseSearchOption(
    page,
    "question-category",
    category.data!.name_ru,
    category.data!.name_ru,
  );
  await page.getByRole("button", { name: "Отправить вопрос" }).click();
  await expect(page.getByText("Вопрос опубликован.")).toBeVisible();

  await login(page, emails.owner);
  await page.goto("/ru/dashboard");
  const block = page.locator('[data-slot="questions"]');
  await expect(block).toContainText("Пока без ответа");
  await block.getByRole("link", { name: asked }).click();
  await expect(page).toHaveURL(/#your-answer$/);
  await page
    .locator('textarea[name="body"]')
    .fill("Снимите старую краску, зашпаклюйте и загрунтуйте стены.");
  await page.getByRole("button", { name: "Опубликовать ответ" }).click();
  await expect(page.getByText("Снимите старую краску")).toBeVisible();

  // An answered question leaves the cabinet.
  await page.goto("/ru/dashboard");
  await expect(page.locator("#profile-name")).toBeVisible();
  await expect(page.locator('[data-slot="questions"]')).toHaveCount(0);
});

test("site news follows a master's post and its own publication", async ({
  page,
}) => {
  const assetId = randomUUID();
  const path = `${news.id}/${assetId}.webp`;
  const image = await sharp({
    create: { width: 1200, height: 630, channels: 3, background: "#6f8f7a" },
  })
    .webp()
    .toBuffer();
  const document = (text: string) => ({
    version: 1,
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text }] },
      {
        type: "newsImage",
        attrs: { assetId, width: 1200, height: 630, caption: "", alt: "" },
      },
    ],
  });
  const content = {
    id: news.id,
    title: news.title,
    body: news.body,
    title_he: news.titleHe,
    body_he: news.bodyHe,
    document_ru: document(news.body),
    document_he: document(news.bodyHe),
  };
  for (const saved of [
    await service.from("news_posts").insert(content),
    await service.from("news_assets").insert({
      id: assetId,
      news_id: news.id,
      object_path: path,
      status: "ready",
      width: 1200,
      height: 630,
      byte_size: image.length,
    }),
    await service.storage
      .from("news-images")
      .upload(path, image, { contentType: "image/webp" }),
  ])
    expect(saved.error).toBeNull();
  const card = page.locator(`[data-news="${news.id}"]`);

  // A draft stays out of the feed.
  await page.goto("/ru/feed");
  await expect(page.locator("h1")).toBeVisible();
  await expect(card).toHaveCount(0);

  for (const saved of [
    await service.from("published_news").insert(content),
    await service
      .from("news_asset_refs")
      .insert({ news_id: news.id, asset_id: assetId, snapshot: true }),
  ])
    expect(saved.error).toBeNull();
  await page.goto("/ru/feed?kind=offer");
  await expect(page.locator("[data-news]")).toHaveCount(0);
  await page.goto("/he/feed");
  await expect(card).toContainText(news.titleHe);

  await page.goto("/ru/feed");
  // The newest thing in the feed, and still a master's post goes first.
  const cards = page.locator(".feed-list article");
  await expect(cards.first()).toHaveAttribute("data-post", /.+/);
  const order = await cards.evaluateAll((all) =>
    all.map((el) => (el as HTMLElement).dataset.news ?? null),
  );
  expect(order.indexOf(news.id)).toBeGreaterThan(0);
  await expect(card).toContainText("Команда Mesto");
  await expect(card).toContainText(news.body);
  await expect
    .poll(() =>
      card
        .locator("img")
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBe(1200);
  await card.click({ position: { x: 30, y: 12 } });
  await expect(page).toHaveURL(new RegExp(`/ru/news/${news.id}$`));
  await expect(page.locator("h1")).toHaveText(news.title);

  // Taken off publication: gone from the feed too.
  await service.from("published_news").delete().eq("id", news.id);
  await page.goto("/ru/feed");
  await expect(page.locator("h1")).toBeVisible();
  await expect(card).toHaveCount(0);
  await service.storage.from("news-images").remove([path]);
  await service.from("news_assets").delete().eq("id", assetId);
});

test("an admin hides a reported post and the master is told why", async ({
  page,
}) => {
  const own = await owner.rpc("own_feed_posts", { page_size: 10 });
  const target = own.data!.find((post) => post.body === newsText)!;
  expect(
    (
      await reader.rpc("report_feed_post", {
        target_post: target.id,
        report_reason: "spam",
        report_note: "",
      })
    ).error,
  ).toBeNull();

  await login(page, emails.admin);
  await page.goto("/ru/admin/feed?filter=reported");
  const row = page.locator(`[data-admin-post="${target.short_id}"]`);
  await expect(row).toContainText("жалоб: 1");
  await row.getByLabel("Причина для мастера").fill("Реклама не по теме");
  await row.getByRole("button", { name: "Скрыть" }).click();
  await expect(
    page.locator(`[data-admin-post="${target.short_id}"]`),
  ).toHaveCount(0);

  await page.goto(`/ru/p/${slug}`);
  await expect(page.locator("[data-post]", { hasText: newsText })).toHaveCount(
    0,
  );
  const hidden = await owner.rpc("own_feed_posts", { page_size: 10 });
  expect(hidden.data?.find((post) => post.id === target.id)?.status).toBe(
    "hidden",
  );
  const team = await owner
    .from("chat_threads")
    .select("id")
    .eq("team", true)
    .single();
  const messages = await owner
    .from("chat_messages")
    .select("body")
    .eq("thread_id", team.data!.id);
  expect(
    messages.data?.some((message) =>
      message.body.includes("Реклама не по теме"),
    ),
  ).toBe(true);
});
