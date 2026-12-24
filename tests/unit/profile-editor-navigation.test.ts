import { createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import CityField from "@/features/locations/city-field";
import { ServiceAreaEditor } from "@/features/locations/editor";
import { PublicationPanel } from "@/features/profiles/publication-panel";
import { ProfileEditor } from "@/features/profiles/editor";
import { ProfileCompletionCard } from "@/features/profiles/completion-card";
import type { Draft } from "@/features/profiles/schema";

const completeProfile: Draft = {
  slug: "anna",
  displayName: "Anna",
  description: "Services",
  descriptionExtra: "",
  categoryCode: "beauty",
  extraCategories: [],
  byAppointment: false,
  avatarUrl: "/avatar.webp",
  coverUrl: "/cover.webp",
  phone: "+972501234567",
  whatsapp: "",
  serviceCountry: true,
  serviceCities: [],
  serviceRegions: [],
  workingHours: null,
  themeColor: "#245C46",
  revision: 1,
  publishedSlug: null,
  publishedRevision: null,
  moderationBlocked: false,
};

it.each(["ru", "he"] as const)(
  "hides completed dashboard progress without hours or catalog (%s)",
  (locale) => {
    expect(
      renderToStaticMarkup(
        createElement(ProfileCompletionCard, {
          locale,
          profile: completeProfile,
        }),
      ),
    ).toBe("");
  },
);

it("hides completed progress in the profile editor", () => {
  const html = renderToStaticMarkup(
    createElement(ProfileEditor, {
      locale: "ru",
      ownerId: "owner",
      draft: completeProfile,
      cities: [],
      categories: [],
      products: [],
      works: [],
    }),
  );
  expect(html).not.toContain("<progress");
});

it("uses the same essential-field percentage in the editor and dashboard", () => {
  const profile = { ...completeProfile, phone: "" };
  const editor = renderToStaticMarkup(
    createElement(ProfileEditor, {
      locale: "ru",
      ownerId: "owner",
      draft: profile,
      cities: [],
      categories: [],
      products: [],
      works: [],
    }),
  );
  const dashboard = renderToStaticMarkup(
    createElement(ProfileCompletionCard, { locale: "ru", profile }),
  );
  expect(editor).toMatch(/<progress[^>]*value="86"/);
  expect(dashboard).toMatch(/<progress[^>]*value="86"/);
});

it("keeps the completion block for missing essential profile details", () => {
  const html = renderToStaticMarkup(
    createElement(ProfileCompletionCard, {
      locale: "ru",
      profile: { ...completeProfile, phone: "" },
    }),
  );
  expect(html).toContain("<progress");
  expect(html).toContain("Контакты");
  expect(html).not.toContain("График работы");
  expect(html).not.toContain("Портфолио");
});

vi.mock("@/features/profiles/section-actions", () => ({
  saveProfileSection: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/features/profiles/publication-actions", () => ({
  changePublication: vi.fn(),
}));
vi.mock("@/features/profiles/public-data", () => ({
  readPublishedProfile: async () => ({
    slug: "anna",
    display_name: "Anna",
    description: "Services",
    theme_color: "#2563eb",
    service_country: true,
    service_city_codes: [],
    service_region_codes: [],
    works: [],
    products: [],
    working_hours: [],
  }),
  publicImagePath: (id: string) => `/api/public-images/${id}`,
}));
vi.mock("@/features/feed/data", () => ({
  feedViewer: async () => ({ visible: false, user: null, admin: false }),
  readProfilePosts: async () => [],
}));
vi.mock("@/features/photos/data", () => ({
  readProfilePhotos: async () => ({ albums: [], wall: [] }),
}));
import PublicProfile from "../../src/app/[locale]/p/[slug]/page";

it("keeps section saves disabled until browser recovery is ready", () => {
  const html = renderToStaticMarkup(
    createElement(ProfileEditor, {
      ownerId: "owner",
      locale: "ru",
      draft: null,
      cities: [],
      categories: [],
      works: [],
      products: [],
    }),
  );
  const saves = html.match(/<button[^>]*form="profile-section-form"[^>]*>/g)!;
  expect(saves).toHaveLength(4);
  for (const save of saves) expect(save).toContain('disabled=""');
});

it.each(["ru", "he"] as const)(
  "shows four independent profile settings sections (%s)",
  (locale) => {
    const html = renderToStaticMarkup(
      createElement(ProfileEditor, {
        ownerId: "owner",
        locale,
        draft: null,
        cities: [],
        categories: [],
        works: [],
        products: [],
      }),
    );
    for (const section of ["appearance", "contacts", "hours", "catalog"]) {
      expect(html).toContain(`href="#${section}"`);
    }
    expect(html).toContain('aria-current="page"');
    expect(html.match(/data-settings-panel=/g)).toHaveLength(4);
    expect(html.match(/data-settings-panel="[^"]+" hidden=""/g)).toHaveLength(
      3,
    );
  },
);

it("offers only hide for an already visible profile even when revisions differ", () => {
  const html = renderToStaticMarkup(
    createElement(PublicationPanel, {
      locale: "ru",
      revision: 7,
      publishedRevision: 2,
      publishedSlug: "anna",
      blocked: false,
      dirty: false,
      busy: false,
      onResult: () => {},
    }),
  );
  expect(html).toContain("Скрыть профиль");
  expect(html).not.toContain('value="publish"');
  expect(html).not.toContain("ещё не видимые");
});

it("keeps the selected settings section in the preview return URL", () => {
  const html = renderToStaticMarkup(
    createElement(PublicationPanel, {
      locale: "ru",
      revision: 7,
      publishedSlug: "anna",
      section: "catalog",
      blocked: false,
      dirty: false,
      busy: false,
      onResult: () => {},
    }),
  );
  expect(html).toContain('href="/ru/p/anna?preview=1&amp;section=catalog"');
});

function links(node: ReactNode): { href: string; children: ReactNode }[] {
  if (Array.isArray(node)) return node.flatMap(links);
  if (!isValidElement<{ href?: string; children?: ReactNode }>(node)) return [];
  return [
    ...(node.props.href
      ? [{ href: node.props.href, children: node.props.children }]
      : []),
    ...links(node.props.children),
  ];
}

it.each(["ru", "he"] as const)(
  "shows chosen service cities beyond the first forty as tokens (%s)",
  (locale) => {
    const cities = Array.from({ length: 45 }, (_, i) => ({
      code: `city-${i}`,
      label: `А ${i}`,
    }));
    cities.push({ code: "haifa", label: locale === "ru" ? "Хайфа" : "חיפה" });
    const props = {
      locale,
      cities,
      area: {
        serviceCountry: false,
        serviceCities: ["city-44", "haifa"],
        serviceRegions: [],
      },
      onChange: () => {},
    };
    // Cities are found by search; the chosen ones show as tokens, however far
    // down the list they are.
    const field = renderToStaticMarkup(createElement(CityField, props));
    expect(field).toContain(cities.at(-1)!.label);
    expect(field).toContain("А 44");
    // The search field downloads later than the form, so the chosen cities
    // travel in the form's own hidden inputs.
    const html = renderToStaticMarkup(
      createElement(ServiceAreaEditor, { ...props, invalid: false }),
    );
    expect(html.match(/name="serviceCities"/g)).toHaveLength(2);
    // "Whole country" and the seven zones.
    expect(html.match(/type="checkbox"/g)).toHaveLength(8);
  },
);

it.each(["ru", "he"] as const)(
  "opens the public profile with a return path (%s)",
  (locale) => {
    const html = renderToStaticMarkup(
      createElement(PublicationPanel, {
        locale,
        revision: 1,
        publishedRevision: 1,
        publishedSlug: "anna",
        blocked: false,
        dirty: false,
        busy: false,
        onResult: () => {},
      }),
    );
    expect(html).toContain(`href="/${locale}/p/anna?preview=1"`);
  },
);

it.each(["ru", "he"] as const)(
  "returns from profile preview to the localized editor (%s)",
  async (locale) => {
    const node = await PublicProfile({
      params: Promise.resolve({ locale, slug: "anna" }),
      searchParams: Promise.resolve({ preview: "1" }),
    });
    expect(links(node)).toContainEqual({
      href: `/${locale}/dashboard/profile`,
      children:
        locale === "ru"
          ? "Вернуться к настройкам профиля"
          : "חזרה להגדרות הפרופיל",
    });
  },
);

it("keeps the ordinary public profile free of editor navigation", async () => {
  const node = await PublicProfile({
    params: Promise.resolve({ locale: "ru", slug: "anna" }),
    searchParams: Promise.resolve({}),
  });
  expect(links(node).some(({ href }) => href.includes("/dashboard"))).toBe(
    false,
  );
});

it("returns to the same settings section after preview", async () => {
  const node = await PublicProfile({
    params: Promise.resolve({ locale: "ru", slug: "anna" }),
    searchParams: Promise.resolve({ preview: "1", section: "contacts" }),
  });
  expect(
    links(node).some(({ href }) => href === "/ru/dashboard/profile#contacts"),
  ).toBe(true);
});
