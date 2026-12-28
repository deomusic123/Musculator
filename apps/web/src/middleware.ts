import { NextResponse, type NextRequest } from "next/server";
import { accessConfigured, SESSION_COOKIE, validSession } from "./lib/session";

/** Todo pide clave, menos el ingreso y los archivos publicos de la app instalada. */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!accessConfigured()) {
    // En desarrollo se puede entrar sin clave; publicada, no arranca abierta nunca.
    if (process.env.NODE_ENV !== "production") return NextResponse.next();
    return new NextResponse("Falta configurar MUSCULATOR_PASSWORD (8 o mas) y MUSCULATOR_SECRET (16 o mas).", { status: 503 });
  }

  if (await validSession(request.cookies.get(SESSION_COOKIE)?.value)) {
    return pathname === "/sign-in" ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }

  if (pathname === "/sign-in" || pathname === "/api/login") return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Tu sesión venció. Volvé a entrar." }, { status: 401 });

  return NextResponse.redirect(new URL("/sign-in", request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|sw\\.js|manifest\\.webmanifest|icons/|gear/|como/|app-icon/|apple-icon|icon\\.svg|favicon\\.ico).*)"],
};
