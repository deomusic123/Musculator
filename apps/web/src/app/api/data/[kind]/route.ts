import { dayLogSchema, machineSchema, mealSchema, profileSchema, routineSchema, workoutRecordSchema } from "@musculator/contracts";
import { NextResponse } from "next/server";
import { remove, saveDay, saveMachine, saveMeal, saveProfile, saveRoutine, saveWorkout } from "@/lib/server/db";
import { failure } from "@/lib/server/http";

/** Guardar es idempotente: el id lo crea el celular, asi reintentar sin señal no duplica. */
const save: Record<string, (body: unknown) => void> = {
  workout: (body) => saveWorkout(workoutRecordSchema.parse(body)),
  meal: (body) => saveMeal(mealSchema.parse(body)),
  day: (body) => saveDay(dayLogSchema.parse(body)),
  machine: (body) => saveMachine(machineSchema.parse(body)),
  routine: (body) => saveRoutine(routineSchema.parse(body)),
  profile: (body) => saveProfile(profileSchema.parse(body)),
};

interface Context {
  params: Promise<{ kind: string }>;
}

export async function PUT(request: Request, { params }: Context) {
  try {
    const { kind } = await params;
    if (!Object.hasOwn(save, kind)) return NextResponse.json({ error: "No existe." }, { status: 404 });
    save[kind]!(await request.json());

    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const { kind } = await params;
    const id = new URL(request.url).searchParams.get("id");
    if (!id || (kind !== "workout" && kind !== "meal" && kind !== "machine" && kind !== "routine")) return NextResponse.json({ error: "No existe." }, { status: 404 });
    remove(kind, id);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
