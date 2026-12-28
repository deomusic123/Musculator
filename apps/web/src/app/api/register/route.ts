import { NextResponse } from "next/server";
import { z } from "zod";
import { addressOf, blocked, countAttempt, inviteMatches, inviteMode, signedIn, tooMany } from "@/lib/server/account";
import { createUser, getProfile, saveProfile } from "@/lib/server/db";
import { failure } from "@/lib/server/http";
import { hashPassword } from "@/lib/server/password";

const bodySchema = z.object({
  name: z.string().trim().min(1, "Poné tu nombre.").max(60),
  email: z.string().trim().toLowerCase().max(254).email("Revisá el correo."),
  password: z.string().min(8, "La clave necesita 8 caracteres o más.").max(200),
  invite: z.string().max(80).default(""),
});

export async function POST(request: Request) {
  try {
    const body = bodySchema.safeParse(await request.json());
    if (!body.success) return NextResponse.json({ error: body.error.issues[0]?.message ?? "Revisá los datos." }, { status: 400 });
    const { name, email, password, invite } = body.data;

    const mode = inviteMode();
    if (mode === "cerrado") return NextResponse.json({ error: "El registro está cerrado por ahora." }, { status: 403 });
    const key = `registro:${addressOf(request)}`;
    if (blocked(key, 15)) return tooMany();
    countAttempt(key);
    if (mode === "codigo" && !inviteMatches(invite)) return NextResponse.json({ error: "Ese código de invitación no es válido." }, { status: 403 });

    const user = createUser(email, await hashPassword(password));
    if (!user) return NextResponse.json({ error: "Ya hay una cuenta con ese correo. Probá entrar." }, { status: 409 });
    // Si heredo los datos de la version anterior, se respeta lo que ya habia cargado.
    saveProfile(user.id, { ...getProfile(user.id), name });

    return await signedIn(user, request);
  } catch (error) {
    return failure(error);
  }
}
