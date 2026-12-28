import { dayLogSchema, machineSchema, mealSchema, profileSchema, remindersSchema, routineSchema, workoutRecordSchema } from "@musculator/contracts";
import { NextResponse } from "next/server";
import { remove, saveDay, saveMachine, saveMeal, saveProfile, saveReminders, saveRoutine, saveWorkout } from "@/lib/server/db";
import { requireUser } from "@/lib/server/account";
import { failure } from "@/lib/server/http";

/** Guardar es idempotente: el id lo crea el celular, asi reintentar sin señal no duplica. */
const save: Record<string, (user: string, body: unknown) => void> = {
  workout: (user, body) => saveWorkout(user, workoutRecordSchema.parse(body)),
  meal: (user, body) => saveMeal(user, mealSchema.parse(body)),
  day: (user, body) => saveDay(user, dayLogSchema.parse(body)),
  machine: (user, body) => saveMachine(user, machineSchema.parse(body)),
  routine: (user, body) => saveRoutine(user, routineSchema.parse(body)),
  reminders: (user, body) => saveReminders(user, remindersSchema.parse(body)),
  profile: (user, body) => saveProfile(user, profileSchema.parse(body)),
};

interface Context {
  params: Promise<{ kind: string }>;
}

export async function PUT(request: Request, { params }: Context) {
  try {
    const user = await requireUser();
    const { kind } = await params;
    if (!Object.hasOwn(save, kind)) return NextResponse.json({ error: "No existe." }, { status: 404 });
    save[kind]!(user.id, await request.json());

    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const user = await requireUser();
    const { kind } = await params;
    const id = new URL(request.url).searchParams.get("id");
    if (!id || (kind !== "workout" && kind !== "meal" && kind !== "machine" && kind !== "routine")) return NextResponse.json({ error: "No existe." }, { status: 404 });
    remove(user.id, kind, id);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
