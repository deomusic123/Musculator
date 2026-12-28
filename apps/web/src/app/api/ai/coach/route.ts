import { NextResponse } from "next/server";
import { coachReply } from "@/lib/server/ai/coach";
import { chatHistory, clearChat } from "@/lib/server/db";
import { requireUser } from "@/lib/server/account";
import { failure } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

export async function GET() {
  try {
    return NextResponse.json({ messages: chatHistory((await requireUser()).id, 60) });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = (await request.json()) as { text?: unknown };
    const text = typeof body.text === "string" ? body.text.trim().slice(0, 3000) : "";
    if (!text) return NextResponse.json({ error: "Escribí una pregunta." }, { status: 400 });

    return new Response(coachReply(user.id, text), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE() {
  try {
    clearChat((await requireUser()).id);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
