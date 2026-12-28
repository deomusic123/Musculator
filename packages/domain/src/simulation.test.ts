/**
 * Personas inventadas que comen y entrenan 26 semanas siguiendo lo que dice la app.
 * Cuida que los calculos sigan sirviendo con datos como los reales: balanza que sube
 * y baja, dias a medio cargar, faltas y esfuerzos anotados a ojo.
 * Con mas personas y los numeros a la vista: SIM=40 npx tsx --test packages/domain/src/simulation.test.ts
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyProfile, type DayLog, type Meal, type Profile, type WorkoutDraftSet, type WorkoutRecord } from "@musculator/contracts";
import { dayKey, exerciseHistory, findExercise, latestWeight, nutritionTargets, personalTargets, repRange, steadySlope, suggestNext, weightSignal, weightStep } from "./index";

const DAY = 86_400_000;
const START = new Date("2026-01-05T18:00:00").getTime();
const DAYS = 26 * 7;
const PEOPLE = Number(process.env.SIM ?? 6);

interface Person {
  name: string;
  profile: Partial<Profile>;
  /** Gasto real sobre el de reposo. */
  spend: number;
  strength: number;
  gain: number;
  cycleKg?: number;
  /** Parte de lo que come que llega a cargar. */
  logged?: number;
  skips?: number;
  fixedRpe?: boolean;
}

const people: Person[] = [
  { name: "Principiante, volumen", profile: { sex: "m", birthYear: 2001, heightCm: 178, weightKg: 68, goal: "volumen", activity: "media" }, spend: 1.55, strength: 0.75, gain: 0.009 },
  { name: "Intermedia, bajar grasa", profile: { sex: "f", birthYear: 1994, heightCm: 164, weightKg: 67, goal: "definicion", activity: "media" }, spend: 1.5, strength: 0.6, gain: 0.0015, cycleKg: 0.8 },
  { name: "Avanzado, fuerza", profile: { sex: "m", birthYear: 1990, heightCm: 182, weightKg: 92, goal: "fuerza", activity: "alta" }, spend: 1.7, strength: 1.6, gain: 0.0006 },
  { name: "118 kg, bajar grasa", profile: { sex: "m", birthYear: 1980, heightCm: 176, weightKg: 118, goal: "definicion", activity: "baja" }, spend: 1.4, strength: 1, gain: 0.004 },
  { name: "Mayor, mantenimiento", profile: { sex: "f", birthYear: 1961, heightCm: 158, weightKg: 60, goal: "mantenimiento", activity: "baja" }, spend: 1.4, strength: 0.45, gain: 0.002 },
  { name: "Falta seguido", profile: { sex: "m", birthYear: 1997, heightCm: 175, weightKg: 74, goal: "volumen", activity: "media" }, spend: 1.5, strength: 0.95, gain: 0.003, skips: 0.3 },
  { name: "No anota el esfuerzo", profile: { sex: "m", birthYear: 1995, heightCm: 180, weightKg: 80, goal: "volumen", activity: "media" }, spend: 1.55, strength: 1.1, gain: 0.0015, fixedRpe: true },
  { name: "Carga el 80% de lo que come", profile: { sex: "f", birthYear: 1998, heightCm: 168, weightKg: 72, goal: "definicion", activity: "media" }, spend: 1.45, strength: 0.7, gain: 0.002, cycleKg: 0.8, logged: 0.8 },
];

/** Azar repetible: la misma semilla da siempre la misma persona. */
function dice(seed: number) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return { next, bell: () => Math.sqrt(-2 * Math.log(next() + 1e-12)) * Math.cos(2 * Math.PI * next()) };
}

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1);

const meal = (day: string, index: number, kcal: number): Meal => ({
  id: `${day}-${index}`, day, eatenAt: `${day}T12:00:00.000Z`, name: "c", source: "manual",
  items: [{ name: "c", grams: 100, kcal, protein: 0, carbs: 0, fat: 0, fiber: 0, foodId: null, origin: "manual" }],
});

function eat(person: Person, seed: number, learns = true) {
  const { next, bell } = dice(seed);
  const profile: Profile = { ...emptyProfile, ...person.profile };
  const own = person.spend * (1 + 0.08 * bell());
  const weights: number[] = [];
  const days: DayLog[] = [];
  const meals: Meal[] = [];
  let weight = profile.weightKg!;
  let falseAlerts = 0;
  let checks = 0;
  const errors: number[] = [];
  const lowest = { ratio: Infinity };

  for (let d = 0; d < DAYS; d += 1) {
    const now = START + d * DAY;
    const today = dayKey(now);
    const recent = { profile, days: days.slice(-60), meals: meals.slice(-200) };
    const plain = nutritionTargets(profile, latestWeight(recent.days), new Date(now))!;
    const targets = learns ? personalTargets(recent, now)! : { ...plain, learned: false };
    const resting = 10 * weight + 6.25 * profile.heightCm! - 5 * (2026 - profile.birthYear!) + (profile.sex === "m" ? 5 : -161);
    const spent = resting * own;
    // La persona ve lo que carga: si carga el 80%, come mas de lo que cree.
    const eaten = (targets.kcal / (person.logged ?? 1)) * (1 + 0.1 * bell());
    weight += (eaten - spent) / 7700;
    weights.push(weight);
    lowest.ratio = Math.min(lowest.ratio, targets.kcal / resting);
    const luck = next();
    const parts = luck < 0.08 ? 0 : luck < 0.18 ? 1 : 3;
    for (let index = 0; index < parts; index += 1) meals.push(meal(today, index, (eaten * (person.logged ?? 1)) / 3));
    if (next() < 4 / 7) days.push({ day: today, waterMl: 0, sleepHours: null, pain: null, weightKg: Math.round((weight + 0.5 * bell() + (person.cycleKg ?? 0) * Math.sin((d * 2 * Math.PI) / 28)) * 10) / 10 } as DayLog);

    if (d >= 60 && d % 7 === 0) {
      const span = profile.sex === "f" ? 56 : 28;
      const slope = steadySlope(days, profile.sex, now);
      const real = { perWeek: ((weights[d]! - weights[d - span]!) / span) * 7, error: 0, span };
      const signal = slope ? weightSignal(slope, weight, profile.goal) : "bien";
      checks += 1;
      if (signal !== "bien" && signal !== weightSignal(real, weight, profile.goal)) falseAlerts += 1;
      errors.push((Math.abs(targets.maintenance - spent * (person.logged ?? 1)) / (spent * (person.logged ?? 1))) * 100);
    }
  }

  return { falseAlerts: (falseAlerts / checks) * 100, error: mean(errors), lowest: lowest.ratio, weekly: ((weights.at(-1)! - weights[59]!) / weights[59]! / ((DAYS - 60) / 7)) * 100 };
}

const lifts: Record<string, number> = { "bench-press": 90, "barbell-row": 85, "lateral-raise": 14, "barbell-curl": 42, "back-squat": 120, "leg-extension": 70, "romanian-deadlift": 120, "rope-pushdown": 40 };
const week: Record<number, string[]> = { 0: ["bench-press", "lateral-raise", "rope-pushdown"], 1: ["back-squat", "leg-extension"], 3: ["barbell-row", "barbell-curl", "lateral-raise"], 4: ["romanian-deadlift", "bench-press", "leg-extension"] };

function train(person: Person, seed: number) {
  const { next, bell } = dice(seed + 1);
  const goal = person.profile.goal!;
  // Cuantas repeticiones rinde cada persona a un mismo porcentaje varia: no es la formula de la app.
  const curve = 30 * (1 + 0.12 * bell());
  const real = Object.fromEntries(Object.entries(lifts).map(([slug, value]) => [slug, value * person.strength]));
  const first = { ...real };
  const records: WorkoutRecord[] = [];
  const track: Record<string, { last: number; same: number; stuck: number; jump: number; turns: number; way: number; errors: number[]; blind: number; done: number; failed: number }> = {};

  for (let d = 0; d < DAYS; d += 1) {
    const slugs = week[d % 7];
    if (!slugs || next() < (person.skips ?? 0.06)) continue;
    const now = START + d * DAY;
    const entries = slugs.map((slug) => {
      const stats = (track[slug] ??= { last: 0, same: 0, stuck: 0, jump: 0, turns: 0, way: 0, errors: [], blind: 0, done: 0, failed: 0 });
      const max = real[slug]! * (1 + 0.025 * bell());
      const [low] = repRange(slug, goal);
      const plan = suggestNext(records, slug, goal, now);
      const guess = real[slug]! / (1 + (low + 3) / 30);
      const step = weightStep(slug, guess);
      const sets: WorkoutDraftSet[] = plan.sets.length > 0 ? plan.sets : Array.from({ length: 3 }, () => ({ weightKg: Math.max(step, Math.floor(guess / step) * step), reps: low + 1, rpe: 8 }));
      const done = sets.map((set, index) => {
        const limit = Math.max(1, Math.floor(curve * ((max * (1 - 0.02 * index)) / set.weightKg! - 1) + 0.5));
        const reps = Math.max(1, Math.min(set.reps!, limit));
        if (limit <= set.reps!) stats.failed += 1;
        return { weightKg: set.weightKg!, reps, rpe: person.fixedRpe ? 8 : Math.max(6, Math.min(10, Math.round(10 - (limit - reps) + 0.5 * bell()))) };
      });
      const top = Math.max(...done.map((set) => set.weightKg));
      stats.done += done.length;
      if (top === stats.last) stats.same += 1;
      else {
        const way = Math.sign(top - stats.last);
        if (stats.last > 0 && way > 0) stats.jump = Math.max(stats.jump, (top / stats.last - 1) * 100);
        if (stats.way !== 0 && way !== stats.way) stats.turns += 1;
        stats.way = stats.last > 0 ? way : 0;
        stats.same = 0;
      }
      stats.stuck = Math.max(stats.stuck, stats.same);
      stats.last = top;
      const record = { id: "x", title: "t", startedAt: new Date(now).toISOString(), entries: [{ slug, name: slug, sets: done }] };
      const seen = exerciseHistory([record], slug)[0]!.oneRepMax;
      if (seen === null) stats.blind += 1;
      else stats.errors.push(((seen - max) / max) * 100);
      real[slug]! *= 1 + person.gain * Math.exp(-(real[slug]! / first[slug]! - 1) * 4) * (goal === "definicion" ? 0.5 : 1);
      return { slug, name: slug, sets: done };
    });
    records.unshift({ id: `d${d}`, title: "t", startedAt: new Date(now).toISOString(), entries });
  }

  return Object.entries(track).map(([slug, stats]) => ({ slug, compound: findExercise(slug)!.isCompound, ...stats, sessions: stats.done / 3 }));
}

const show = (name: string, values: Record<string, number>) => process.env.SIM && console.log(name.padEnd(30), Object.entries(values).map(([key, value]) => `${key} ${value.toFixed(1)}`).join("  "));

for (const person of people) {
  test(`26 semanas de comida: ${person.name}`, () => {
    const runs = Array.from({ length: PEOPLE }, (_, seed) => eat(person, seed * 7919 + 17));
    const before = Array.from({ length: PEOPLE }, (_, seed) => eat(person, seed * 7919 + 17, false));
    const result = { "avisos falsos %": mean(runs.map((run) => run.falseAlerts)), "error gasto %": mean(runs.map((run) => run.error)), "solo formula %": mean(before.map((run) => run.error)), "peso %/sem": mean(runs.map((run) => run.weekly)), "antes": mean(before.map((run) => run.weekly)), "minimo/reposo": Math.min(...runs.map((run) => run.lowest)) };
    show(person.name, result);
    assert.ok(result["error gasto %"] < result["solo formula %"], "aprender tiene que acertar mas que la formula sola");
    assert.ok(result["avisos falsos %"] <= 8, `avisos falsos ${result["avisos falsos %"]}`);
    assert.ok(result["error gasto %"] <= (person.logged ? 16 : 7), `gasto ${result["error gasto %"]}`);
    assert.ok(result["minimo/reposo"] >= 0.93, `objetivo muy bajo ${result["minimo/reposo"]}`);
    const [min, max] = { volumen: [0.05, 0.5], definicion: [-1, -0.15], mantenimiento: [-0.15, 0.15], fuerza: [-0.1, 0.35] }[person.profile.goal!] as [number, number];
    assert.ok(result["peso %/sem"] >= min && result["peso %/sem"] <= max, `peso ${result["peso %/sem"]}`);
  });

  test(`26 semanas de fuerza: ${person.name}`, () => {
    const all = Array.from({ length: PEOPLE }, (_, seed) => train(person, seed * 7919 + 17)).flat();
    for (const compound of [true, false]) {
      const list = all.filter((item) => item.compound === compound);
      const result = { "sesgo 1RM %": mean(list.flatMap((item) => item.errors)), "sin 1RM %": mean(list.map((item) => (item.blind / item.sessions) * 100)), "salto max %": Math.max(...list.map((item) => item.jump)), "ida y vuelta": mean(list.map((item) => item.turns)), "mismo peso max": Math.max(...list.map((item) => item.stuck)), "al limite %": mean(list.map((item) => (item.failed / item.done) * 100)) };
      show(`  ${person.name} ${compound ? "grandes" : "aislados"}`, result);
      assert.ok(Math.abs(result["sesgo 1RM %"]) <= 8, `1RM ${result["sesgo 1RM %"]}`);
      // Con muchas repeticiones no se estima a proposito: pasa mas con pesos chicos.
      assert.ok(result["sin 1RM %"] <= 30, `sin 1RM ${result["sin 1RM %"]}`);
      assert.ok(result["ida y vuelta"] <= 12, `ida y vuelta ${result["ida y vuelta"]}`);
    }
  });
}
