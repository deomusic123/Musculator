import type { Profile, WorkoutDraftSet } from "@musculator/contracts";
import { findExercise, isTimed } from "./catalog";
import { backOffWeight, canGoHeavy, isAssisted, weightStep } from "./coach";

/*
 * El criterio para armar una sesion: cuanto descansar, que serie va pesada, cuanto
 * acercarse al limite, como llegar al primer peso y cuanto dura todo.
 * Sale de comparar planes reales de entrenadores con las reglas que ya tenia la app.
 */

/** Se hacen de a un lado: la serie lleva el doble de tiempo. */
const oneSided = new Set(["dumbbell-row", "bulgarian-split-squat", "lunge", "step-up", "cable-kickback", "machine-glute-kickback", "cable-lateral-raise", "standing-leg-curl"]);

/** Segundos de pausa despues de una serie. Lo pesado y con barra pide mas; lo aislado, menos. */
export function restSeconds(slug: string, reps?: number) {
  const exercise = findExercise(slug);
  if (!exercise) return 120;
  if (isTimed(slug) || exercise.category === "Core") return 60;
  if (!exercise.isCompound) return 75;
  const heavy = (reps ?? 8) <= 8;
  if (exercise.equipment === "Barra") return !heavy ? 150 : exercise.category === "Pierna" ? 180 : 165;
  if (exercise.equipment === "Smith" || exercise.movementPattern === "vertical_pull") return heavy ? 150 : 120;

  return 120;
}

/** En una biserie, lo que se tarda en pasar al otro ejercicio. */
export const PAIR_SECONDS = 15;

/** Recien empieza, vuelve de una pausa o tiene algo de salud sin visto bueno: lejos del limite. */
export function needsCaution(profile: Profile) {
  return profile.experience === "principiante" || profile.trainingNow === "pausa_larga" || (profile.conditions.length > 0 && !profile.medicalOk);
}

/** Una serie pesada y el resto con 10% menos. Sin historial no se arma: primero hay que conocer el peso. */
export function heavyFirst(slug: string, sets: WorkoutDraftSet[], low: number): WorkoutDraftSet[] {
  const weightKg = sets[0]?.weightKg ?? 0;
  if (sets.length < 2 || !canGoHeavy(slug, weightKg) || sets.some((set) => set.weightKg !== weightKg)) return sets;
  // Las repeticiones planeadas piden una mas que la ultima vez: si con mas peso igual sale el minimo dejando 2, la pesada sube.
  const heavier = weightKg + weightStep(slug, weightKg);
  const landing = 30 * ((weightKg / heavier) * (1 + ((sets[0]!.reps ?? low) + 1) / 30) - 1) - 2;
  const top = landing >= low ? heavier : weightKg;
  const lighter = backOffWeight(top);

  return sets.map((set, index) => (index === 0 ? { ...set, weightKg: top, reps: low } : { ...set, weightKg: lighter, reps: low + 2 }));
}

/** La sesion ya viene con una pesada adelante y las demas 10% abajo. */
export function hasHeavyFirst(slug: string, sets: WorkoutDraftSet[]) {
  const top = sets[0]?.weightKg ?? 0;

  return sets.length > 1 && canGoHeavy(slug, top) && sets.slice(1).every((set) => set.weightKg === backOffWeight(top));
}

/** En aislamiento la ultima serie se lleva cerca del limite: cansa poco y es donde menos riesgo hay. */
export function pushLast(slug: string, sets: WorkoutDraftSet[], profile: Profile): WorkoutDraftSet[] {
  const exercise = findExercise(slug);
  if (!exercise || exercise.isCompound || isTimed(slug) || exercise.category === "Core" || sets.length < 2 || needsCaution(profile) || profile.injuryAreas.length > 0) return sets;

  return sets.map((set, index) => (index === sets.length - 1 && (set.rpe ?? 8) === 8 ? { ...set, rpe: 9 } : set));
}

/** Series de aproximacion: pocas repeticiones, para llegar al peso sin cansarse. */
export function warmupSets(slug: string, weightKg: number): { weightKg: number; reps: number }[] {
  const exercise = findExercise(slug);
  if (!exercise?.isCompound || isAssisted(slug) || exercise.equipment === "Peso corporal" || weightKg <= 0) return [];
  const bar = exercise.equipment === "Barra";
  const step = bar || exercise.equipment === "Smith" ? 2.5 : weightStep(slug, weightKg);
  const plan = bar ? [[0.5, 5], [0.7, 3], [0.85, 1]] : [[0.5, 6], [0.75, 3]];
  const found: { weightKg: number; reps: number }[] = [];
  plan.forEach(([ratio, reps]) => {
    const weight = Math.max(bar ? 20 : step, Math.round((weightKg * ratio!) / step) * step);
    if (weight <= weightKg * 0.92 && weight > (found.at(-1)?.weightKg ?? 0)) found.push({ weightKg: weight, reps: reps! });
  });

  return found;
}

export interface PlanItem {
  slug: string;
  sets: number;
  reps: number;
  /** Biserie con el que sigue: entre los dos casi no hay pausa. */
  pair?: boolean;
}

const cardio = (slug: string) => findExercise(slug)?.movementPattern === "locomotion_metabolic";

/** Minutos de punta a punta: series, pausas, cambios de aparato y entrada en calor. */
export function planMinutes(items: PlanItem[]) {
  const seconds = items.reduce((sum, { slug, sets, reps, pair }) => {
    const work = isTimed(slug) ? reps * 60 : reps * 4 * (oneSided.has(slug) ? 2 : 1);
    const rest = pair ? PAIR_SECONDS : cardio(slug) && sets === 1 ? 0 : restSeconds(slug, reps);

    return sum + sets * (work + rest) + 60;
  }, 300);

  return Math.round(seconds / 60);
}

/** Recorta hasta entrar en el tiempo: primero series de lo ultimo, despues ejercicios enteros. */
export function fitPlan<T extends PlanItem>(items: T[], minutes: number | null): T[] {
  let plan = [...items];
  while (minutes && planMinutes(plan) > minutes * 1.1) {
    const cut = plan.reduce((found, item, index) => (item.sets > 2 ? index : found), -1);
    const over = planMinutes(plan) - minutes;
    // Si falta poco alcanza con sacar series; si falta mucho, sobra un ejercicio.
    if (cut > 0 && over <= 10) plan = plan.map((item, index) => (index === cut ? { ...item, sets: item.sets - 1 } : item));
    else if (plan.length > 2) plan = plan.slice(0, -1);
    else if (cut >= 0) plan = plan.map((item, index) => (index === cut ? { ...item, sets: item.sets - 1 } : item));
    else break;
  }

  return plan;
}
