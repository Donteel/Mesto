export async function jsonFetch(
  url: string,
  body?: unknown,
  signal?: AbortSignal,
) {
  const response = await fetch(url, {
    cache: "no-store",
    signal,
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "unavailable");
  return data;
}
export const announce = () =>
  window.dispatchEvent(new Event("mesto-chat-change"));
