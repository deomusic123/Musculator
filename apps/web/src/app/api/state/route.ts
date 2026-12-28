import { NextResponse } from "next/server";
import { getState } from "@/lib/server/db";
import { requireUser } from "@/lib/server/account";
import { failure } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(getState(await requireUser()));
  } catch (error) {
    return failure(error);
  }
}
