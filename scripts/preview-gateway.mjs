import http from "node:http";

const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL);
if (
  origin.protocol !== "https:" ||
  !origin.hostname.endsWith(".trycloudflare.com")
)
  throw new Error("A temporary HTTPS preview origin is required");
const backendPrefix = "/supabase";
const server = http.createServer((request, response) => {
  const incoming = new URL(request.url, origin);
  if (incoming.pathname === "/robots.txt") {
    response.writeHead(200, {
      "Content-Type": "text/plain",
      "X-Robots-Tag": "noindex, nofollow",
    });
    response.end("User-agent: *\nDisallow: /\n");
    return;
  }
  const backend = incoming.pathname.startsWith(backendPrefix + "/");
  const path = backend
    ? incoming.pathname.slice(backendPrefix.length)
    : incoming.pathname;
  // Expose only the application's normal Data API, Auth and Storage routes.
  // Database ports, Docker, Studio and the local mail inbox are not forwarded.
  if (
    backend &&
    (!/^\/(auth|rest|storage)\/v1(?:\/|$)/.test(path) ||
      /^\/auth\/v1\/(admin|invite|generate_link)(?:\/|$)/.test(path))
  ) {
    response.writeHead(404);
    response.end();
    return;
  }
  const upstream = http.request(
    {
      hostname: "127.0.0.1",
      port: backend ? 54321 : 3101,
      method: request.method,
      path: path + incoming.search,
      headers: {
        ...request.headers,
        host: backend ? "127.0.0.1:54321" : origin.host,
        "x-forwarded-host": origin.host,
        "x-forwarded-proto": "https",
      },
    },
    (result) => {
      const headers = {
        ...result.headers,
        "x-robots-tag": "noindex, nofollow, noarchive",
      };
      if (
        typeof headers.location === "string" &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(?::\d+)?\//.test(headers.location)
      ) {
        const redirect = new URL(headers.location);
        headers.location =
          origin.origin + redirect.pathname + redirect.search + redirect.hash;
      }
      response.writeHead(result.statusCode ?? 502, headers);
      result.pipe(response);
    },
  );
  upstream.setTimeout(
    incoming.pathname === "/api/works" ? 150_000 : 60_000,
    () => upstream.destroy(),
  );
  upstream.on("error", () => {
    if (!response.headersSent) response.writeHead(502);
    response.end("Preview service is starting. Please retry shortly.");
  });
  request.on("aborted", () => upstream.destroy());
  request.pipe(upstream);
});
server.listen(3102, "127.0.0.1", () =>
  console.log("Preview gateway ready on 127.0.0.1:3102"),
);
