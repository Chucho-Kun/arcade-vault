import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

const PROTECTED_PATH = /^\/juegos\/(?!asteroids\/)[^/]+\/jugar$/;

export async function proxy(request: NextRequest) {
  const { response, user } = await updateSession(request);

  if (!user && PROTECTED_PATH.test(request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL("/auth", request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
