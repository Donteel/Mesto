export const dynamic = "force-dynamic";

// Liveness only: do not query accounts/Storage on every container health probe.
export function GET() {
  return Response.json(
    { status: "ok" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
