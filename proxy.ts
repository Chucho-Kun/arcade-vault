import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

const PUBLIC_GAMES = ["asteroids", "tetris", "ranaria"];

function isProtectedPath(pathname: string) {
  const match = pathname.match(/^\/juegos\/([^/]+)\/jugar$/);
  if (!match) return false;
  return !PUBLIC_GAMES.includes(match[1]);
}

export async function proxy(request: NextRequest) {
  const { response, user } = await updateSession(request);

  if (!user && isProtectedPath(request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL("/auth", request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
