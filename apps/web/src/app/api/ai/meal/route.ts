import { NextResponse } from "next/server";
import { analyzePlate } from "@/lib/server/ai/meal";
import { requireUser } from "@/lib/server/account";
import { getData } from "@/lib/server/db";
import { failure } from "@/lib/server/http";

export const maxDuration = 180;

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = (await request.json()) as { images?: unknown; note?: unknown };

    return NextResponse.json(await analyzePlate(Array.isArray(body.images) ? body.images : [], typeof body.note === "string" ? body.note.slice(0, 1500) : "", getData(user.id).meals));
  } catch (error) {
    return failure(error);
  }
}
