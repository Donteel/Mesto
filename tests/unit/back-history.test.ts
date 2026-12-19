import { describe, expect, it } from "vitest";
import {
  previousPage,
  recordVisit,
  type Arrival,
  type BackTrail,
} from "@/components/layout/back-history";

function walk(steps: [string, Arrival][]): BackTrail {
  return steps.reduce<BackTrail>(
    (trail, [href, arrival]) => recordVisit(trail, href, arrival),
    [],
  );
}

describe("back trail", () => {
  it("has nothing to go back to on the first page", () => {
    expect(previousPage(walk([["/ru/admin/accounts", "push"]]))).toBeNull();
  });

  it("returns to the admin list, not the admin's own profile", () => {
    const trail = walk([
      ["/ru/admin/accounts", "push"],
      ["/ru/admin/profiles/7/edit", "push"],
      ["/ru/p/anna?preview=1", "push"],
    ]);
    expect(previousPage(trail)).toBe("/ru/admin/profiles/7/edit");
    const back = recordVisit(trail, "/ru/admin/profiles/7/edit", "pop");
    expect(previousPage(back)).toBe("/ru/admin/accounts");
  });

  it("cuts the trail when the browser goes back", () => {
    const trail = walk([
      ["/ru", "push"],
      ["/ru/services", "push"],
      ["/ru/p/anna", "push"],
      ["/ru", "pop"],
    ]);
    expect(trail).toEqual(["/ru"]);
  });

  it("starts over after going back to an unknown page", () => {
    expect(
      walk([
        ["/ru/news", "push"],
        ["/ru/login", "pop"],
      ]),
    ).toEqual(["/ru/login"]);
  });

  it("treats a redirect as replacing the page", () => {
    const trail = walk([
      ["/ru", "push"],
      ["/ru/dashboard", "push"],
      ["/ru/login?next=%2Fru%2Fdashboard", "replace"],
    ]);
    expect(trail).toEqual(["/ru", "/ru/login?next=%2Fru%2Fdashboard"]);
  });

  it("does not count filter changes as steps", () => {
    const trail = walk([
      ["/ru/news", "push"],
      ["/ru", "push"],
      ["/ru?view=catalog", "push"],
      ["/ru?view=catalog&city=haifa", "push"],
    ]);
    expect(trail).toEqual(["/ru/news", "/ru?view=catalog&city=haifa"]);
    expect(previousPage(trail)).toBe("/ru/news");
  });
});
