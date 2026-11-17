import { describe, expect, it } from "vitest";
import {
  installPlatform,
  isInstallDismissed,
} from "@/components/install/policy";

describe("installation banner visibility", () => {
  it("honors the 30-day boundary and ignores invalid stored expiry", () => {
    expect(isInstallDismissed("2592000000", 2591999999)).toBe(true);
    expect(isInstallDismissed("2592000000", 2592000000)).toBe(false);
    for (const value of [null, "", "bad", "Infinity", "-1"]) {
      expect(isInstallDismissed(value, 100)).toBe(false);
    }
  });

  it("supports iPhones and Android phones but excludes desktop and wide screens", () => {
    expect(installPlatform("Mozilla iPhone Safari", 0, true)).toBe("ios");
    expect(installPlatform("Mozilla Android Chrome", 0, true)).toBe("android");
    expect(installPlatform("Mozilla Macintosh Safari", 0, true)).toBe(null);
    expect(installPlatform("Mozilla Android Chrome", 0, false)).toBe(null);
    expect(installPlatform("Mozilla Macintosh Safari", 5, true)).toBe("ios");
  });
});
