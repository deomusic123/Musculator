import { NextResponse } from "next/server";
import { z } from "zod";
import { addressOf, blocked, countAttempt, forgetAttempts, signedIn, tooMany } from "@/lib/server/account";
import { findUser } from "@/lib/server/db";
import { failure } from "@/lib/server/http";
import { checkPassword } from "@/lib/server/password";
import { SESSION_COOKIE } from "@/lib/session";

const bodySchema = z.object({ email: z.string().trim().toLowerCase().max(254), password: z.string().max(200) });

export async function POST(request: Request) {
  try {
    const { email, password } = bodySchema.parse(await request.json());
    const byEmail = `clave:${email}`;
    const byAddress = `ingreso:${addressOf(request)}`;
    if (blocked(byEmail, 8) || blocked(byAddress, 40)) return tooMany();
    // Se cuenta antes de comprobar: muchos pedidos juntos no esquivan el freno.
    countAttempt(byEmail);
    countAttempt(byAddress);

    const user = findUser("email", email);
    if (!(await checkPassword(password, user?.password)) || !user) return NextResponse.json({ error: "El correo o la clave no coinciden." }, { status: 401 });

    forgetAttempts(byEmail);

    return await signedIn(user, request);
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE);

  return response;
}
