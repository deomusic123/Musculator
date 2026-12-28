import { NextResponse } from "next/server";
import { identifyMachine } from "@/lib/server/ai/training";
import { failure } from "@/lib/server/http";

export const maxDuration = 180;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { image?: unknown };

    return NextResponse.json(await identifyMachine(body.image));
  } catch (error) {
    return failure(error);
  }
}
