import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  createRecoveryStore,
  readRecovery,
  recoveryBase,
  sameJson,
} from "../../src/lib/form-recovery";
import { profileRecoverySchema } from "../../src/features/profiles/recovery-schema";

const schema = z.object({ text: z.string().max(100) });
describe("tab form recovery", () => {
  it("keeps large product-list baselines out of the stored form payload", () => {
    const largeBaseline = JSON.stringify(
      Array.from({ length: 50 }, (_, id) => ({
        id,
        description: '"'.repeat(2000),
      })),
    );
    const base = recoveryBase(largeBaseline);
    expect(base.length).toBeLessThan(50);
    expect(base).not.toBe(recoveryBase(largeBaseline + "changed"));
    expect(
      readRecovery(
        JSON.stringify({ version: 1, base, value: { text: "נשמר" } }),
        schema,
        recoveryBase(largeBaseline),
      )?.value,
    ).toEqual({ text: "נשמר" });
  });
  it("sees saved data as the same in any key order", () => {
    expect(
      sameJson(
        '{"a":{"x":1,"y":[1,2]},"b":null}',
        '{"b":null,"a":{"y":[1,2],"x":1}}',
      ),
    ).toBe(true);
    expect(sameJson('{"a":[1,2]}', '{"a":[2,1]}')).toBe(false);
    expect(sameJson('{"a":1}', '{"a":2}')).toBe(false);
  });
  it("keeps unfinished phone and working-hour values for correction", () => {
    const value = {
      fields: {
        slug: "bad slug",
        displayName: "א",
        description: "",
        categoryCode: "",
        phone: "bad-phone",
        whatsapp: "",
        themeColor: "#245C46",
      },
      area: { serviceCountry: false, serviceCities: [], serviceRegions: [] },
      hours: [{ open: "", close: "08:00" }, null, null, null, null, null, null],
    };
    const raw = JSON.stringify({ version: 1, base: "initial", value });
    // Fields added later get their defaults when an older draft is read.
    expect(readRecovery(raw, profileRecoverySchema, "initial")?.value).toEqual({
      ...value,
      fields: {
        ...value.fields,
        descriptionExtra: "",
        extraCategories: "",
        byAppointment: "",
      },
    });
  });
  it("retains new text when the storage quota is exhausted", () => {
    const store = createRecoveryStore(() => ({
      getItem: () => "old",
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {},
    }));
    expect(store.read("form").raw).toBe("old");
    store.write("form", "new");
    expect(store.read("form")).toEqual({ raw: "new", persistent: false });
  });
  it("keeps account keys separate and clears only the saved form", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
      removeItem: (key: string) => {
        values.delete(key);
      },
    };
    const store = createRecoveryStore(() => storage);
    store.write("owner-a", "A");
    store.write("owner-b", "B");
    expect(createRecoveryStore(() => storage).read("owner-a")?.raw).toBe("A");
    store.write("owner-a", null);
    expect(store.read("owner-a")?.raw).toBeNull();
    expect(store.read("owner-b")?.raw).toBe("B");
  });
  it("retains values in memory and reports unavailable storage rather than throwing", () => {
    const store = createRecoveryStore(() => {
      throw new Error("blocked");
    });
    store.write("owner-a", "unsaved");
    expect(store.read("owner-a")).toEqual({
      raw: "unsaved",
      persistent: false,
    });
  });
  it("does not automatically overwrite a changed server baseline", () => {
    const raw = JSON.stringify({
      version: 1,
      base: "old",
      value: { text: "несохранённый текст" },
    });
    expect(readRecovery(raw, schema, "old")).toEqual({
      value: { text: "несохранённый текст" },
      conflict: false,
    });
    expect(readRecovery(raw, schema, "new")?.conflict).toBe(true);
  });
  it.each([
    "broken",
    JSON.stringify({ version: 2, base: "old", value: { text: "x" } }),
    JSON.stringify({ version: 1, base: "old", value: { text: 42 } }),
    "x".repeat(262145),
  ])("ignores corrupt or incompatible data", (raw) => {
    expect(readRecovery(raw, schema, "old")).toBeNull();
  });
});
