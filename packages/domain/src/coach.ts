import type { DayLog, Meal, MuscleGroupSlug, Profile, WorkoutDraftSet, WorkoutRecord } from "@musculator/contracts";
import { findExercise, isTimed } from "./catalog";

/*
 * Las cuentas del entrenador. Todo es determinista: la IA lee estos numeros,
 * nunca los inventa. Lo que es una estimacion se llama estimacion en pantalla.
 */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

const round1 = (value: number) => Math.round(value * 10) / 10;
const mean = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);

export function dayKey(value: Date | string | number) {
  const date = value instanceof Date ? value : new Date(value);

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/* ---------------------------------------------------------------- Fuerza */

/**
 * 1RM estimado con Epley, contando las repeticiones en reserva (10 - RPE).
 * Por encima de 12 repeticiones totales deja de ser confiable y no se calcula,
 * salvo en aislamiento, donde se acepta hasta 20 para poder seguir la evolucion.
 */
export function estimateOneRepMax(set: WorkoutDraftSet, maxReps = 12): number | null {
  if (!set.weightKg || !set.reps) return null;
  const toFailure = set.reps + (set.rpe ? clamp(10 - set.rpe, 0, 4) : 0);
  if (toFailure > maxReps) return null;

  return round1(toFailure === 1 ? set.weightKg : set.weightKg * (1 + toFailure / 30));
}

/** En estas maquinas los kilos son ayuda: menos es mejor. */
export function isAssisted(slug: string) {
  return slug === "assisted-pull-up" || slug === "assisted-dip";
}

export interface ExercisePoint {
  at: string;
  oneRepMax: number | null;
  /** El peso mas alto. En maquinas asistidas, la ayuda mas baja. */
  topWeight: number;
  topReps: number;
  volume: number;
  sets: WorkoutDraftSet[];
}

/** Historia de un ejercicio, de la mas vieja a la mas nueva. */
export function exerciseHistory(records: WorkoutRecord[], slug: string): ExercisePoint[] {
  const assisted = isAssisted(slug);
  const maxReps = findExercise(slug)?.isCompound ? 12 : 20;

  return records
    .flatMap((record) => {
      const sets = record.entries.filter((entry) => entry.slug === slug).flatMap((entry) => entry.sets);
      if (sets.length === 0) return [];
      const topWeight = (assisted ? Math.min : Math.max)(...sets.map((set) => set.weightKg ?? 0));
      const maxes = assisted ? [] : sets.map((set) => estimateOneRepMax(set, maxReps)).filter((value): value is number => value !== null);

      return [
        {
          at: record.startedAt,
          oneRepMax: maxes.length ? Math.max(...maxes) : null,
          topWeight,
          topReps: Math.max(...sets.filter((set) => (set.weightKg ?? 0) === topWeight).map((set) => set.reps ?? 0)),
          volume: assisted ? 0 : sets.reduce((sum, set) => sum + (set.reps ?? 0) * (set.weightKg ?? 0), 0),
          sets,
        },
      ];
    })
    .sort((left, right) => left.at.localeCompare(right.at));
}

export interface PersonalRecord {
  slug: string;
  name: string;
  kind: "fuerza" | "peso" | "repeticiones" | "ayuda";
  value: number;
  previous: number;
}

/** Marcas nuevas de un entreno contra todo lo anterior. La primera vez de un ejercicio no cuenta. */
export function newRecords(before: WorkoutRecord[], current: WorkoutRecord): PersonalRecord[] {
  return Array.from(new Set(current.entries.map((entry) => entry.slug))).flatMap((slug): PersonalRecord[] => {
    const past = exerciseHistory(before, slug);
    const now = exerciseHistory([current], slug)[0];
    if (!now || past.length === 0) return [];
    const name = findExercise(slug)?.name ?? slug;
    if (isAssisted(slug)) {
      const leastHelp = Math.min(...past.map((point) => point.topWeight));
      const bestReps = Math.max(...past.filter((point) => point.topWeight === leastHelp).map((point) => point.topReps));
      // Sacar ayuda y no poder ni 5 repeticiones no es una marca.
      if (now.topWeight < leastHelp) return now.topReps >= 5 ? [{ slug, name, kind: "ayuda", value: now.topWeight, previous: leastHelp }] : [];
      return now.topWeight === leastHelp && now.topReps > bestReps ? [{ slug, name, kind: "repeticiones", value: now.topReps, previous: bestReps }] : [];
    }
    const bestMax = Math.max(0, ...past.map((point) => point.oneRepMax ?? 0));
    const bestWeight = Math.max(...past.map((point) => point.topWeight));

    if (now.oneRepMax && bestMax && now.oneRepMax > bestMax) return [{ slug, name, kind: "fuerza", value: now.oneRepMax, previous: bestMax }];
    if (now.topWeight > bestWeight && bestWeight > 0) return [{ slug, name, kind: "peso", value: now.topWeight, previous: bestWeight }];
    if (bestWeight === 0 && now.topWeight === 0) {
      const bestReps = Math.max(...past.map((point) => point.topReps));
      if (now.topReps > bestReps && bestReps > 0) return [{ slug, name, kind: "repeticiones", value: now.topReps, previous: bestReps }];
    }

    return [];
  });
}

/* ------------------------------------------------------------ Progresion */

export interface Suggestion {
  sets: WorkoutDraftSet[];
  action: "subir" | "repetir" | "bajar" | "retomar" | "primera";
  reason: string;
  last: ExercisePoint | null;
}

export function repRange(slug: string, goal: Profile["goal"]): [number, number] {
  if (!findExercise(slug)?.isCompound) return [10, 15];

  return goal === "fuerza" ? [4, 6] : [6, 10];
}

/** El rango que corresponde a las repeticiones que pide un plan: 5 es fuerza, 12 no puede terminar en 6. */
export function aimRange(slug: string, goal: Profile["goal"], aim?: number): [number, number] {
  if (aim === undefined || isTimed(slug) || !findExercise(slug)?.isCompound) return repRange(slug, goal);

  return aim <= 5 ? [4, 6] : aim >= 9 ? [aim - 2, aim + 2] : aim <= 6 ? repRange(slug, goal) : [6, 10];
}

/** Salto de peso habitual. Las mancuernas chicas vienen de a 1 kg. */
export function weightStep(slug: string, weightKg?: number) {
  const exercise = findExercise(slug);
  if (!exercise) return 2.5;
  if (exercise.equipment === "Mancuernas") return weightKg !== undefined && weightKg < 10 ? 1 : 2;
  if (exercise.isCompound && exercise.category === "Pierna") return 5;

  return 2.5;
}

/** Serie pesada: basicos con peso libre o Smith, y desde 40 kg para que el 10% menos exista en discos. */
export function canGoHeavy(slug: string, weightKg: number) {
  const exercise = findExercise(slug);

  return Boolean(exercise?.isCompound) && (exercise?.equipment === "Barra" || exercise?.equipment === "Smith") && weightKg >= 40;
}

/** 10% menos, en discos que existen. */
export const backOffWeight = (weightKg: number) => Math.round((weightKg * 0.9) / 2.5) * 2.5;

/** Una sola serie con el peso mas alto y las siguientes 10% abajo: el orden importa. */
function isHeavyFirst(slug: string, point: ExercisePoint) {
  if (!canGoHeavy(slug, point.topWeight)) return false;
  const top = point.sets.findIndex((set) => set.weightKg === point.topWeight);
  const after = point.sets.slice(top + 1);

  return after.length > 0 && after.every((set) => set.weightKg === backOffWeight(point.topWeight));
}

const kg = (value: number) => `${value.toLocaleString("es-AR", { maximumFractionDigits: 1 })} kg`;
const toStep = (value: number, step: number) => Math.max(step, Math.round(value / step) * step);

const isWork = (set: WorkoutDraftSet, top: number) => (set.weightKg ?? 0) >= top * 0.9;
const workReps = (point: ExercisePoint) => point.sets.filter((set) => isWork(set, point.topWeight)).map((set) => set.reps ?? 0);

/** Sesiones seguidas con el peso actual, de la mas nueva hacia atras. */
function sameWeightRun(history: ExercisePoint[]) {
  const top = history.at(-1)?.topWeight;
  let start = history.length;
  while (start > 0 && history[start - 1]!.topWeight === top) start -= 1;

  return history.slice(start);
}

/** Cuatro sesiones con el mismo peso y las dos ultimas no superan a las anteriores. */
function isStuck(run: ExercisePoint[]) {
  if (run.length < 4) return false;
  const average = run.map((point) => mean(workReps(point)) ?? 0);

  return Math.max(...average.slice(-2)) <= Math.max(...average.slice(0, -2));
}

/** Los kilos son ayuda: progresar es sacarla. */
function suggestAssisted(last: ExercisePoint, low: number, high: number, step: number, days: number): Suggestion {
  const help = last.topWeight;
  const work = last.sets.filter((set) => (set.weightKg ?? 0) <= help + step / 2);
  const reps = work.map((set) => set.reps ?? 0);
  const effort = mean(work.flatMap((set) => (set.rpe ? [set.rpe] : []))) ?? 8;
  const withHelp = (weightKg: number, next: number) => last.sets.map((set) => ({ ...set, weightKg, reps: next, rpe: 8 }));

  if (days > 21) {
    const weightKg = help + step * 2;
    return { sets: withHelp(weightKg, low), action: "retomar", last, reason: `Pasaron ${Math.round(days)} días. Retomá con ${kg(weightKg)} de ayuda.` };
  }
  if (Math.min(...reps) >= high && help > 0) {
    const weightKg = Math.max(0, help - step);
    return { sets: withHelp(weightKg, low), action: "subir", last, reason: weightKg > 0 ? `Completaste ${high} en todas las series: bajá la ayuda a ${kg(weightKg)}.` : `Completaste ${high} en todas las series: probá sin ayuda.` };
  }
  if ((mean(reps) ?? 0) < low && (effort >= 9.5 || (mean(reps) ?? 0) < low - 2)) {
    const weightKg = help + step;
    return { sets: withHelp(weightKg, low), action: "bajar", last, reason: `Quedaste abajo de ${low} repeticiones: sumá ayuda, ${kg(weightKg)}.` };
  }

  return {
    sets: last.sets.map((set) => ({ ...set, reps: clamp((set.reps ?? low) + 1, low, Math.max(high, set.reps ?? 0)), rpe: 8 })),
    action: "repetir",
    last,
    reason: `Misma ayuda, buscá una repetición más. Cuando hagas ${high} en todas, bajás la ayuda.`,
  };
}

/** Peso de arranque desde una marca declarada: 10% menos de lo que da la cuenta, 20% si viene de una pausa larga. */
function firstFromMark(slug: string, low: number, start: Pick<Profile, "marks" | "trainingNow">): Suggestion | null {
  const mark = start.marks.find((item) => item.slug === slug);
  const max = mark ? estimateOneRepMax({ reps: mark.reps, weightKg: mark.weightKg, rpe: 10 }) : null;
  if (!mark || !max) return null;
  const step = weightStep(slug);
  const weightKg = Math.max(step, Math.floor(((max / (1 + (low + 2) / 30)) * (start.trainingNow === "pausa_larga" ? 0.8 : 0.9)) / step) * step);

  return {
    sets: Array.from({ length: 3 }, () => ({ weightKg, reps: low, rpe: 8 })),
    action: "primera",
    last: null,
    reason: `Por tu marca de ${kg(mark.weightKg)} × ${mark.reps}, arrancá con ${kg(weightKg)}. Tienen que sobrarte 2 repeticiones: si no, ajustá.`,
  };
}

/** Con serie pesada decide esa sola serie: las de descarga la siguen, siempre 10% abajo. */
function suggestHeavyFirst(slug: string, last: ExercisePoint, run: ExercisePoint[], low: number, step: number): Suggestion {
  const top = last.sets.find((set) => set.weightKg === last.topWeight)!;
  const [reps, effort, high] = [top.reps ?? 0, top.rpe ?? 8, low + 2];
  const at = (weightKg: number, next: number) => {
    const lighter = canGoHeavy(slug, weightKg) ? backOffWeight(weightKg) : weightKg;
    let seen = false;
    return last.sets.map((set) => {
      if (set.weightKg === last.topWeight && !seen) {
        seen = true;
        return { ...set, weightKg, reps: next, rpe: 8 };
      }
      return seen ? { ...set, weightKg: lighter, reps: lighter < weightKg ? high : next, rpe: 8 } : { ...set };
    });
  };

  if (reps >= high && effort <= 9) {
    return { sets: at(last.topWeight + step, low), action: "subir", last, reason: `Hiciste ${reps} en la serie pesada: subí a ${kg(last.topWeight + step)}. Las demás, a ${kg(backOffWeight(last.topWeight + step))}.` };
  }
  // Es una sola serie: se mira cuanto daba (hechas mas las que sobraban) y se espera mas que con series parejas.
  const able = run.map((point) => point.topReps + clamp(10 - (point.sets.find((set) => set.weightKg === point.topWeight)?.rpe ?? 8), 0, 4));
  const stuck = run.length >= 6 && Math.max(...able.slice(-3)) <= Math.max(...able.slice(0, -3));
  if ((reps < low && (effort >= 9.5 || reps < low - 2)) || stuck) {
    const weightKg = Math.min(last.topWeight - step, toStep(last.topWeight * (stuck ? 0.9 : 0.95), 2.5));
    return { sets: at(weightKg, stuck ? high : low), action: "bajar", last, reason: stuck ? `Llevás ${run.length} sesiones sin mejorar la serie pesada. Bajá a ${kg(weightKg)}, recuperá y volvé a subir.` : `La serie pesada quedó abajo de ${low}: bajá a ${kg(weightKg)}.` };
  }

  return { sets: at(last.topWeight, clamp(reps + (effort >= 9.5 ? 0 : 1), low, high)), action: "repetir", last, reason: `Primera serie pesada y las demás 10% abajo. Subís cuando hagas ${high} en la pesada con una de sobra.` };
}

/** Doble progresion: primero se completan las repeticiones, despues sube el peso. */
export function suggestNext(records: WorkoutRecord[], slug: string, goal: Profile["goal"], now = Date.now(), start?: Pick<Profile, "marks" | "trainingNow">, aim?: number): Suggestion {
  const history = exerciseHistory(records, slug);
  const last = history.at(-1) ?? null;
  const [low, high] = aimRange(slug, goal, aim);

  if (!last) {
    const known = start ? firstFromMark(slug, low, start) : null;
    if (known) return known;

    return { sets: [], action: "primera", last, reason: `Primera vez: elegí un peso con el que hagas entre ${low} y ${high} repeticiones y te sobren 2.` };
  }

  if (isTimed(slug)) {
    return { sets: last.sets.map((set) => ({ ...set })), action: "repetir", last, reason: "Mismo tiempo que la última vez." };
  }

  const days = (now - new Date(last.at).getTime()) / DAY;

  if (isAssisted(slug)) return suggestAssisted(last, low, high, weightStep(slug), days);

  if (last.topWeight === 0) {
    const limit = (mean(last.sets.flatMap((set) => (set.rpe ? [set.rpe] : []))) ?? 8) >= 9.5;

    return {
      sets: last.sets.map((set) => ({ ...set, reps: (set.reps ?? low) + (limit ? 0 : 1), rpe: 8 })),
      action: limit ? "repetir" : "subir",
      last,
      reason: limit ? "Llegaste al límite: repetí lo mismo hasta que te sobre una." : last.topReps >= 20 ? "Ya hacés 20 o más: sumá peso o pasá a una variante más difícil." : "Una repetición más por serie que la última vez.",
    };
  }

  const step = weightStep(slug, last.topWeight);
  const lighter = (ratio: number) => {
    const small = weightStep(slug, last.topWeight * ratio);

    return Math.max(Math.min(toStep(last.topWeight * ratio, small), last.topWeight - small), Math.min(small, last.topWeight));
  };

  if (days > 21) {
    const weightKg = lighter(0.9);

    return {
      sets: last.sets.map((set) => ({ ...set, weightKg: Math.min(set.weightKg ?? 0, weightKg), rpe: 7 })),
      action: "retomar",
      last,
      reason: weightKg < last.topWeight ? `Pasaron ${Math.round(days)} días. Retomá con ${kg(weightKg)}.` : `Pasaron ${Math.round(days)} días. Retomá con el mismo peso, sin llegar al límite.`,
    };
  }

  if (isHeavyFirst(slug, last)) return suggestHeavyFirst(slug, last, sameWeightRun(history), low, step);

  // Las series livianas de aproximacion no cuentan para decidir.
  const work = last.sets.filter((set) => isWork(set, last.topWeight));
  const effort = mean(work.flatMap((set) => (set.rpe ? [set.rpe] : []))) ?? 8;
  const reps = workReps(last);
  const average = mean(reps) ?? 0;
  const change = (weightKg: number, next: number) => last.sets.map((set) => (isWork(set, last.topWeight) ? { ...set, weightKg, reps: next, rpe: 8 } : { ...set }));

  const heavier = last.topWeight + step;
  /** Repeticiones que saldrian con el peso nuevo dejando 2 en reserva, si las de hoy fueron al esfuerzo anotado. */
  const landing = (from: number) => Math.floor(30 * ((last.topWeight / heavier) * (1 + (from + clamp(10 - effort, 0, 4)) / 30) - 1)) - 2;
  // Con pesos chicos un salto es enorme (de 4 a 5 kg es 25%): antes se completan mas repeticiones.
  const needed = step / last.topWeight > 0.1 ? high + 5 : high;

  if (Math.min(...reps) >= needed && effort <= 9.5) {
    const next = needed > high ? clamp(landing(Math.min(...reps)), low - 2, low) : low;

    return {
      sets: change(heavier, next),
      action: "subir",
      last,
      reason: `Completaste ${needed} repeticiones en todas las series: subí a ${kg(heavier)}.`,
    };
  }

  const run = sameWeightRun(history);
  const previous = run.at(-2);
  // Sin esfuerzo anotado tambien se nota: quedar muy abajo, o abajo dos veces seguidas.
  const tooHeavy = average < low && (effort >= 9.5 || average < low - 2 || (previous !== undefined && (mean(workReps(previous)) ?? low) < low && average <= (mean(workReps(previous)) ?? 0)));

  if (tooHeavy && lighter(0.95) < last.topWeight) {
    return {
      sets: change(lighter(0.95), low),
      action: "bajar",
      last,
      reason: `Quedaste abajo de ${low} repeticiones: bajá a ${kg(lighter(0.95))}.`,
    };
  }

  if (isStuck(run) && lighter(0.9) < last.topWeight) {
    return {
      sets: change(lighter(0.9), Math.round((low + high) / 2)),
      action: "bajar",
      last,
      reason: `Llevás ${run.length} sesiones sin mejorar con ${kg(last.topWeight)}. Bajá a ${kg(lighter(0.9))}, recuperá y volvé a subir.`,
    };
  }

  const limit = effort >= 9.5;

  return {
    sets: last.sets.map((set) => (isWork(set, last.topWeight) ? { ...set, reps: clamp((set.reps ?? low) + (limit ? 0 : 1), low, Math.max(needed, set.reps ?? 0)), rpe: 8 } : { ...set })),
    action: "repetir",
    last,
    reason: limit ? `Llegaste al límite: repetí el mismo peso hasta que te sobre una. Subís cuando hagas ${needed} en todas.` : `Mismo peso, buscá una repetición más. Subís cuando hagas ${needed} en todas.`,
  };
}

/* --------------------------------------------------------- Volumen y descanso */

function eachMuscle(record: WorkoutRecord, visit: (muscle: MuscleGroupSlug, credit: number, set: WorkoutDraftSet) => void) {
  record.entries.forEach((entry) => {
    const exercise = findExercise(entry.slug);
    if (!exercise || exercise.movementPattern === "locomotion_metabolic") return;
    entry.sets.forEach((set) => {
      if (set.rpe !== undefined && set.rpe < 6) return; // entrada en calor
      visit(exercise.primaryMuscle, 1, set);
      exercise.secondaryMuscles.forEach((muscle) => visit(muscle, 0.5, set));
    });
  });
}

/** Series efectivas por musculo entre dos fechas: 1 para el principal, 0,5 para los secundarios. */
export function muscleSets(records: WorkoutRecord[], from: number, to: number) {
  const totals = new Map<MuscleGroupSlug, number>();
  records.forEach((record) => {
    const at = new Date(record.startedAt).getTime();
    if (at < from || at > to) return;
    eachMuscle(record, (muscle, credit) => totals.set(muscle, (totals.get(muscle) ?? 0) + credit));
  });

  return totals;
}

export interface MuscleRecovery {
  muscle: MuscleGroupSlug;
  /** 0 a 100. Estimacion por series, esfuerzo y horas pasadas. */
  recovered: number;
  hoursLeft: number;
  sets: number;
  lastAt: string;
}

export function muscleRecovery(records: WorkoutRecord[], now = Date.now()): MuscleRecovery[] {
  const result = new Map<MuscleGroupSlug, MuscleRecovery & { fresh: number }>();

  records.forEach((record) => {
    const hours = (now - new Date(record.startedAt).getTime()) / HOUR;
    if (hours < 0 || hours > 24 * 7) return;
    const load = new Map<MuscleGroupSlug, { sets: number; effort: number }>();
    eachMuscle(record, (muscle, credit, set) => {
      const current = load.get(muscle) ?? { sets: 0, effort: 0 };
      current.sets += credit;
      current.effort += credit * (set.rpe ?? 8);
      load.set(muscle, current);
    });
    load.forEach(({ sets, effort }, muscle) => {
      const intensity = 0.7 + 0.3 * clamp((effort / sets - 6) / 4, 0, 1);
      const needed = clamp(24 + 5 * sets * intensity, 24, 96);
      const fatigue = Math.max(0, 1 - hours / needed) * Math.min(1, sets / 6);
      const current = result.get(muscle) ?? { muscle, recovered: 100, hoursLeft: 0, sets: 0, lastAt: record.startedAt, fresh: 1 };
      current.fresh *= 1 - fatigue;
      current.recovered = Math.round(current.fresh * 100);
      current.hoursLeft = Math.max(current.hoursLeft, Math.round(needed - hours), 0);
      current.sets += sets;
      if (record.startedAt > current.lastAt) current.lastAt = record.startedAt;
      result.set(muscle, current);
    });
  });

  return Array.from(result.values(), ({ muscle, recovered, hoursLeft, sets, lastAt }) => ({ muscle, recovered, hoursLeft, sets, lastAt })).sort(
    (left, right) => left.recovered - right.recovered,
  );
}

export interface Readiness {
  /** null = no hay datos suficientes para decir algo honesto. */
  score: number | null;
  status: "green" | "amber" | "red";
  muscles: number | null;
  sleep: number | null;
  limiting: MuscleRecovery | null;
}

/** Que tan listo estas para el plan de hoy: 60% musculos que vas a usar, 40% sueño. */
export function realReadiness(records: WorkoutRecord[], plannedSlugs: string[], sleepHours: number | null, now = Date.now()): Readiness {
  const recovery = muscleRecovery(records, now);
  const planned = new Map<MuscleGroupSlug, number>();
  plannedSlugs.forEach((slug) => {
    const exercise = findExercise(slug);
    if (!exercise) return;
    planned.set(exercise.primaryMuscle, (planned.get(exercise.primaryMuscle) ?? 0) + 1);
  });
  const weight = Array.from(planned.values()).reduce((sum, value) => sum + value, 0);
  const muscles =
    records.length === 0 || weight === 0
      ? null
      : Math.round(Array.from(planned).reduce((sum, [muscle, value]) => sum + value * (recovery.find((item) => item.muscle === muscle)?.recovered ?? 100), 0) / weight);
  const sleep = sleepHours === null ? null : Math.round(clamp((sleepHours - 4) / 3.5, 0, 1) * 100);
  const score = muscles !== null && sleep !== null ? Math.round(muscles * 0.6 + sleep * 0.4) : (muscles ?? sleep);
  const limiting = recovery.find((item) => planned.has(item.muscle) && item.recovered < 70) ?? null;

  return { score, status: score === null || score >= 75 ? "green" : score >= 50 ? "amber" : "red", muscles, sleep, limiting };
}

/* ------------------------------------------------------------- Nutricion */

export interface NutritionTargets {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
  maintenance: number;
}

const activityFactor = { baja: 1.4, media: 1.55, alta: 1.75 } as const;
const goalFactor = { volumen: 1.1, mantenimiento: 1, definicion: 0.82, fuerza: 1.05 } as const;

/** Con menos de 18 años o en embarazo la app no propone comer de menos, aunque el objetivo sea bajar grasa. */
export function avoidsDeficit(profile: Profile, now = new Date()) {
  return profile.conditions.includes("embarazo") || (profile.birthYear !== null && now.getFullYear() - profile.birthYear < 18);
}

/** Peso minimo saludable para la altura: indice de masa corporal de 18,5. */
export function minHealthyWeight(heightCm: number) {
  return Math.ceil(18.5 * (heightCm / 100) ** 2);
}

/** Mifflin-St Jeor por actividad y objetivo. Null si falta un dato del perfil. */
export function nutritionTargets(profile: Profile, currentWeight: number | null, now = new Date()): NutritionTargets | null {
  const weight = currentWeight ?? profile.weightKg;
  if (!weight || !profile.heightCm || !profile.birthYear || !profile.sex) return null;
  const age = now.getFullYear() - profile.birthYear;
  const basal = 10 * weight + 6.25 * profile.heightCm - 5 * age + (profile.sex === "m" ? 5 : -161);
  const maintenance = Math.round((basal * activityFactor[profile.activity]) / 10) * 10;
  const goal = profile.goal === "definicion" && avoidsDeficit(profile, now) ? "mantenimiento" : profile.goal;
  const kcal = Math.round((maintenance * goalFactor[goal]) / 10) * 10;
  // La grasa casi no pide proteina: de lo que pasa del indice de masa corporal 25 cuenta una cuarta parte.
  const reference = 25 * (profile.heightCm / 100) ** 2;
  const lean = weight > reference ? reference + (weight - reference) * 0.25 : weight;
  const protein = Math.round(lean * (goal === "definicion" ? 2.2 : 1.8));
  const fat = Math.round(lean * (goal === "definicion" ? 0.8 : 0.9));

  return { kcal, protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)), waterMl: Math.round((weight * 35) / 100) * 100, maintenance };
}

export function mealTotals(meals: Meal[]) {
  const total = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  meals.forEach((meal) =>
    meal.items.forEach((item) => {
      total.kcal += item.kcal;
      total.protein += item.protein;
      total.carbs += item.carbs;
      total.fat += item.fat;
      total.fiber += item.fiber;
    }),
  );

  return { kcal: Math.round(total.kcal), protein: Math.round(total.protein), carbs: Math.round(total.carbs), fat: Math.round(total.fat), fiber: Math.round(total.fiber) };
}

export function latestWeight(days: DayLog[]) {
  return days.filter((day) => day.weightKg !== null).sort((left, right) => right.day.localeCompare(left.day))[0]?.weightKg ?? null;
}

export interface WeightSlope {
  /** Kilos por semana. */
  perWeek: number;
  /** Error tipico de ese numero, por las subas y bajas de un dia a otro. */
  error: number;
  /** Dias entre el primer pesaje y el ultimo. */
  span: number;
}

/** Tendencia por regresion lineal. Pide 4 pesajes repartidos en 10 dias o mas. */
export function weightSlope(days: DayLog[]): WeightSlope | null {
  const points = days.filter((day) => day.weightKg !== null).map((day) => ({ x: new Date(`${day.day}T12:00:00`).getTime() / DAY, y: day.weightKg! }));
  if (points.length < 4) return null;
  const xs = points.map((point) => point.x);
  const span = Math.max(...xs) - Math.min(...xs);
  if (span < 10) return null;
  const mx = mean(xs)!;
  const my = mean(points.map((point) => point.y))!;
  const spread = points.reduce((sum, point) => sum + (point.x - mx) ** 2, 0);
  const slope = points.reduce((sum, point) => sum + (point.x - mx) * (point.y - my), 0) / spread;
  const residual = Math.sqrt(points.reduce((sum, point) => sum + (point.y - my - slope * (point.x - mx)) ** 2, 0) / (points.length - 2));

  // El agua del cuerpo cambia por rachas, no al azar: el error real es mayor que el de manual.
  return { perWeek: slope * 7, error: ((Math.max(residual, 0.4) * 1.5) / Math.sqrt(spread)) * 7, span };
}

/** Kilos por semana, con dos decimales. */
export function weightTrend(days: DayLog[]) {
  const slope = weightSlope(days);

  return slope && Math.round(slope.perWeek * 100) / 100;
}

/** Con el ciclo menstrual el peso sube y baja en unas 4 semanas: hacen falta dos ciclos para ver la tendencia. */
const weightWindow = (sex: Profile["sex"]) => (sex === "f" ? { days: 56, span: 40 } : { days: 28, span: 14 });

const lastDays = (days: DayLog[], count: number, now: number) => days.filter((day) => day.day > dayKey(now - count * DAY) && day.day <= dayKey(now));

/** La tendencia que sirve para decidir: null mientras no haya pesajes suficientes. */
export function steadySlope(days: DayLog[], sex: Profile["sex"], now = Date.now()): WeightSlope | null {
  const window = weightWindow(sex);
  const slope = weightSlope(lastDays(days, window.days, now));

  return slope && slope.span >= window.span ? slope : null;
}

export type WeightSignal = "quieto" | "baja-rapido" | "sube-rapido" | "se-mueve" | "bien";

/** Ritmo esperado en % del peso por semana, para que valga igual con 50 que con 130 kg. */
const weightPace: Record<Profile["goal"], [number, number]> = { volumen: [0.05, 0.5], definicion: [-1, -0.15], mantenimiento: [-0.3, 0.3], fuerza: [-0.3, 0.5] };

/** Solo avisa cuando el desvio es mas grande que el ruido de la balanza. */
export function weightSignal(slope: WeightSlope, weightKg: number, goal: Profile["goal"]): WeightSignal {
  const [min, max] = weightPace[goal].map((percent) => (percent * weightKg) / 100) as [number, number];
  if (slope.perWeek + slope.error < min) return goal === "definicion" ? "baja-rapido" : goal === "volumen" ? "quieto" : "se-mueve";
  if (slope.perWeek - slope.error > max) return goal === "definicion" ? "quieto" : goal === "volumen" ? "sube-rapido" : "se-mueve";

  return "bien";
}

/* ------------------------------------------------------- Calorias que aprenden */

export type DayTotals = ReturnType<typeof mealTotals> & { day: string };

/**
 * Dias con la comida cargada entera. Hoy no cuenta porque no termino, y un dia
 * por debajo del 60% de lo habitual es un dia a medio cargar.
 */
export function completeDays(meals: Meal[], today: string, usualKcal?: number | null) {
  const byDay = new Map<string, Meal[]>();
  meals.forEach((meal) => meal.day < today && byDay.set(meal.day, [...(byDay.get(meal.day) ?? []), meal]));
  const all: DayTotals[] = Array.from(byDay, ([day, list]) => ({ day, ...mealTotals(list) }));
  const sorted = all.map((day) => day.kcal).sort((left, right) => left - right);
  const usual = usualKcal ?? sorted[Math.floor(sorted.length * 0.75)] ?? 0;
  const complete = all.filter((day) => day.kcal > 0 && day.kcal >= usual * 0.6);

  return { complete, partial: all.length - complete.length };
}

const KCAL_PER_KG = 7700;

/**
 * Gasto real: lo que comio menos lo que explica el cambio de peso. Se mezcla con
 * la formula segun que tan firme es la medicion y nunca se aleja mas de 25%.
 */
export function learnedMaintenance({ profile, meals, days }: Pick<DossierInput, "profile" | "meals" | "days">, formula: number, now = Date.now()): number | null {
  // En embarazo o en crecimiento el peso tiene que subir: no se lee como comida de mas.
  if (avoidsDeficit(profile, new Date(now))) return null;
  const slope = steadySlope(days, profile.sex, now);
  if (!slope) return null;
  const { days: length } = weightWindow(profile.sex);
  const from = dayKey(now - length * DAY);
  const { complete } = completeDays(meals.filter((meal) => meal.day > from), dayKey(now), formula);
  if (complete.length < 14 || complete.length < slope.span * 0.5) return null;
  const kcal = complete.map((day) => day.kcal);
  const average = mean(kcal)!;
  const deviation = Math.sqrt(mean(kcal.map((value) => (value - average) ** 2))!);
  const measured = average - (slope.perWeek * KCAL_PER_KG) / 7;
  const measuredError = Math.hypot((slope.error * KCAL_PER_KG) / 7, deviation / Math.sqrt(kcal.length), 60);
  const formulaError = formula * 0.1;
  const trust = formulaError ** 2 / (formulaError ** 2 + measuredError ** 2);

  return Math.round(clamp(formula + (measured - formula) * trust, formula * 0.75, formula * 1.25) / 10) * 10;
}

export interface PersonalTargets extends NutritionTargets {
  /** true = el gasto sale de sus comidas y su peso; false = de la formula. */
  learned: boolean;
}

/** Los objetivos del dia, corregidos con el gasto real cuando ya se puede medir. */
export function personalTargets(data: Pick<DossierInput, "profile" | "meals" | "days">, now = Date.now()): PersonalTargets | null {
  const base = nutritionTargets(data.profile, latestWeight(data.days), new Date(now));
  if (!base) return null;
  const maintenance = learnedMaintenance(data, base.maintenance, now);
  if (maintenance === null) return { ...base, learned: false };
  // Si carga menos de lo que come, el gasto parece menor: el objetivo nunca baja de lo que gasta en reposo.
  const resting = base.maintenance / activityFactor[data.profile.activity];
  const kcal = Math.round(Math.max(maintenance * (base.kcal / base.maintenance), Math.min(resting, base.kcal)) / 10) * 10;

  return { ...base, maintenance, kcal, carbs: Math.max(0, Math.round((kcal - base.protein * 4 - base.fat * 9) / 4)), learned: true };
}

/* ----------------------------------------------------------------- Ficha */

export interface DossierInput {
  profile: Profile;
  workouts: WorkoutRecord[];
  meals: Meal[];
  days: DayLog[];
}

/** Resumen de un periodo. Lo leen el informe para el entrenador y la IA. */
export function buildDossier({ profile, workouts, meals, days }: DossierInput, weeks = 8, now = Date.now()) {
  const from = now - weeks * 7 * DAY;
  const inRange = workouts.filter((record) => new Date(record.startedAt).getTime() >= from && new Date(record.startedAt).getTime() <= now);
  const fromKey = dayKey(from);
  const rangeDays = days.filter((day) => day.day >= fromKey);
  const weight = latestWeight(days);
  const targets = personalTargets({ profile, meals, days }, now);
  // Quien recien empieza no entreno "0,5 veces por semana": se divide por lo que lleva usando la app.
  const started = Math.min(now, ...workouts.map((record) => new Date(record.startedAt).getTime()));
  const weeksSince = (limit: number) => clamp((now - started) / (7 * DAY), 1, limit);

  const { complete: dayTotals, partial } = completeDays(meals.filter((meal) => meal.day >= fromKey), dayKey(now), targets?.kcal);
  const avg = (key: "kcal" | "protein" | "carbs" | "fat") => {
    const value = mean(dayTotals.map((total) => total[key]));
    return value === null ? null : Math.round(value);
  };

  const recent = muscleSets(workouts, now - 28 * DAY, now);
  const lastWeek = muscleSets(workouts, now - 7 * DAY, now);
  const slugs = Array.from(new Set(inRange.flatMap((record) => record.entries.map((entry) => entry.slug))));
  const sleep = mean(rangeDays.flatMap((day) => (day.sleepHours === null ? [] : [day.sleepHours])));
  const minutes = mean(inRange.flatMap((record) => (record.durationSeconds ? [record.durationSeconds / 60] : [])));

  return {
    weeks,
    from: fromKey,
    to: dayKey(now),
    profile,
    weightKg: weight ?? profile.weightKg,
    weightTrendPerWeek: weightTrend(rangeDays),
    sessions: inRange.length,
    sessionsPerWeek: round1(inRange.length / weeksSince(weeks)),
    averageMinutes: minutes === null ? null : Math.round(minutes),
    muscles: Array.from(recent, ([muscle, sets]) => ({ muscle, setsPerWeek: round1(sets / weeksSince(4)), lastWeek: lastWeek.get(muscle) ?? 0 })).sort((left, right) => right.setsPerWeek - left.setsPerWeek),
    exercises: slugs
      .map((slug) => {
        const points = exerciseHistory(inRange, slug);
        const maxes = points.flatMap((point) => (point.oneRepMax ? [point.oneRepMax] : []));
        const first = maxes[0] ?? null;
        const best = maxes.length ? Math.max(...maxes) : null;

        return {
          slug,
          name: findExercise(slug)?.name ?? slug,
          assisted: isAssisted(slug),
          sessions: points.length,
          lastTopSet: { weightKg: points.at(-1)!.topWeight, reps: points.at(-1)!.topReps },
          firstOneRepMax: first,
          lastOneRepMax: maxes.at(-1) ?? null,
          bestOneRepMax: best,
          changePercent: first && maxes.length > 1 ? round1(((maxes.at(-1)! - first) / first) * 100) : null,
        };
      })
      .sort((left, right) => right.sessions - left.sessions),
    nutrition: { targets, daysLogged: dayTotals.length, daysPartial: partial, kcal: avg("kcal"), protein: avg("protein"), carbs: avg("carbs"), fat: avg("fat") },
    sleep: { average: sleep === null ? null : round1(sleep), daysLogged: rangeDays.filter((day) => day.sleepHours !== null).length },
    pains: rangeDays.filter((day) => day.pain).map((day) => ({ day: day.day, note: day.pain! })),
    recovery: muscleRecovery(workouts, now),
  };
}

export type Dossier = ReturnType<typeof buildDossier>;
