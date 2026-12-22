import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/public", () => ({
  publicClient: () => ({ rpc: () => ({ abortSignal: rpc }) }),
}));

const { forgetBanners, readActiveBanners } =
  await import("../../src/features/banners/data");
const rows = [{ code: "aaaaaaaa" }];

describe("reading banners for every page", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    rpc.mockReset();
    forgetBanners();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("asks once a minute, however many pages are opened", async () => {
    rpc.mockResolvedValue({ data: rows, error: null });
    await Promise.all([readActiveBanners(), readActiveBanners()]);
    expect(await readActiveBanners()).toEqual(rows);
    expect(rpc).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(61_000);
    await readActiveBanners();
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("keeps the last banners when the database does not answer", async () => {
    rpc.mockResolvedValueOnce({ data: rows, error: null });
    await readActiveBanners();
    vi.advanceTimersByTime(61_000);
    rpc.mockRejectedValue(new Error("timeout"));
    expect(await readActiveBanners()).toEqual(rows);
    expect(await readActiveBanners()).toEqual(rows);
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("reads again right after an admin's change", async () => {
    rpc.mockResolvedValueOnce({ data: rows, error: null });
    await readActiveBanners();
    forgetBanners();
    rpc.mockResolvedValueOnce({ data: [], error: null });
    expect(await readActiveBanners()).toEqual([]);
  });
});
