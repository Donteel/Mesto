import { expect, it } from "vitest";
import {
  mergeProfileSection,
  sectionPayload,
  settingsSections,
  sectionFromHash,
  createSettingsNavigationStore,
} from "@/features/profiles/settings-sections";
import type { ProfileValues } from "@/features/profiles/recovery-schema";

it("retains the selected panel when a server action replaces the URL without navigation", () => {
  let hash = "#appearance";
  const listeners = new Set<() => void>();
  const navigation = createSettingsNavigationStore(
    () => hash,
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  );
  expect(navigation.getSnapshot()).toBe("appearance");
  const unsubscribe = navigation.subscribe(() => {});
  hash = "#contacts";
  for (const listener of listeners) listener();
  expect(navigation.getSnapshot()).toBe("contacts");

  // Next's action response calls replaceState and drops the hash. It does not
  // dispatch hashchange/popstate; reading during the success render must keep
  // the panel that was submitted, so its feedback and input stay visible.
  hash = "";
  expect(navigation.getSnapshot()).toBe("contacts");

  // A real Back navigation to a hashless editor still selects appearance.
  for (const listener of listeners) listener();
  expect(navigation.getSnapshot()).toBe("appearance");
  hash = "#catalog";
  for (const listener of listeners) listener();
  expect(navigation.getSnapshot()).toBe("catalog");
  unsubscribe();
  expect(listeners.size).toBe(0);
});

it("loads the initial panel from its deep link", () => {
  const navigation = createSettingsNavigationStore(
    () => "#hours",
    () => () => {},
  );
  expect(navigation.getSnapshot()).toBe("hours");
});

const original: ProfileValues = {
  fields: {
    slug: "anna",
    displayName: "Anna",
    description: "Work",
    themeColor: "#245C46",
    categoryCode: "repair",
    phone: "+972501234567",
    whatsapp: "",
    descriptionExtra: "",
    extraCategories: "",
    byAppointment: "",
  },
  hours: null,
  area: { serviceCountry: true, serviceCities: [], serviceRegions: [] },
};
const saved: ProfileValues = {
  fields: {
    slug: "new-anna",
    displayName: "New Anna",
    description: "New work",
    themeColor: "#112233",
    categoryCode: "beauty",
    phone: "+972509999999",
    whatsapp: "+972509999999",
    descriptionExtra: "",
    extraCategories: "",
    byAppointment: "",
  },
  hours: Array.from({ length: 7 }, () => null),
  area: { serviceCountry: false, serviceCities: ["haifa"], serviceRegions: [] },
};

it.each(["#catalog", "#profile-products", "#profile-works"])(
  "opens catalog for its section and existing item links (%s)",
  (hash) => {
    expect(sectionFromHash(hash)).toBe("catalog");
  },
);
it("opens appearance for existing image and palette links", () => {
  expect(sectionFromHash("#cover-file")).toBe("appearance");
  expect(sectionFromHash("#themeColor")).toBe("appearance");
  expect(sectionFromHash("")).toBe("appearance");
});

it("applies the saved appearance without discarding unsaved contacts, hours or category", () => {
  expect(mergeProfileSection(original, saved, "appearance")).toEqual({
    ...original,
    fields: {
      ...original.fields,
      slug: saved.fields.slug,
      displayName: saved.fields.displayName,
      description: saved.fields.description,
      themeColor: saved.fields.themeColor,
    },
  });
});
it.each(settingsSections)("only submits fields belonging to %s", (section) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(saved.fields))
    data.set(name, value);
  data.set("revision", "5");
  data.set("workingHours", "[]");
  data.set("serviceCountry", "true");
  data.append("serviceCities", "haifa");
  data.append("serviceCities", "tel-aviv");
  const payload = sectionPayload(data, section);
  expect(payload.get("section")).toBe(section);
  expect(payload.get("revision")).toBe("5");
  expect(payload.has("displayName")).toBe(section === "appearance");
  expect(payload.has("phone")).toBe(section === "contacts");
  expect(payload.getAll("serviceCities")).toEqual(
    section === "contacts" ? ["haifa", "tel-aviv"] : [],
  );
  expect(payload.has("workingHours")).toBe(section === "hours");
  expect(payload.has("categoryCode")).toBe(section === "catalog");
});
it("rebases each saved section without accepting server changes in the other sections", () => {
  expect(mergeProfileSection(original, saved, "contacts")).toEqual({
    ...original,
    fields: {
      ...original.fields,
      phone: saved.fields.phone,
      whatsapp: saved.fields.whatsapp,
    },
    area: saved.area,
  });
  expect(mergeProfileSection(original, saved, "hours")).toEqual({
    ...original,
    hours: saved.hours,
  });
  expect(mergeProfileSection(original, saved, "catalog")).toEqual({
    ...original,
    fields: { ...original.fields, categoryCode: saved.fields.categoryCode },
  });
});
