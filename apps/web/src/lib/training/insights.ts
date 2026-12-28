import type { AppState, MuscleGroupSlug, MuscleLoadSummary } from "@musculator/contracts";
import { avoidsDeficit, completeDays, dayKey, findExercise, latestWeight, mealTotals, muscleRecovery, muscleSets, steadySlope, weightSignal, type PersonalTargets, type Readiness } from "@musculator/domain";
import { formatNumber, muscleLabel } from "./metrics";

const DAY = 86_400_000;

/** Referencia semanal de series efectivas por musculo. */
export const WEEKLY_SETS = { min: 10, max: 20 } as const;

/** Recuperacion real en el formato que dibuja el mapa del cuerpo. */
export function recoveryAsLoad(workouts: AppState["workouts"], now = Date.now()): MuscleLoadSummary[] {
  const week = workouts.filter((record) => now - new Date(record.startedAt).getTime() <= 7 * DAY);

  return muscleRecovery(workouts, now).map((item) => {
    const sets = week.flatMap((record) => record.entries.filter((entry) => findExercise(entry.slug)?.primaryMuscle === item.muscle).flatMap((entry) => entry.sets));
    const efforts = sets.flatMap((set) => (set.rpe ? [set.rpe] : []));

    return {
      muscle: item.muscle,
      label: muscleLabel[item.muscle],
      category: `${item.recovered}% recuperado`,
      totalSets: Math.round(item.sets * 10) / 10,
      totalReps: sets.reduce((sum, set) => sum + (set.reps ?? 0), 0),
      totalLoadKg: sets.reduce((sum, set) => sum + (set.reps ?? 0) * (set.weightKg ?? 0), 0),
      averageRpe: efforts.length ? efforts.reduce((sum, value) => sum + value, 0) / efforts.length : 0,
      fatigueIndex: (100 - item.recovered) * 0.8,
      recoveryTimeHours: item.recovered >= 85 ? 0 : item.hoursLeft,
      tone: item.recovered >= 85 ? "low" : item.recovered >= 60 ? "moderate" : "high",
    };
  });
}

const TRACKED: MuscleGroupSlug[] = ["pectoral", "dorsal", "cuadriceps", "femoral", "gluteo", "deltoides-lateral", "deltoides-posterior", "biceps", "triceps", "pantorrilla", "core"];

export function weeklyMuscles(workouts: AppState["workouts"], now = Date.now()) {
  const sets = muscleSets(workouts, now - 7 * DAY, now);

  return Array.from(new Set([...TRACKED, ...sets.keys()]))
    .map((muscle) => ({ muscle, label: muscleLabel[muscle], sets: sets.get(muscle) ?? 0 }))
    .sort((left, right) => right.sets - left.sets);
}

/** Avisos con datos propios. Si no hay datos suficientes, no se dice nada. */
export function dailyTips(data: AppState, today: string, readiness: Readiness, targets: PersonalTargets | null, now = new Date()): string[] {
  const tips: string[] = [];

  if (readiness.limiting) {
    const { muscle, recovered, hoursLeft } = readiness.limiting;
    tips.push(`${muscleLabel[muscle]} está al ${recovered}% de recuperación estimada. Bajá series ahí o esperá unas ${hoursLeft} h.`);
  }

  if (data.workouts.length >= 6) {
    const low = weeklyMuscles(data.workouts, now.getTime())
      .filter((item) => item.sets < 6 && ["pectoral", "dorsal", "cuadriceps", "femoral"].includes(item.muscle))
      .slice(0, 2);
    if (low.length) tips.push(`Te falta ${low.map((item) => `${item.label.toLowerCase()} (${item.sets === 0 ? "ninguna serie" : formatNumber(item.sets) + (item.sets === 1 ? " serie" : " series")})`).join(" y ")} en los últimos 7 días. Lo habitual son 10 a 20.`);
  }

  if (targets && now.getHours() >= 17) {
    const eaten = mealTotals(data.meals.filter((meal) => meal.day === today));
    const missing = targets.protein - eaten.protein;
    if (eaten.kcal > 0 && missing >= 25) tips.push(`Te faltan unos ${missing} g de proteína para tu objetivo de hoy.`);
  }

  const weight = weightTip(data, targets, now.getTime());
  if (weight) tips.push(weight);

  return tips;
}

/** Que dice la balanza. Habla solo si el desvio supera al ruido de un dia a otro. */
export function weightTip(data: Pick<AppState, "profile" | "meals" | "days">, targets: PersonalTargets | null, now = Date.now()): string | null {
  const { profile } = data;
  const slope = steadySlope(data.days, profile.sex, now);
  const weight = latestWeight(data.days);
  if (!slope || !weight || profile.conditions.includes("embarazo")) return null;
  const goal = profile.goal === "definicion" && avoidsDeficit(profile, new Date(now)) ? "mantenimiento" : profile.goal;
  const signal = weightSignal(slope, weight, goal);
  const pace = `${formatNumber(Math.abs(slope.perWeek), 1)} kg por semana`;
  const { complete } = completeDays(data.meals.filter((meal) => meal.day > dayKey(now - 14 * DAY)), dayKey(now), targets?.kcal);
  const eaten = complete.length >= 5 ? complete.reduce((sum, item) => sum + item.kcal, 0) / complete.length : null;
  const over = eaten !== null && targets ? Math.round((eaten - targets.kcal) / 10) * 10 : 0;
  // Con el gasto ya medido, el objetivo de calorias se corrigio solo: no hay que sumar ni restar aparte.
  const fix = (more: boolean) =>
    targets && (more ? over < -100 : over > 100)
      ? `Venís comiendo unas ${formatNumber(Math.abs(over), 0)} kcal ${more ? "menos" : "más"} que tu objetivo.`
      : targets?.learned
        ? `Tu objetivo ya está ajustado a lo que gastás: ${formatNumber(targets.kcal, 0)} kcal.`
        : `${more ? "Sumá" : "Restá"} unas 150 kcal por día.`;

  if (signal === "quieto") return goal === "volumen" ? `Tu peso no está subiendo y buscás ganar músculo. ${fix(true)}` : `Tu peso no está bajando y buscás bajar grasa. ${fix(false)}`;
  if (signal === "baja-rapido") return `Estás bajando ${pace}: es rápido para tu peso y podés perder músculo. ${fix(true)}`;
  if (signal === "sube-rapido") return `Estás subiendo ${pace}: es rápido y buena parte puede ser grasa. ${fix(false)}`;
  if (signal === "se-mueve") return `Tu peso ${slope.perWeek > 0 ? "sube" : "baja"} ${pace} y tu objetivo es mantenerlo. ${fix(slope.perWeek < 0)}`;

  return null;
}
