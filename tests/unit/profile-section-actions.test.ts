import { beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const fixtures = vi.hoisted(() => ({
  rpc: vi.fn(),
  current: vi.fn(),
  user: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/auth/session", () => ({ requireUser: fixtures.user }));
vi.mock("@/features/uploads/storage.server", () => ({
  cleanupProfileAssets: async () => {},
}));
vi.mock("@/features/works/storage.server", () => ({
  cleanupWorkAssets: async () => {},
}));
vi.mock("@/features/products/storage.server", () => ({
  cleanupProductAssets: async () => {},
}));
import { saveProfileSection } from "@/features/profiles/section-actions";

beforeEach(() => {
  vi.clearAllMocks();
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: fixtures.current,
  };
  fixtures.user.mockResolvedValue({
    user: { id: "owner" },
    client: { from: () => query, rpc: fixtures.rpc },
  });
  fixtures.current.mockResolvedValue({
    data: {
      id: "profile",
      slug: "anna",
      display_name: "Anna",
      description: "Saved appearance",
      category_code: "beauty",
      phone: null,
      whatsapp: null,
      theme_color: "#245C46",
      working_hours: null,
      service_country: true,
      service_city_codes: [],
      service_region_codes: [],
      revision: 7,
    },
    error: null,
  });
  fixtures.rpc.mockResolvedValue({ data: 8, error: null });
});

it("saves only contacts and ignores invalid unsaved appearance fields", async () => {
  const form = new FormData();
  Object.entries({
    section: "contacts",
    revision: "7",
    phone: "0501234567",
    whatsapp: "",
    serviceCountry: "true",
    slug: "invalid/slug",
    description: "Unsaved appearance",
  }).forEach(([k, v]) => form.set(k, v));
  const result = await saveProfileSection("ru", { status: "idle" }, form);
  expect(result.status).toBe("saved");
  expect(result.saved?.fields.description).toBe("Saved appearance");
  expect(result.saved?.fields.phone).toBe("+972501234567");
  expect(fixtures.rpc).toHaveBeenCalledWith("save_profile_section", {
    expected_revision: 7,
    section: "contacts",
    changes: {
      phone: "+972501234567",
      whatsapp: null,
      service_country: true,
      service_city_codes: [],
      service_region_codes: [],
    },
  });
});

it("rejects an invalid section before accessing the database", async () => {
  const form = new FormData();
  form.set("section", "unknown");
  expect(await saveProfileSection("ru", { status: "idle" }, form)).toEqual({
    status: "error",
    error: "invalid",
  });
  expect(fixtures.user).not.toHaveBeenCalled();
});

it.each(["40001", "PT409"])(
  "reports a database conflict (%s) without claiming the save succeeded",
  async (code) => {
    fixtures.rpc.mockResolvedValue({ data: null, error: { code } });
    const form = new FormData();
    form.set("section", "catalog");
    form.set("revision", "7");
    form.set("categoryCode", "beauty");
    expect(await saveProfileSection("he", { status: "idle" }, form)).toEqual({
      status: "error",
      error: "conflict",
    });
  },
);

it("rejects malformed hours rather than erasing the saved schedule", async () => {
  const form = new FormData();
  form.set("section", "hours");
  form.set("revision", "7");
  form.set("workingHours", "{invalid");
  const result = await saveProfileSection("ru", { status: "idle" }, form);
  expect(result).toMatchObject({
    status: "error",
    error: "invalid",
    fields: { workingHours: true },
  });
  expect(fixtures.rpc).not.toHaveBeenCalled();
});

it.each([
  ["23505", "slugTaken", { slug: true }],
  ["23514", "invalid", { description: true }],
])("names the field behind database error %s", async (code, error, fields) => {
  fixtures.rpc.mockResolvedValue({ data: null, error: { code } });
  const form = new FormData();
  Object.entries({
    section: "appearance",
    revision: "7",
    slug: "Anna_Haifa",
    displayName: "Anna",
    description: "",
    themeColor: "#245C46",
  }).forEach(([k, v]) => form.set(k, v));
  expect(await saveProfileSection("ru", { status: "idle" }, form)).toEqual({
    status: "error",
    error,
    fields,
  });
  expect(fixtures.rpc.mock.calls[0][1].changes.slug).toBe("anna_haifa");
});
