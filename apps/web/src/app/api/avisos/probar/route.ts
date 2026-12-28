import { NextResponse } from "next/server";
import { z } from "zod";
import { blocked, countAttempt, requireUser } from "@/lib/server/account";
import { failure } from "@/lib/server/http";
import { push } from "@/lib/server/push";

/** Manda uno ya mismo, solo al telefono que lo pide. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const { endpoint } = z.object({ endpoint: z.string().min(1).max(1000) }).parse(await request.json());
    if (blocked(`probar:${user.id}`, 10)) return NextResponse.json({ error: "Ya probaste varias veces. Esperá unos minutos." }, { status: 429 });
    countAttempt(`probar:${user.id}`);
    const sent = await push(user.id, { kind: "descanso", title: "Los avisos funcionan", body: "Así te van a llegar.", url: "/notificaciones" }, { ttl: 60, only: endpoint });
    if (sent === 0) return NextResponse.json({ error: "No se pudo entregar. Apagá y volvé a prender los avisos." }, { status: 502 });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
