import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyProfile, type DayLog, type Meal, type Profile, type WorkoutDraftSet, type WorkoutRecord } from "@musculator/contracts";
import { buildDossier, completeDays, dayKey, exerciseHistory, newRecords, nutritionTargets, personalTargets, steadySlope, suggestNext, weightSignal } from "./index";

const DAY = 86_400_000;
const NOW = new Date("2026-12-20T18:00:00Z").getTime();
let n = 0;
const rec = (daysAgo: number, slug: string, sets: WorkoutDraftSet[]): WorkoutRecord => ({ id: String(++n), title: "t", startedAt: new Date(NOW - daysAgo * DAY).toISOString(), entries: [{ slug, name: slug, sets }] });
const x = (count: number, reps: number, weightKg: number, rpe?: number): WorkoutDraftSet[] => Array.from({ length: count }, () => ({ reps, weightKg, ...(rpe ? { rpe } : {}) }));
const next = (records: WorkoutRecord[], slug: string) => suggestNext(records, slug, "volumen", NOW);
const meal = (daysAgo: number, kcal: number): Meal => ({
  id: String(++n), day: dayKey(NOW - daysAgo * DAY), eatenAt: new Date(NOW - daysAgo * DAY).toISOString(), name: "c", source: "manual",
  items: [{ name: "c", grams: 100, kcal, protein: 20, carbs: 0, fat: 0, fiber: 0, foodId: null, origin: "manual" }],
});
const weights = (count: number, perWeek: number, today: number, wave = 0) => Array.from({ length: count }, (_, i) => ({ day: dayKey(NOW - i * DAY), waterMl: 0, sleepHours: null, pain: null, weightKg: today - (perWeek * i) / 7 + wave * Math.sin((i * 2 * Math.PI) / 28) }) as DayLog);
const man: Profile = { ...emptyProfile, sex: "m", birthYear: 1990, heightCm: 180, weightKg: 80, goal: "volumen", activity: "media" };
const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

test("1. asistidas: menos ayuda es mejor", () => {
  const up = next([rec(3, "assisted-pull-up", x(3, 10, 40))], "assisted-pull-up");
  assert.equal(up.action, "subir"); assert.ok(up.sets[0]!.weightKg! < 40);
  assert.ok(next([rec(3, "assisted-pull-up", x(3, 3, 40, 10))], "assisted-pull-up").sets[0]!.weightKg! > 40);
  assert.equal(newRecords([rec(7, "assisted-pull-up", x(3, 8, 40))], rec(0, "assisted-pull-up", x(3, 8, 30)))[0]!.kind, "ayuda");
  assert.deepEqual(newRecords([rec(7, "assisted-pull-up", x(3, 8, 30))], rec(0, "assisted-pull-up", x(3, 8, 40))), []);
});
test("2. comida: ni hoy ni los dias a medias bajan el promedio", () => {
  const meals = [meal(0, 400), ...range(7).map((d) => meal(d, 2800)), ...range(7).map((d) => meal(d + 7, 400))];
  const { complete, partial } = completeDays(meals, dayKey(NOW));
  assert.equal(complete.length, 7); assert.equal(partial, 7);
  assert.equal(buildDossier({ profile: man, workouts: [], meals, days: [] }, 8, NOW).nutrition.kcal, 2800);
});
test("3. calorias: el gasto se corrige con el peso real, con limites", () => {
  const formula = nutritionTargets(man, 80, new Date(NOW))!;
  const eating = (kcal: number) => range(28).map((d) => meal(d, kcal));
  const steady = personalTargets({ profile: man, meals: eating(formula.maintenance - 300), days: weights(28, 0, 80) }, NOW)!;
  assert.ok(steady.learned); assert.ok(steady.maintenance < formula.maintenance - 100); assert.ok(steady.maintenance >= formula.maintenance - 300);
  assert.equal(personalTargets({ profile: man, meals: eating(2500).slice(0, 8), days: weights(28, 0, 80) }, NOW)!.learned, false);
  // Carga la mitad de lo que come: el objetivo nunca queda abajo del gasto en reposo.
  const cut: Profile = { ...man, goal: "definicion", activity: "baja" };
  const low = nutritionTargets(cut, 80, new Date(NOW))!;
  const floor = personalTargets({ profile: cut, meals: eating(low.maintenance * 0.65), days: weights(28, 0, 80) }, NOW)!;
  assert.ok(floor.kcal >= Math.round(low.maintenance / 1.4) - 10);
  const pregnant: Profile = { ...man, sex: "f", conditions: ["embarazo"] };
  assert.equal(personalTargets({ profile: pregnant, meals: eating(2000), days: weights(56, 0.4, 70) }, NOW)!.learned, false);
});
test("4. peso: el ritmo se mide en % y el ciclo no dispara avisos", () => {
  const signal = (perWeek: number, kg: number, goal: Profile["goal"]) => weightSignal(steadySlope(weights(28, perWeek, kg), "m", NOW)!, kg, goal);
  assert.equal(signal(-1.1, 130, "definicion"), "bien"); assert.equal(signal(-1.1, 50, "definicion"), "baja-rapido");
  assert.equal(signal(1.2, 75, "volumen"), "sube-rapido"); assert.equal(signal(0, 80, "definicion"), "quieto");
  assert.equal(signal(-0.8, 70, "mantenimiento"), "se-mueve");
  // Baja 0,3 kg por semana y el ciclo le mueve 1 kg: cualquiera sea el dia, no se avisa.
  range(28).forEach((shift) => {
    const days = weights(84, -0.3, 65, 1).slice(shift).map((day) => ({ ...day }));
    const slope = steadySlope(days, "f", NOW - shift * DAY);
    if (slope) assert.equal(weightSignal(slope, 65, "definicion"), "bien", `dia ${shift}`);
  });
  assert.equal(steadySlope(weights(28, -0.3, 65), "f", NOW), null);
});
test("5. estancado: baja y vuelve a subir, aunque no anote el esfuerzo", () => {
  const stuck = next(range(5).map((i) => rec(i * 4, "bench-press", x(3, 7, 80))), "bench-press");
  assert.equal(stuck.action, "bajar"); assert.equal(stuck.sets[0]!.weightKg, 72.5);
  assert.equal(next([rec(3, "bench-press", x(3, 3, 80))], "bench-press").action, "bajar");
  assert.equal(next(range(5).map((i) => rec(i * 4, "bench-press", x(3, 10 - i, 80))), "bench-press").action, "repetir");
});
test("6. pesos chicos: completa mas repeticiones antes de un salto grande", () => {
  assert.equal(next([rec(3, "lateral-raise", x(3, 15, 4))], "lateral-raise").action, "repetir");
  const up = next([rec(3, "lateral-raise", x(3, 20, 4))], "lateral-raise");
  assert.equal(up.action, "subir"); assert.equal(up.sets[0]!.weightKg, 5);
});
test("7. aislados: tienen maximo estimado hasta 20 repeticiones", () => {
  assert.ok(exerciseHistory([rec(1, "lateral-raise", x(3, 14, 8, 8))], "lateral-raise")[0]!.oneRepMax);
  assert.equal(exerciseHistory([rec(1, "bench-press", x(3, 15, 60, 10))], "bench-press")[0]!.oneRepMax, null);
});
test("proteina: con mucho peso no se dispara, y en peso normal no cambia", () => {
  const cut: Profile = { ...man, goal: "definicion" };
  assert.equal(nutritionTargets(cut, 150, new Date(NOW))!.protein, 216);
  assert.equal(nutritionTargets(cut, 75, new Date(NOW))!.protein, 165);
});
test("8. primeras semanas: se promedia sobre lo entrenado, no sobre todo el periodo", () => {
  const dossier = buildDossier({ profile: man, workouts: [0.5, 2, 4, 6].map((d) => rec(d, "bench-press", x(4, 8, 80, 8))), meals: [], days: [] }, 8, NOW);
  assert.equal(dossier.sessionsPerWeek, 4);
});
