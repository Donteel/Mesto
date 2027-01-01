import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { OTHER_GROUP, serviceGroups } from "@/features/services/groups";

it("has cover icons for every service section", () => {
  for (const { slug } of [...serviceGroups, OTHER_GROUP])
    expect(existsSync(`public/covers/${slug}.svg`), slug).toBe(true);
});
