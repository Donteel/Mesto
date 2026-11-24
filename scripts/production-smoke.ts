export async function productionSmoke(fetcher: typeof fetch = fetch) {
  const results: { path: string; status: number }[] = [];
  for (const path of [
    "/api/health",
    "/ru",
    "/he",
    "/ru/news",
    "/he/news",
    "/manifest.webmanifest",
  ]) {
    const response = await fetcher(`https://mesto-dev.com${path}`, {
      method: "GET",
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      headers: { "User-Agent": "MestoReadOnlySmoke/1.0" },
      signal: AbortSignal.timeout(15_000),
    });
    await response.body?.cancel();
    if (response.status !== 200)
      throw new Error(`Production smoke failed: ${path} (${response.status})`);
    results.push({ path, status: response.status });
  }
  return results;
}
