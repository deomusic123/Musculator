import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyProfile, type WorkoutDraftSet, type WorkoutRecord } from "@musculator/contracts";
import { createTrainingTemplateSession, exerciseCatalog, findExercise, fitPlan, heavyFirst, isTimed, muscleSets, planMinutes, pushLast, restSeconds, suggestNext, trainingTemplates, warmupSets } from "./index";

const NOW = new Date("2026-12-20T18:00:00Z").getTime();
const rec = (daysAgo: number, slug: string, sets: WorkoutDraftSet[]): WorkoutRecord => ({ id: `x${daysAgo}`, title: "t", startedAt: new Date(NOW - daysAgo * 86_400_000).toISOString(), entries: [{ slug, name: slug, sets }] });
const x = (count: number, reps: number, weightKg: number, rpe = 8) => Array.from({ length: count }, () => ({ reps, weightKg, rpe }));
const items = (id: string) => createTrainingTemplateSession(id).entries.map((entry) => ({ slug: entry.slug, sets: entry.sets.length, reps: entry.sets[0]!.durationMinutes ?? entry.sets[0]!.reps! }));

test("descanso: mas para lo pesado con barra que para lo aislado", () => {
  assert.equal(restSeconds("deadlift", 6), 180); assert.equal(restSeconds("lateral-raise", 12), 75); assert.equal(restSeconds("plank"), 60);
  exerciseCatalog.forEach(({ slug }) => assert.ok(restSeconds(slug) >= 60 && restSeconds(slug) <= 180, slug));
});
test("serie pesada: una arriba y las demas 10% abajo, solo donde corresponde", () => {
  assert.deepEqual(heavyFirst("bench-press", x(3, 9, 80), 6).map((s) => [s.weightKg, s.reps]), [[82.5, 6], [75, 8], [75, 8]]);
  assert.deepEqual(heavyFirst("bench-press", x(3, 6, 80), 6).map((s) => s.weightKg), [80, 72.5, 72.5]);
  for (const [slug, weight] of [["bench-press", 30], ["bench-press", 0], ["dumbbell-bench-press", 40], ["leg-press", 200]] as const) assert.deepEqual(heavyFirst(slug, x(3, 8, weight), 6), x(3, 8, weight));
});
test("serie pesada: el historial la mantiene, sube, repite y baja", () => {
  const next = (sets: WorkoutDraftSet[], days = 5) => suggestNext([rec(days, "bench-press", sets)], "bench-press", "volumen", NOW);
  const shape = (s: ReturnType<typeof next>) => [s.action, ...s.sets.map((set) => `${set.weightKg}x${set.reps}`)];
  assert.deepEqual(shape(next([...x(1, 8, 80), ...x(2, 8, 72.5)])), ["subir", "82.5x6", "75x8", "75x8"]);
  assert.deepEqual(shape(next([...x(1, 6, 80), ...x(2, 8, 72.5)])), ["repetir", "80x7", "72.5x8", "72.5x8"]);
  assert.deepEqual(shape(next([...x(1, 8, 80, 10), ...x(2, 8, 72.5)])), ["repetir", "80x8", "72.5x8", "72.5x8"]);
  assert.deepEqual(shape(next([...x(1, 4, 80, 10), ...x(2, 6, 72.5)])), ["bajar", "75x6", "67.5x8", "67.5x8"]);
  assert.deepEqual(shape(next([...x(1, 10, 40, 5), ...x(1, 8, 80), ...x(2, 8, 72.5)])), ["subir", "40x10", "82.5x6", "75x8", "75x8"]);
  const stuck = suggestNext([4, 8, 12, 16, 20, 24].map((d) => rec(d, "bench-press", [...x(1, 7, 80), ...x(2, 8, 72.5)])), "bench-press", "volumen", NOW);
  assert.equal(stuck.action, "bajar"); assert.equal(stuck.sets[0]!.weightKg, 72.5);
  assert.deepEqual(shape(next([...x(1, 3, 40, 10), ...x(2, 6, 35)])), ["bajar", "37.5x6", "37.5x6", "37.5x6"]);
});
test("serie pesada: 20 semanas seguidas progresan sin perder el formato", () => {
  for (const [slug, start] of [["bench-press", 60], ["back-squat", 80], ["deadlift", 142.5], ["smith-incline-press", 47.5]] as const) {
    let records = [rec(200, slug, heavyFirst(slug, x(3, 8, start), 6))]; let max = start * 1.32;
    for (let week = 1; week <= 20; week += 1) {
      const plan = suggestNext(records, slug, "volumen", NOW - (200 - week * 7) * 86_400_000);
      assert.ok(plan.sets[0]!.weightKg! > plan.sets[1]!.weightKg!, `${slug} semana ${week}`); assert.equal(plan.sets[1]!.weightKg, plan.sets[2]!.weightKg);
      const done = plan.sets.map((set) => { const limit = Math.floor(30 * (max / set.weightKg! - 1)); return { ...set, reps: Math.max(1, Math.min(set.reps!, limit)), rpe: Math.max(6, Math.min(10, 10 - (limit - set.reps!))) }; });
      records = [rec(200 - week * 7, slug, done), ...records]; max *= 1.006;
    }
    assert.ok(records[0]!.entries[0]!.sets[0]!.weightKg! > start, slug);
  }
});
test("ultima serie: cerca del limite solo en aislamiento y sin motivos para cuidarse", () => {
  const rpe = (slug: string, change = {}) => pushLast(slug, x(3, 12, 10), { ...emptyProfile, experience: "intermedio", ...change }).map((s) => s.rpe);
  assert.deepEqual(rpe("lateral-raise"), [8, 8, 9]);
  for (const [slug, change] of [["deadlift", {}], ["plank", {}], ["lateral-raise", { experience: "principiante" }], ["lateral-raise", { injuryAreas: ["hombro"] }], ["lateral-raise", { conditions: ["corazon"] }]] as const) assert.deepEqual(rpe(slug, change), [8, 8, 8]);
});
test("aproximacion: sube de a poco, no pasa del peso y no baja de la barra", () => {
  assert.deepEqual(warmupSets("bench-press", 80), [{ weightKg: 40, reps: 5 }, { weightKg: 55, reps: 3 }, { weightKg: 67.5, reps: 1 }]);
  assert.deepEqual(warmupSets("lateral-raise", 10), []); assert.deepEqual(warmupSets("bench-press", 20), []); assert.deepEqual(warmupSets("pull-up", 10), []);
  for (const { slug, equipment } of exerciseCatalog) for (let kg = 1; kg < 200; kg += 3.5) warmupSets(slug, kg).forEach((s) => assert.ok(s.weightKg < kg && (equipment !== "Barra" || s.weightKg >= 20), `${slug} ${kg}`));
});
test("tiempo: el plan entra en los minutos y conserva lo principal", () => {
  for (const { id } of trainingTemplates.filter((t) => t.sessionKind === "strength")) {
    const all = items(id); assert.ok(planMinutes(all) >= 45 && planMinutes(all) <= 75, `${id} ${planMinutes(all)}`);
    for (const minutes of [30, 45, 60]) { const cut = fitPlan(all, minutes); assert.ok(planMinutes(cut) <= minutes * 1.1, `${id} ${minutes}`); assert.equal(cut[0]!.slug, all[0]!.slug); assert.ok(cut.length >= 2); }
    assert.deepEqual(fitPlan(all, null), all);
  }
});
test("semana de cinco dias: 8 a 20 series por musculo y un solo pesado por dia", () => {
  const strength = trainingTemplates.filter((t) => t.sessionKind === "strength");
  assert.equal(strength.length, 5);
  strength.forEach((t) => { assert.equal(t.entries.filter((e) => e.heavyFirst).length, 1, t.id); assert.ok(t.entries[0]!.heavyFirst); });
  const records = strength.map((t, day) => ({ ...rec(day, "plank", []), entries: createTrainingTemplateSession(t.id).entries.map(({ slug, name, sets }) => ({ slug, name, sets })) }));
  const week = muscleSets(records, 0, NOW + 1);
  if (process.env.SIM) console.log(Object.fromEntries(week), strength.map((t) => `${t.name} ${planMinutes(items(t.id))} min`));
  for (const muscle of ["pectoral", "dorsal", "deltoides-lateral", "deltoides-posterior", "biceps", "triceps", "cuadriceps", "femoral", "gluteo", "pantorrilla"] as const) assert.ok((week.get(muscle) ?? 0) >= 8 && week.get(muscle)! <= 20, `${muscle} ${week.get(muscle)}`);
  strength.flatMap((t) => t.entries).forEach((e) => assert.ok(findExercise(e.exerciseSlug!) && (isTimed(e.exerciseSlug!) || e.targetRepsMin)));
});
