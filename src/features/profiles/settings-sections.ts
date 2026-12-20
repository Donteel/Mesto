import type { ProfileValues } from "./recovery-schema";

export const settingsSections = [
  "appearance",
  "contacts",
  "hours",
  "catalog",
] as const;
export type SettingsSection = (typeof settingsSections)[number];

export function mergeProfileSection(
  current: ProfileValues,
  saved: ProfileValues,
  section: SettingsSection,
): ProfileValues {
  const fields = { ...current.fields };
  for (const key of sectionFields[section]) {
    if (key in fields)
      fields[key as keyof typeof fields] =
        saved.fields[key as keyof typeof fields];
  }
  return {
    fields,
    hours: section === "hours" ? saved.hours : current.hours,
    area: section === "contacts" ? saved.area : current.area,
  };
}

const sectionFields: Record<SettingsSection, readonly string[]> = {
  appearance: [
    "slug",
    "displayName",
    "description",
    "descriptionExtra",
    "themeColor",
  ],
  contacts: [
    "phone",
    "whatsapp",
    "serviceCountry",
    "serviceCities",
    "serviceRegions",
  ],
  hours: ["workingHours", "byAppointment"],
  catalog: ["categoryCode", "extraCategories"],
};

export function sectionPayload(
  data: FormData,
  section: SettingsSection,
): FormData {
  const result = new FormData();
  result.set("section", section);
  for (const [key, value] of data.entries()) {
    if (key === "revision" || sectionFields[section].includes(key))
      result.append(key, value);
  }
  return result;
}

export function sectionFromHash(hash: string): SettingsSection {
  const name = hash.replace(/^#/, "");
  if (settingsSections.includes(name as SettingsSection))
    return name as SettingsSection;
  if (name === "profile-products" || name === "profile-works") return "catalog";
  return "appearance";
}

export function createSettingsNavigationStore(
  readHash: () => string,
  subscribeNavigation: (listener: () => void) => () => void,
) {
  let selected: SettingsSection | undefined;
  return {
    // URL replacement by a server action is not a navigation. Keep the last
    // explicit selection until hashchange or history traversal chooses another.
    getSnapshot: () => (selected ??= sectionFromHash(readHash())),
    subscribe: (listener: () => void) =>
      subscribeNavigation(() => {
        selected = sectionFromHash(readHash());
        listener();
      }),
  };
}
