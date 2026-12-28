import { NextResponse } from "next/server";
import { accessConfigured, createSession, passwordMatches, SESSION_COOKIE, SESSION_DAYS } from "@/lib/session";

const WINDOW = 15 * 60_000;
const MAX_ATTEMPTS = 8;
let failures: number[] = [];

export async function POST(request: Request) {
  failures = failures.filter((at) => Date.now() - at < WINDOW);
  if (failures.length >= MAX_ATTEMPTS) return NextResponse.json({ error: "Demasiados intentos. Esperá 15 minutos." }, { status: 429 });

  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password.slice(0, 200) : "";

  if (!accessConfigured() || !(await passwordMatches(password))) {
    failures.push(Date.now());
    return NextResponse.json({ error: "Clave incorrecta." }, { status: 401 });
  }

  failures = [];
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, await createSession(), {
    httpOnly: true,
    sameSite: "lax",
    secure: request.headers.get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });

  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE);

  return response;
}
