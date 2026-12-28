import type { AppState, MuscleGroupSlug, MuscleLoadSummary } from "@musculator/contracts";
import { findExercise, mealTotals, muscleRecovery, muscleSets, weightTrend, type NutritionTargets, type Readiness } from "@musculator/domain";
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
export function dailyTips(data: AppState, today: string, readiness: Readiness, targets: NutritionTargets | null, now = new Date()): string[] {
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

  const trend = weightTrend(data.days.filter((day) => now.getTime() - new Date(`${day.day}T12:00:00`).getTime() <= 28 * DAY));
  if (trend !== null) {
    if (data.profile.goal === "volumen" && trend < 0.05) tips.push(`Tu peso está quieto (${formatNumber(trend, 2)} kg por semana) y buscás volumen. Sumá unas 150 kcal por día.`);
    if (data.profile.goal === "definicion" && trend > -0.1) tips.push(`Tu peso no está bajando (${formatNumber(trend, 2)} kg por semana). Restá unas 150 kcal por día.`);
    if (data.profile.goal === "definicion" && trend < -1) tips.push(`Estás bajando ${formatNumber(-trend, 1)} kg por semana: es rápido y podés perder músculo. Comé un poco más.`);
  }

  return tips;
}
