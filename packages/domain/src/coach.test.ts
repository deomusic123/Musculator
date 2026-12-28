import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyProfile, profileSchema, type WorkoutDraftSet, type WorkoutRecord } from "@musculator/contracts";
import {
  buildDossier, estimateOneRepMax, exerciseCatalog, mealTotals, muscleRecovery, muscleSets, newRecords, nutritionTargets, realReadiness, suggestNext, weightTrend,
  createTrainingTemplateSession, trainingTemplates,
} from "./index";

const NOW = new Date("2026-12-20T18:00:00Z").getTime();
let n = 0;
const rec = (daysAgo: number, slug: string, sets: WorkoutDraftSet[]): WorkoutRecord => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, title: "t", startedAt: new Date(NOW - daysAgo * 86_400_000).toISOString(), entries: [{ slug, name: slug, sets }],
});
const x = (count: number, reps: number, weightKg: number, rpe = 8) => Array.from({ length: count }, () => ({ reps, weightKg, rpe }));

test("catalogo: slugs unicos y secundarios sin repetir el principal", () => {
  assert.equal(new Set(exerciseCatalog.map((e) => e.slug)).size, exerciseCatalog.length);
  exerciseCatalog.forEach((e) => assert.ok(!e.secondaryMuscles.includes(e.primaryMuscle), e.slug));
  trainingTemplates.forEach((t) => assert.ok(createTrainingTemplateSession(t.id).entries.length > 0));
});
test("1RM: Epley con repeticiones en reserva", () => {
  assert.equal(estimateOneRepMax({ reps: 5, weightKg: 100, rpe: 10 }), 116.7);
  assert.equal(estimateOneRepMax({ reps: 5, weightKg: 100, rpe: 8 }), 123.3);
  assert.equal(estimateOneRepMax({ reps: 1, weightKg: 100, rpe: 10 }), 100);
  assert.equal(estimateOneRepMax({ reps: 15, weightKg: 100, rpe: 10 }), null);
});
test("progresion: sube al completar el rango", () => {
  const s = suggestNext([rec(5, "bench-press", x(3, 10, 80))], "bench-press", "volumen", NOW);
  assert.equal(s.action, "subir"); assert.equal(s.sets[0]!.weightKg, 82.5); assert.equal(s.sets[0]!.reps, 6);
});
test("progresion: repite, baja, retoma y primera vez", () => {
  const r = suggestNext([rec(5, "bench-press", x(3, 8, 80))], "bench-press", "volumen", NOW);
  assert.equal(r.action, "repetir"); assert.deepEqual([r.sets[0]!.weightKg, r.sets[0]!.reps], [80, 9]);
  const b = suggestNext([rec(5, "bench-press", x(3, 4, 80, 10))], "bench-press", "volumen", NOW);
  assert.equal(b.action, "bajar"); assert.ok(b.sets[0]!.weightKg! < 80);
  const v = suggestNext([rec(40, "bench-press", x(3, 10, 80))], "bench-press", "volumen", NOW);
  assert.equal(v.action, "retomar"); assert.equal(v.sets[0]!.weightKg, 72.5);
  assert.equal(suggestNext([], "bench-press", "volumen", NOW).action, "primera");
});
test("progresion: con pesos chicos nunca queda en cero ni negativo", () => {
  const s = suggestNext([rec(5, "lateral-raise", x(3, 6, 2, 10))], "lateral-raise", "volumen", NOW);
  assert.ok(s.sets.every((set) => set.weightKg! >= 1));
});
test("progresion: las series de aproximacion no cambian", () => {
  const s = suggestNext([rec(5, "back-squat", [{ reps: 10, weightKg: 40, rpe: 5 }, ...x(3, 10, 100)])], "back-squat", "volumen", NOW);
  assert.equal(s.sets[0]!.weightKg, 40); assert.equal(s.sets[1]!.weightKg, 105);
});
test("primera vez: una marca declarada da el peso de arranque, con margen", () => {
  const start = { ...emptyProfile, marks: [{ slug: "bench-press" as const, weightKg: 100, reps: 5 }] };
  const s = suggestNext([], "bench-press", "volumen", NOW, start);
  // 116,7 de maximo, 6 repeticiones con 2 en reserva y 10% menos.
  assert.deepEqual(s.sets[0], { weightKg: 82.5, reps: 6, rpe: 8 }); assert.equal(s.action, "primera");
  assert.equal(suggestNext([], "bench-press", "volumen", NOW, { ...start, trainingNow: "pausa_larga" }).sets[0]!.weightKg, 72.5);
  assert.equal(suggestNext([], "deadlift", "volumen", NOW, start).sets.length, 0);
  assert.equal(suggestNext([rec(5, "bench-press", x(3, 8, 60))], "bench-press", "volumen", NOW, start).sets[0]!.weightKg, 60);
});
test("nutricion: sin deficit con menos de 18 ni en embarazo", () => {
  const adult = { ...emptyProfile, sex: "f" as const, birthYear: 1995, heightCm: 165, weightKg: 65, goal: "definicion" as const };
  const at = new Date(NOW);
  const cut = nutritionTargets(adult, null, at)!; assert.ok(cut.kcal < cut.maintenance);
  for (const p of [{ ...adult, birthYear: 2010 }, { ...adult, conditions: ["embarazo" as const] }]) { const t = nutritionTargets(p, null, at)!; assert.equal(t.kcal, t.maintenance); }
});
test("perfil viejo: sigue siendo valido y pide el cuestionario", () => {
  const old = { name: "P", sex: null, birthYear: null, heightCm: null, weightKg: null, goal: "volumen", experience: "intermedio", activity: "media", daysPerWeek: 4, injuries: "" };
  assert.deepEqual(profileSchema.parse(old), { ...emptyProfile, name: "P" });
});
test("recuperacion: baja apenas entrenas y vuelve con las horas", () => {
  const at = (days: number) => muscleRecovery([rec(days, "bench-press", x(4, 8, 80, 9))], NOW).find((m) => m.muscle === "pectoral")?.recovered ?? 100;
  assert.ok(at(0.05) < 45); assert.ok(at(1) > at(0.05)); assert.equal(at(4), 100);
});
test("readiness: sin datos no inventa un numero", () => {
  assert.equal(realReadiness([], ["bench-press"], null, NOW).score, null);
  const tired = realReadiness([rec(0.3, "bench-press", x(6, 8, 80, 9))], ["bench-press"], 5, NOW);
  const fresh = realReadiness([rec(6, "bench-press", x(6, 8, 80, 9))], ["bench-press"], 8, NOW);
  assert.ok(tired.score! < 50); assert.equal(fresh.score, 100); assert.equal(tired.limiting?.muscle, "pectoral");
});
test("series por musculo: 1 principal, 0,5 secundario, sin entrada en calor", () => {
  const sets = muscleSets([rec(1, "bench-press", [{ reps: 10, weightKg: 20, rpe: 4 }, ...x(3, 8, 80)])], 0, NOW);
  assert.equal(sets.get("pectoral"), 3); assert.equal(sets.get("triceps"), 1.5);
});
test("marcas: la primera vez no cuenta, la mejora si", () => {
  const a = rec(7, "bench-press", x(3, 8, 80)); const b = rec(1, "bench-press", x(3, 8, 85));
  assert.equal(newRecords([], a).length, 0); assert.equal(newRecords([a], b)[0]?.kind, "fuerza"); assert.equal(newRecords([b], a).length, 0);
});
test("nutricion: Mifflin-St Jeor y null si falta un dato", () => {
  assert.equal(nutritionTargets(emptyProfile, 80), null);
  const t = nutritionTargets({ ...emptyProfile, sex: "m", birthYear: 1996, heightCm: 180, goal: "mantenimiento" }, 80, new Date(NOW))!;
  assert.equal(t.kcal, 2760); assert.equal(t.protein, 144); // (800+1125-150+5)*1.55 = 2759
  assert.ok(Math.abs(t.protein * 4 + t.fat * 9 + t.carbs * 4 - t.kcal) < 5);
});
test("tendencia de peso: pide datos y mide kg por semana", () => {
  const d = (i: number, w: number) => ({ day: `2026-12-${String(i).padStart(2, "0")}`, waterMl: 0, sleepHours: null, weightKg: w, pain: null });
  assert.equal(weightTrend([d(1, 80), d(2, 80), d(3, 80), d(4, 80)]), null);
  assert.equal(weightTrend([d(1, 80), d(8, 80.5), d(15, 81), d(22, 81.5)]), 0.5);
});
test("ficha: periodo vacio y con datos", () => {
  assert.equal(buildDossier({ profile: emptyProfile, workouts: [], meals: [], days: [] }, 8, NOW).sessions, 0);
  const d = buildDossier({ profile: emptyProfile, workouts: [rec(20, "bench-press", x(3, 8, 80)), rec(2, "bench-press", x(3, 8, 88))], meals: [], days: [] }, 8, NOW);
  assert.ok(Math.abs(d.exercises[0]!.changePercent! - 10) <= 0.2); assert.equal(d.nutrition.kcal, null);
  assert.equal(mealTotals([]).kcal, 0);
});
