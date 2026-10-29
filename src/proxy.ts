import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/")
    return NextResponse.redirect(
      new URL(`/ru${request.nextUrl.search}`, request.url),
    );
  return updateSession(request);
}

export const config = { matcher: ["/", "/ru/:path*", "/he/:path*"] };
