import { existsSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  quietPage,
  themeAttributes,
  themeBootstrapSource,
  themeCss,
} from "@/features/site-themes/css";
import { usualColors } from "@/features/site-themes/preview";
import {
  colorTokens,
  findTheme,
  siteThemes,
  type SiteTheme,
} from "@/features/site-themes/registry";
import { removedFor } from "@/features/site-themes/removed";
import {
  currentTheme,
  readSettings,
  readThemeForm,
  themeState,
} from "@/features/site-themes/settings";
import { flakeCount } from "@/features/site-themes/snow-engine";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/features/admin/access", () => ({ requireStaff: vi.fn() }));
vi.mock("@/lib/supabase/public", () => ({
  publicClient: () => ({ rpc: () => ({ abortSignal: rpc }) }),
}));

const { forgetRunningTheme, readRunningTheme } =
  await import("@/features/site-themes/data");
const winter: SiteTheme = siteThemes[0];

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

describe.each(siteThemes.map((theme) => [theme.id, theme] as const))(
  "theme %s",
  (_, theme) => {
    it.each(["light", "dark"] as const)("is readable in %s mode", (mode) => {
      const c = theme.colors[mode];
      for (const [text, ground] of [
        ["foreground", "background"],
        ["foreground", "surface"],
        ["foreground", "muted"],
        ["foreground", "hero-start"],
        ["foreground", "hero-end"],
        ["primary-foreground", "primary"],
        ["primary", "background"],
        ["primary", "surface"],
        ["primary", "muted"],
        ["primary", "hero-start"],
        ["danger", "surface"],
        ["danger", "background"],
      ] as const)
        expect(
          contrast(c[text], c[ground]),
          `${text} on ${ground}`,
        ).toBeGreaterThanOrEqual(4.5);
    });
    it("has its pictures", () => {
      for (const file of [theme.logo.light, theme.logo.dark])
        expect(existsSync(`public${file}`), file).toBe(true);
    });
  },
);

describe("theme style", () => {
  it("shows the preview without colors in the real default palette", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const palette = (selector: string) => {
      const start = css.indexOf(`\n${selector}`);
      const body = css.slice(css.indexOf("{", start), css.indexOf("}", start));
      return Object.fromEntries(
        colorTokens.map((token) => [
          token,
          body.match(new RegExp(`--${token}: (#[0-9a-f]{6});`))?.[1],
        ]),
      );
    };
    expect(palette('[data-palette="sky"]')).toEqual(usualColors.light);
    expect(palette(':root[data-theme="dark"][data-palette="sky"],')).toEqual(
      usualColors.dark,
    );
  });
  it("contains only the parts that are on", () => {
    const parts = (patch: object) =>
      themeCss(winter, { ...winter.defaults, ...patch });
    expect(parts({ logo: false })).not.toContain("logo");
    expect(parts({ colors: false })).not.toContain("--background");
    expect(parts({ colors: false, logo: false })).toBe("");
    expect(
      themeAttributes(winter, { ...winter.defaults, decor: false }),
    ).toEqual({ eventColors: "winter", eventLogo: "winter" });
  });
  it("leaves the admin panel and the messenger alone", () => {
    for (const path of ["/ru/admin", "/he/admin/themes", "/ru/messages/1"])
      expect(quietPage(path)).toBe(true);
    for (const path of ["/ru", "/he/login", "/ru/p/admin", "/ru/questions"])
      expect(quietPage(path)).toBe(false);
    const run = (pathname: string, removed: string | null = null) => {
      const documentElement = { dataset: {} as Record<string, string> };
      new Function(
        "document",
        "location",
        "localStorage",
        themeBootstrapSource(winter, winter.defaults),
      )({ documentElement }, { pathname }, { getItem: () => removed });
      return documentElement.dataset;
    };
    expect(run("/ru/admin/themes")).toEqual({});
    // Removed by the visitor: for this season, not for the next one.
    const day = 86_400_000;
    expect(run("/he", `winter:${Date.now() - day}`)).toEqual({});
    expect(run("/he", `spring:${Date.now()}`)).toHaveProperty("eventLogo");
    expect(run("/he", `winter:${Date.now() - 300 * day}`)).toHaveProperty(
      "eventLogo",
    );
    expect(removedFor(`winter:${Date.now()}`, "winter", Date.now())).toBe(true);
    expect(removedFor("winter", "winter", Date.now())).toBe(false);
    expect(run("/he")).toEqual({
      eventColors: "winter",
      eventLogo: "winter",
      eventDecor: "winter",
    });
  });
});

describe("settings", () => {
  it("falls back to safe values", () => {
    expect(readSettings(null, winter.defaults)).toEqual(winter.defaults);
    expect(readSettings([], winter.defaults)).toEqual(winter.defaults);
    expect(
      readSettings(
        { snow: false, amount: 9999, speed: "fast", size: -4, extra: 1 },
        winter.defaults,
      ),
    ).toEqual({ ...winter.defaults, snow: false, amount: 100, size: 1 });
  });
  const form = (patch: Record<string, string>) => {
    const data = new FormData();
    for (const [name, value] of Object.entries({
      mode: "off",
      starts_on: "",
      ends_on: "",
      amount: "40",
      speed: "40",
      size: "40",
      opacity: "40",
      glow: "40",
      ...patch,
    }))
      data.set(name, value);
    return readThemeForm(data);
  };
  it("needs both dates, in order, for the automatic mode", () => {
    expect(form({ mode: "auto", starts_on: "2026-12-01" }).error).toBe(
      "datesNeeded",
    );
    expect(
      form({ mode: "auto", starts_on: "2027-01-02", ends_on: "2027-01-01" })
        .error,
    ).toBe("datesOrder");
    expect(form({ amount: "101" }).error).toBe("invalid");
    expect(form({ snow: "yes" }).row).toMatchObject({
      mode: "off",
      starts_on: null,
      settings: { snow: true, colors: false, amount: 40 },
    });
  });
  it("limits the number of flakes", () => {
    expect(flakeCount(1440, 900, 40)).toBe(48);
    expect(flakeCount(390, 844, 40)).toBe(21);
    expect(flakeCount(5120, 2880, 100)).toBe(130);
  });
});

describe("which theme runs", () => {
  const row = (theme: string, mode: string, from = "", to = "") => ({
    theme,
    mode,
    starts_on: from || null,
    ends_on: to || null,
  });
  it("follows the dates, both days included", () => {
    const auto = row("winter", "auto", "2026-12-20", "2027-01-10");
    const state = (today: string) =>
      themeState(auto, currentTheme([auto], today), today);
    expect(state("2026-12-19")).toBe("scheduled");
    expect(state("2026-12-20")).toBe("active");
    expect(state("2027-01-10")).toBe("active");
    expect(state("2027-01-11")).toBe("inactive");
  });
  it("shows one theme at a time, by hand first", () => {
    const today = "2026-12-25";
    const auto = row("winter", "auto", "2026-12-20", "2027-01-10");
    const hand = row("spring", "on");
    const current = currentTheme([auto, hand], today);
    expect(current?.theme).toBe("spring");
    expect(themeState(auto, current, today)).toBe("scheduled");
    expect(themeState(undefined, current, today)).toBe("inactive");
    expect(currentTheme([row("winter", "off")], today)).toBeNull();
  });
});

describe("reading the theme for every page", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    rpc.mockReset();
    forgetRunningTheme();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  const answer = (theme: string) => ({
    data: [{ theme, settings: { snow: false } }],
    error: null,
  });
  it("asks once a minute and renews without holding up a page", async () => {
    rpc.mockResolvedValueOnce(answer("winter"));
    const [first] = await Promise.all([readRunningTheme(), readRunningTheme()]);
    expect(first?.settings).toEqual({ ...winter.defaults, snow: false });
    expect(first?.theme).toBe(findTheme("winter"));
    expect(rpc).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(61_000);
    rpc.mockResolvedValueOnce({ data: [], error: null });
    expect(await readRunningTheme()).toBe(first);
    await vi.advanceTimersByTimeAsync(0);
    expect(await readRunningTheme()).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(2);
  });
  it("keeps the usual look for an unknown theme or a failed read", async () => {
    rpc.mockResolvedValueOnce(answer("from-the-future"));
    expect(await readRunningTheme()).toBeNull();
    forgetRunningTheme();
    rpc.mockRejectedValueOnce(new Error("timeout"));
    expect(await readRunningTheme()).toBeNull();
  });
  it("forgets a read that was under way when the admin saved", async () => {
    let finish: (value: unknown) => void = () => {};
    rpc.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const old = readRunningTheme();
    forgetRunningTheme();
    rpc.mockResolvedValueOnce({ data: [], error: null });
    expect(await readRunningTheme()).toBeNull();
    finish(answer("winter"));
    await old;
    expect(await readRunningTheme()).toBeNull();
  });
});
