import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import {
  desktopModeBootstrapSource,
  requestsDesktopLayout,
} from "../../src/components/layout/desktop-mode";

const iphone =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const androidChrome =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
const macSafari =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const linuxChrome =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

it.each([
  ["iPhone, normal mode", iphone, 5, 390, false],
  ["Android, normal mode", androidChrome, 5, 412, false],
  ["iPhone, desktop site", macSafari, 5, 390, true],
  ["Android, desktop site", linuxChrome, 5, 412, true],
  ["iPad (Mac user agent by default)", macSafari, 5, 820, false],
  ["Mac without touch", macSafari, 0, 900, false],
  ["Touch laptop", linuxChrome, 10, 1080, false],
])("%s", (_, ua, touch, side, expected) => {
  expect(requestsDesktopLayout(ua, touch, side)).toBe(expected);
});

function run(ua: string, side: number) {
  const meta = { content: "width=device-width, initial-scale=1" };
  const second = { content: "width=device-width, initial-scale=1" };
  const dataset: Record<string, string> = {};
  runInNewContext(desktopModeBootstrapSource(), {
    navigator: { userAgent: ua, maxTouchPoints: 5 },
    screen: { width: side, height: 800 },
    document: {
      documentElement: { dataset },
      querySelectorAll: () =>
        [meta, second].map((tag) => ({
          getAttribute: () => tag.content,
          setAttribute: (_: string, value: string) => (tag.content = value),
        })),
    },
  });
  return { content: meta.content, second: second.content, dataset };
}

it("widens the viewport when a phone requests the desktop site", () => {
  expect(run(linuxChrome, 412)).toEqual({
    content: "width=1280",
    second: "width=1280",
    dataset: { desktopMode: "" },
  });
});

it("keeps the responsive viewport in normal phone mode", () => {
  expect(run(androidChrome, 412).content).toBe(
    "width=device-width, initial-scale=1",
  );
});
