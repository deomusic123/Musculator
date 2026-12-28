import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createSession, readSession, SESSION_COOKIE, SESSION_DAYS } from "../session";
import { findUser, type User } from "./db";

export class SessionError extends Error {}

/** La cuenta de quien hace el pedido. Se mira en la base: borrar la cuenta o cambiar la clave corta la sesion. */
export async function requireUser(): Promise<User> {
  const session = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  const user = session ? findUser("id", session.userId) : undefined;
  if (!user || user.epoch !== session!.epoch) throw new SessionError();

  return user;
}

export async function signedIn(user: User, request: Request) {
  const response = NextResponse.json({ user: user.id });
  response.cookies.set(SESSION_COOKIE, await createSession({ userId: user.id, epoch: user.epoch }), {
    httpOnly: true,
    sameSite: "lax",
    secure: request.headers.get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });

  return response;
}

/* ---- Alta. Publicada, sin codigo de invitacion no se puede registrar nadie. */

export function inviteMode(): "codigo" | "abierto" | "cerrado" {
  if (process.env.MUSCULATOR_INVITE?.trim()) return "codigo";

  return process.env.NODE_ENV === "production" ? "cerrado" : "abierto";
}

export const inviteMatches = (code: string) => code.trim().toLowerCase() === process.env.MUSCULATOR_INVITE?.trim().toLowerCase();

/* ---- Freno a los intentos, en memoria. */

const attempts = new Map<string, number[]>();
const WINDOW = 15 * 60_000;

function recent(key: string) {
  const kept = (attempts.get(key) ?? []).filter((at) => Date.now() - at < WINDOW);
  if (kept.length > 0) attempts.set(key, kept);
  else attempts.delete(key);

  return kept;
}

export const blocked = (key: string, max: number) => recent(key).length >= max;

export function countAttempt(key: string) {
  if (attempts.size > 5_000) Array.from(attempts.keys()).forEach(recent);
  attempts.set(key, [...recent(key), Date.now()]);
}

export const forgetAttempts = (key: string) => attempts.delete(key);

/** Detras del proxy, la ultima direccion es la que puso el proxy: las anteriores las puede inventar cualquiera. */
export const addressOf = (request: Request) => request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";

export const tooMany = () => NextResponse.json({ error: "Demasiados intentos. Esperá 15 minutos." }, { status: 429 });
