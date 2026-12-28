import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyProfile, homeGearSchema, injuryAreaSchema, type Profile, type WorkoutRecord } from "@musculator/contracts";
import { findExercise, hasGear, isTimed, nextPlanDay, planDayFor, planLength, plans, planWeek, recommendPlans, restSeconds, careFor } from "./index";

const person = (change: Partial<Profile> = {}): Profile => ({ ...emptyProfile, experience: "avanzado", place: "gimnasio", ...change });
const big = ["pectoral", "dorsal", "cuadriceps", "femoral"] as const;
const small = ["deltoides-lateral", "deltoides-posterior", "biceps", "triceps", "gluteo", "pantorrilla"] as const;

test("planes: datos sanos", () => {
  assert.equal(new Set(plans.map((plan) => plan.id)).size, plans.length);
  for (const plan of plans) {
    assert.ok(plan.about.length <= 260 && plan.focus.length > 0);
    for (const day of plan.days) {
      assert.ok(day.name.length <= 40);
      assert.equal(new Set(day.rows.map(([slug]) => slug)).size, day.rows.length, `${plan.id} ${day.name} repite`);
      assert.ok(day.rows.filter((row) => row[3] === "pesada").length <= 1);
      day.rows.forEach(([slug, sets, reps, how], index) => {
        const exercise = findExercise(slug); assert.ok(exercise, slug); assert.ok(sets >= 1 && sets <= 5 && reps >= 1);
        if (how === "pesada") { assert.equal(index, 0, `${plan.id} ${slug}: lo pesado va primero`); assert.ok(["Barra", "Smith"].includes(exercise.equipment), slug); }
        if (how === "junto") { const mate = day.rows[index + 1]; assert.ok(mate, `${plan.id} ${slug} sin pareja`); assert.notEqual(findExercise(mate[0])!.primaryMuscle, exercise.primaryMuscle, `${plan.id} ${slug}: biserie del mismo musculo`); assert.equal(mate[1], sets, `${plan.id} ${slug}: series distintas`); }
        if (day.strength && exercise.isCompound) assert.ok(reps <= 6, `${plan.id} ${slug}`);
        if (!isTimed(slug)) assert.ok(restSeconds(slug, reps) >= 60);
      });
    }
  }
});
test("planes: series por semana segun lo que promete cada uno", () => {
  for (const plan of plans) {
    const week = planWeek(plan); const sets = (muscle: string) => week.get(muscle as never) ?? 0;
    if (process.env.VER) console.log(`${plan.name} | ${plan.perWeek}d ${planLength(plan)}min | ` + [...big, ...small].map((m) => `${m.slice(0, 12)} ${sets(m)}`).join(", "));
    for (const muscle of [...big, ...small]) assert.ok(sets(muscle) <= 24, `${plan.id} ${muscle} ${sets(muscle)}`);
    if (plan.place === "nada") continue;
    // Con 4 series por semana ya se progresa: es el piso de cualquier plan para los musculos grandes.
    for (const muscle of big) assert.ok(sets(muscle) >= 4, `${plan.id} ${muscle} ${sets(muscle)}`);
    if (plan.focus.includes("musculo") && plan.level !== "principiante") {
      for (const muscle of small.filter((m) => m !== "pantorrilla" && m !== "gluteo")) assert.ok(sets(muscle) >= 6, `${plan.id} ${muscle} ${sets(muscle)}`);
      for (const muscle of big) assert.ok(sets(muscle) >= (plan.perWeek === 3 ? 8 : 10), `${plan.id} ${muscle} ${sets(muscle)}`);
    }
    if (plan.focus.includes("pierna")) for (const muscle of ["gluteo", "femoral", "cuadriceps"] as const) assert.ok(sets(muscle) >= 12, `${plan.id} ${muscle} ${sets(muscle)}`);
    if (plan.focus.includes("torso")) assert.ok(sets("deltoides-lateral") >= 10 && sets("biceps") >= 12 && sets("triceps") >= 12, plan.id);
  }
});
test("cinco dias: todos los musculos en 10 series o mas", () => {
  const week = planWeek(plans.find((plan) => plan.id === "cinco-dias")!);
  for (const muscle of [...big, ...small]) assert.ok(week.get(muscle)! >= 10, `${muscle} ${week.get(muscle)}`);
});
test("planes: el tiempo es el que dicen", () => {
  for (const plan of plans) { const max = plan.id === "express-30" ? 30 : plan.id === "sin-equipo" ? 40 : plan.focus.includes("tiempo") ? 55 : 70; assert.ok(planLength(plan) <= max, `${plan.id} ${planLength(plan)}`); }
});
test("planes: con cualquier equipo y molestia solo quedan ejercicios posibles y sin repetir", () => {
  const gears = [[], ["mancuernas"], ["mancuernas", "banco"], ["barra", "banco", "rack"], ["maquinas", "poleas"], [...homeGearSchema.options]] as Profile["homeGear"][];
  for (const plan of plans) for (const area of [undefined, ...injuryAreaSchema.options]) for (const homeGear of gears) for (const experience of ["principiante", "avanzado"] as const) {
    const profile = person({ place: "casa", homeGear, experience, injuryAreas: area ? [area] : [] });
    plan.days.forEach((_, index) => {
      const rows = planDayFor(plan, index, profile);
      assert.equal(new Set(rows.map((row) => row.slug)).size, rows.length);
      rows.forEach((row, at) => { assert.ok(hasGear(row.slug, profile) && !careFor(profile).has(row.slug), `${plan.id} ${row.slug} ${area}`); if (row.pair) assert.ok(rows[at + 1]); });
    });
  }
  // En gimnasio completo ninguna molestia sola deja un dia vacio.
  for (const plan of plans.filter((item) => item.place === "gimnasio")) for (const area of injuryAreaSchema.options) plan.days.forEach((day, index) => assert.ok(planDayFor(plan, index, person({ injuryAreas: [area] })).length >= 2, `${plan.id} ${day.name} ${area}`));
});
test("planes: en gimnasio y sin molestias no cambia nada", () => {
  for (const plan of plans) plan.days.forEach((day, index) => assert.deepEqual(planDayFor(plan, index, person()).map((row) => [row.slug, row.sets, row.reps, row.instead]), day.rows.map(([slug, sets, reps]) => [slug, sets, reps, undefined])));
});
test("planes: el dia avanza con lo hecho y da la vuelta", () => {
  const plan = plans.find((item) => item.id === "ppl-3")!; const start = "2026-12-01T10:00:00.000Z";
  const done = (day: number, at: string, id = plan.id): WorkoutRecord => ({ id: at, title: "t", startedAt: at, entries: [], plan: { id, day } });
  assert.equal(nextPlanDay(plan, start, []), 0);
  assert.equal(nextPlanDay(plan, start, [done(0, "2026-12-02T10:00:00.000Z")]), 1);
  assert.equal(nextPlanDay(plan, start, [done(0, "2026-12-02T10:00:00.000Z"), done(2, "2026-12-05T10:00:00.000Z"), done(1, "2026-12-06T10:00:00.000Z", "ppl-6")]), 0);
  assert.equal(nextPlanDay(plan, start, [done(1, "2026-11-20T10:00:00.000Z")]), 0);
});
test("recomendacion: la primera opcion tiene sentido", () => {
  const first = (change: Partial<Profile>) => recommendPlans(person({ experience: "intermedio", ...change }))[0]!.id;
  assert.equal(first({ experience: "principiante", daysPerWeek: 3 }), "cuerpo-entero-3");
  assert.equal(first({ daysPerWeek: 4 }), "torso-pierna-4");
  assert.equal(first({ daysPerWeek: 5 }), "cinco-dias");
  assert.equal(first({ experience: "avanzado", daysPerWeek: 6 }), "ppl-6");
  assert.equal(first({ daysPerWeek: 4, priorities: ["gluteos", "piernas"] }), "pierna-gluteo-4");
  assert.equal(first({ daysPerWeek: 4, priorities: ["pecho", "espalda"] }), "torso-4");
  assert.equal(first({ daysPerWeek: 3, goal: "fuerza" }), "fuerza-3");
  assert.equal(first({ experience: "principiante", daysPerWeek: 3, sessionMinutes: 30 }), "express-30");
  assert.equal(first({ place: "casa", homeGear: ["mancuernas"], daysPerWeek: 3 }), "casa-mancuernas");
  assert.equal(first({ place: "sin_equipo", daysPerWeek: 3 }), "sin-equipo");
  assert.equal(first({ experience: "principiante", trainingNow: "pausa_larga", daysPerWeek: 2 }), "volver-a-moverte");
});
