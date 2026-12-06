import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import {
  findServiceGroup,
  groupOfCategory,
  serviceGroups,
} from "../../src/features/services/groups";

// Every category seeded by migrations belongs to exactly one section, so the
// directory never hides a service under "other" by accident.
it("places every seeded category in exactly one section", () => {
  const dir = join(__dirname, "../../supabase/migrations");
  const seeded = new Set<string>();
  for (const file of readdirSync(dir)) {
    const sql = readFileSync(join(dir, file), "utf8");
    if (!/insert into public\.categories/i.test(sql)) continue;
    for (const match of sql.matchAll(
      /\('([a-z0-9-]+)',\s*'[^']+',\s*'[^']+'\)/g,
    ))
      seeded.add(match[1]);
  }
  expect(seeded.size).toBeGreaterThan(200);
  const listed = serviceGroups.flatMap((group) => [...group.codes]);
  expect(new Set(listed).size).toBe(listed.length);
  for (const code of seeded) expect(groupOfCategory(code)).not.toBe("other");
  for (const code of listed) expect(seeded.has(code)).toBe(true);
});

it("resolves section slugs and sends unknown categories to other", () => {
  expect(findServiceGroup("repair")?.ru).toBe("Ремонт и строительство");
  expect(findServiceGroup("other")?.slug).toBe("other");
  expect(findServiceGroup("nope")).toBeNull();
  expect(groupOfCategory("brand-new-category")).toBe("other");
});
