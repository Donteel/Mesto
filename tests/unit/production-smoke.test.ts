import { expect, it } from "vitest";
import { productionSmoke } from "../../scripts/production-smoke";

it("checks production using only GET without cookies or redirects", async () => {
  const requests: string[] = [];
  const fetcher: typeof fetch = async (url, init) => {
    requests.push(String(url));
    expect(new URL(String(url)).origin).toBe("https://mesto-dev.com");
    expect(init?.method).toBe("GET");
    expect(init?.credentials).toBe("omit");
    expect(init?.redirect).toBe("error");
    expect(init?.body).toBeUndefined();
    expect(new Headers(init?.headers).has("authorization")).toBe(false);
    expect(new Headers(init?.headers).has("cookie")).toBe(false);
    return new Response("ok", { status: 200 });
  };
  const results = await productionSmoke(fetcher);
  expect(requests).toHaveLength(6);
  expect(requests.some((url) => url.endsWith("/api/analytics"))).toBe(false);
  expect(results.every((row) => row.status === 200)).toBe(true);
});

it("fails when a production page is unavailable", async () => {
  await expect(
    productionSmoke(async () => new Response(null, { status: 503 })),
  ).rejects.toThrow("Production smoke failed: /api/health (503)");
});
