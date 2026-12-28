import { NextResponse } from "next/server";
import { identifyMachine } from "@/lib/server/ai/training";
import { requireUser } from "@/lib/server/account";
import { failure } from "@/lib/server/http";

export const maxDuration = 180;

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = (await request.json()) as { image?: unknown };

    return NextResponse.json(await identifyMachine(user.id, body.image));
  } catch (error) {
    return failure(error);
  }
}
