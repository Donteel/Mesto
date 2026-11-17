import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ProductGallery } from "../../src/features/products/gallery";
const item = {
  id: "a3000000-0000-4000-8000-000000000001",
  asset_id: "a2000000-0000-4000-8000-000000000001",
  name: "Coffee & <script>",
  description: "Description",
  price_agorot: 12345,
  position: 0,
};
it("renders no heading or empty section when catalog is not configured", () => {
  expect(
    renderToStaticMarkup(
      createElement(ProductGallery, { items: [], locale: "ru" }),
    ),
  ).toBe("");
});
it("does not create a description block for whitespace-only optional text", () => {
  const html = renderToStaticMarkup(
    createElement(ProductGallery, {
      items: [{ ...item, description: " \n " }],
      locale: "ru",
    }),
  );
  expect(html).not.toMatch(/<p\b[^>]*>\s*<\/p>/);
});
it("renders a product with escaped text, exact price and seller contact", () => {
  const html = renderToStaticMarkup(
    createElement(ProductGallery, {
      items: [item],
      locale: "ru",
      contact: {
        slug: "seller",
        phone: "+972500000000",
        whatsapp: "+972500000000",
      },
    }),
  );
  expect(html).toContain("123,45");
  expect(html).toContain("Coffee &amp; &lt;script&gt;");
  expect(html).not.toContain("<script>");
  expect(html).toContain("https://wa.me/972500000000?text=");
  expect(html).toContain("tel:+972500000000");
});
it("provides localized message contact when WhatsApp is not configured", () => {
  const html = renderToStaticMarkup(
    createElement(ProductGallery, {
      items: [item],
      locale: "he",
      contact: { slug: "seller", phone: null, whatsapp: null },
    }),
  );
  expect(html).toContain("/he/messages/new?profile=seller");
  expect(html).toContain("מוצרים");
});
