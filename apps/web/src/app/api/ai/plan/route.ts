import { NextResponse } from "next/server";
import { createPlan } from "@/lib/server/ai/training";
import { failure } from "@/lib/server/http";

export const maxDuration = 180;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { text?: unknown };

    return NextResponse.json(await createPlan(typeof body.text === "string" ? body.text.slice(0, 4000) : ""));
  } catch (error) {
    return failure(error);
  }
}
