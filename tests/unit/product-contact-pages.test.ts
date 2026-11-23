import { beforeEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("server-only", () => ({}));

const fixture = vi.hoisted(() => ({
  requireUser: vi.fn(),
  readThread: vi.fn(),
  readProduct: vi.fn(),
  existing: null as { id: string } | null,
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not-found");
  },
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/features/messages/server", () => ({
  requireChatUser: fixture.requireUser,
  readThread: fixture.readThread,
}));
vi.mock("@/features/products/data", () => ({
  readContactProduct: fixture.readProduct,
}));
vi.mock("@/components/layout/account-shell", () => ({
  AccountShell: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/features/messages/client", () => ({
  NewMessage: ({ product }: { product?: { name: string } }) =>
    createElement("div", null, product?.name),
  ChatRoom: ({ product }: { product?: { name: string } }) =>
    createElement("div", null, product?.name),
}));
vi.mock("@/lib/supabase/public", () => ({
  publicClient: () => ({
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({
          data: { slug: "seller", display_name: "Seller" },
          error: null,
        }),
      };
      return query;
    },
  }),
}));
import Contact from "../../src/app/[locale]/(account)/messages/new/page";
import Conversation from "../../src/app/[locale]/(account)/messages/[id]/page";
const product = "b3000000-0000-4000-8000-000000000001";
const thread = "b4000000-0000-4000-8000-000000000001";
beforeEach(() => {
  vi.clearAllMocks();
  fixture.existing = null;
  fixture.requireUser.mockImplementation(async () => ({
    user: { id: "buyer" },
    client: {
      from: (table: string) => {
        const query = {
          select: () => query,
          eq: () => query,
          maybeSingle: async () => ({
            data: table === "chat_threads" ? fixture.existing : null,
            error: null,
          }),
        };
        return query;
      },
    },
  }));
  fixture.readThread.mockResolvedValue({
    id: thread,
    profileSlug: "seller",
    label: "Seller",
  });
  fixture.readProduct.mockResolvedValue({ id: product, name: "Attached item" });
});
it.each(["ru", "he"])(
  "preserves the selected product in the login return URL (%s)",
  async (locale) => {
    fixture.requireUser.mockRejectedValue(new Error("login-required"));
    await expect(
      Contact({
        params: Promise.resolve({ locale }),
        searchParams: Promise.resolve({ profile: "seller", product }),
      }),
    ).rejects.toThrow("login-required");
    expect(fixture.requireUser).toHaveBeenCalledWith(
      locale,
      `/${locale}/messages/new?profile=seller&product=${product}`,
    );
  },
);
it("keeps the product when redirecting to an existing conversation", async () => {
  fixture.existing = { id: thread };
  await expect(
    Contact({
      params: Promise.resolve({ locale: "ru" }),
      searchParams: Promise.resolve({ profile: "seller", product }),
    }),
  ).rejects.toThrow(`redirect:/ru/messages/${thread}?product=${product}`);
});
it("loads the seller's product into the first message form", async () => {
  const html = renderToStaticMarkup(
    await Contact({
      params: Promise.resolve({ locale: "ru" }),
      searchParams: Promise.resolve({ profile: "seller", product }),
    }),
  );
  expect(html).toContain("Attached item");
  expect(fixture.readProduct).toHaveBeenCalledWith("seller", product);
});
it("uses the conversation seller to load and validate a product", async () => {
  const html = renderToStaticMarkup(
    await Conversation({
      params: Promise.resolve({ locale: "he", id: thread }),
      searchParams: Promise.resolve({ product }),
    }),
  );
  expect(html).toContain("Attached item");
  expect(fixture.readProduct).toHaveBeenCalledWith("seller", product);
  expect(fixture.requireUser).toHaveBeenCalledWith(
    "he",
    `/he/messages/${thread}?product=${product}`,
  );
});
it("rejects malformed product query parameters before authentication", async () => {
  await expect(
    Contact({
      params: Promise.resolve({ locale: "ru" }),
      searchParams: Promise.resolve({
        profile: "seller",
        product: "malformed",
      }),
    }),
  ).rejects.toThrow("not-found");
  expect(fixture.requireUser).not.toHaveBeenCalled();
});
