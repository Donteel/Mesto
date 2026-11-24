import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ChatAvatar } from "@/features/messages/messenger-ui";
import { AttachedProduct } from "@/features/products/attachment";
import { productAttachmentSchema } from "@/features/products/schema";

const assetId = "c2000000-0000-4000-8000-000000000001";
const product = {
  id: "c3000000-0000-4000-8000-000000000001",
  asset_id: assetId,
  name: "Ваза <test>",
  description: "Керамика ручной работы",
  price_agorot: 12345,
  profile_slug: "anna-seller",
};
it("uses the published peer avatar instead of always showing initials", () => {
  const html = renderToStaticMarkup(
    createElement(ChatAvatar, { label: "Анна Леви", assetId }),
  );
  expect(html).toContain(`/api/public-images/${assetId}`);
  expect(html).toContain("<img");
});
it("keeps initials when the peer has no published photo", () => {
  const html = renderToStaticMarkup(
    createElement(ChatAvatar, { label: "Анна Леви" }),
  );
  expect(html).toContain("АЛ");
  expect(html).not.toContain("<img");
});
it("opens attached products as a dialog without a seller navigation link", () => {
  const html = renderToStaticMarkup(
    createElement(AttachedProduct, { product, locale: "ru" }),
  );
  expect(html).toContain('aria-haspopup="dialog"');
  expect(html).toContain("<button");
  expect(html).not.toContain("href=");
  expect(html).toContain("Ваза &lt;test&gt;");
});
it("retains snapshot descriptions and accepts older attachments without them", () => {
  expect(productAttachmentSchema.parse(product).description).toBe(
    "Керамика ручной работы",
  );
  expect(
    productAttachmentSchema.safeParse({ ...product, description: undefined })
      .success,
  ).toBe(true);
});
