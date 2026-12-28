import { NextResponse } from "next/server";
import { analyzePlate } from "@/lib/server/ai/meal";
import { failure } from "@/lib/server/http";

export const maxDuration = 180;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { image?: unknown; note?: unknown };

    return NextResponse.json(await analyzePlate(body.image, typeof body.note === "string" ? body.note.slice(0, 400) : ""));
  } catch (error) {
    return failure(error);
  }
}
