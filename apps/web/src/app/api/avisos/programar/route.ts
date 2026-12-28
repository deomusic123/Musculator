import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/server/account";
import { failure } from "@/lib/server/http";
import { cancelLive, scheduleLive } from "@/lib/server/reminders";

/** El telefono manda cuanto falta, no la hora: asi no importa si su reloj difiere. `null` cancela. */
const bodySchema = z.object({ kind: z.enum(["descanso", "olvido"]), inMs: z.number().int().min(0).max(4 * 3_600_000).nullable(), body: z.string().max(140).default("") });

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const { kind, inMs, body } = bodySchema.parse(await request.json());
    if (inMs === null) cancelLive(user.id, kind);
    else scheduleLive(user.id, kind, inMs, body);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
