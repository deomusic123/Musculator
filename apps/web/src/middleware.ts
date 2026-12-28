import { NextResponse, type NextRequest } from "next/server";
import { accessConfigured, readSession, SESSION_COOKIE } from "./lib/session";

const doors = new Set(["/sign-in", "/sign-up"]);
const openApi = new Set(["/api/login", "/api/register"]);

/** Todo pide cuenta, menos el ingreso, el registro y los archivos publicos de la app instalada. */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!accessConfigured()) return new NextResponse("Falta configurar MUSCULATOR_SECRET (16 o mas).", { status: 503 });

  if (await readSession(request.cookies.get(SESSION_COOKIE)?.value)) {
    return doors.has(pathname) ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }

  if (doors.has(pathname) || openApi.has(pathname)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Tu sesión venció. Volvé a entrar." }, { status: 401 });

  return NextResponse.redirect(new URL("/sign-in", request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|sw\\.js|manifest\\.webmanifest|icons/|gear/|como/|app-icon/|apple-icon|icon\\.svg|favicon\\.ico).*)"],
};
