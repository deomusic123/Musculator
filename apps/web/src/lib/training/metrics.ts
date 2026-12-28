import type {
  ClientProfile,
  MovementPattern,
  MuscleGroupSlug,
  PersistedTrainingSessionSummary,
  ResistanceProfile,
  StimulusVector,
  TrainingSessionAnalysis,
  TrainingSessionDraft,
  WorkoutDraftSet,
} from "@musculator/contracts";

/* Pure derivations shared by every screen. No React, no I/O. */

export const stimulusLabel: Record<StimulusVector, string> = {
  amplitud: "Amplitud",
  densidad: "Densidad",
  fuerza_base: "Fuerza base",
  cardio_metabolico: "Cardio metabólico",
  acondicionamiento: "Acondicionamiento",
  potencia: "Potencia",
};

export const movementLabel: Record<MovementPattern, string> = {
  horizontal_push: "Empuje horizontal",
  vertical_push: "Empuje vertical",
  horizontal_pull: "Tracción horizontal",
  vertical_pull: "Tracción vertical",
  knee_dominant: "Dominante de rodilla",
  hip_hinge: "Bisagra de cadera",
  core_anti_movement: "Core anti-movimiento",
  rotation_ballistic: "Rotacional / balístico",
  locomotion_metabolic: "Locomoción metabólica",
};

export const resistanceLabel: Record<ResistanceProfile, string> = {
  bodyweight: "Peso corporal",
  free_weight: "Peso libre",
  cable: "Polea",
  machine: "Máquina",
  specific: "Específico",
};

export const sessionKindLabel = {
  strength: "Fuerza",
  conditioning: "Acondicionamiento",
  hybrid: "Híbrido",
} as const;

export const weekTypeCopy = {
  build: { label: "Construcción", color: "var(--blue)" },
  intensification: { label: "Intensificación", color: "var(--orange)" },
  deload: { label: "Descarga", color: "var(--green)" },
  test: { label: "Test", color: "var(--purple)" },
} as const;

export const muscleLabel: Record<MuscleGroupSlug, string> = {
  dorsal: "Dorsal",
  trapecio: "Trapecio",
  "deltoides-anterior": "Deltoides anterior",
  "deltoides-lateral": "Deltoides lateral",
  pectoral: "Pectoral",
  biceps: "Bíceps",
  triceps: "Tríceps",
  cuadriceps: "Cuádriceps",
  femoral: "Isquiotibiales",
  gluteo: "Glúteo",
  core: "Core",
  pantorrilla: "Pantorrilla",
};

export const readinessCopy = {
  green: { label: "Listo para empujar", short: "Óptimo", color: "var(--green)" },
  amber: { label: "Fatiga moderada", short: "Moderado", color: "var(--orange)" },
  red: { label: "Fatiga alta", short: "Recuperar", color: "var(--red)" },
} as const;

export const muscleToneCopy = {
  low: { label: "Recuperado", color: "var(--green)" },
  moderate: { label: "Activo", color: "var(--orange)" },
  high: { label: "Sobrecargado", color: "var(--red)" },
} as const;

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function getDateKey(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function isConditioningSession(title: string) {
  return /(box|boxeo|saco|cardio|metabol|hiit|round)/i.test(title);
}

/* ------------------------------------------------------------ Formatting */

export function formatNumber(value: number, maximumFractionDigits = value >= 100 ? 0 : 1) {
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits }).format(value);
}

/** 12400 → "12,4 t"; 850 → "850 kg". */
export function formatVolume(kg: number) {
  return kg >= 1000 ? `${formatNumber(kg / 1000, 1)} t` : `${formatNumber(kg, 0)} kg`;
}

export function formatDuration(totalSeconds: number) {
  const safe = Math.max(Math.floor(totalSeconds), 0);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const mmss = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  return hours > 0 ? `${hours}:${mmss}` : mmss;
}

export function formatRelativeDay(value: string) {
  const date = new Date(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const that = new Date(date);
  that.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - that.getTime()) / 86_400_000);

  if (diffDays === 0) return "Hoy";
  if (diffDays === 1) return "Ayer";
  if (diffDays < 7) return date.toLocaleDateString("es-AR", { weekday: "long" });

  return date.toLocaleDateString("es-AR", { day: "numeric", month: "short" });
}

export function formatTime(value: string) {
  return new Date(value).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
}

export function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function initials(name: string | undefined) {
  if (!name) return "";

  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/* -------------------------------------------------------------- Sessions */

export function sessionTotals(session: TrainingSessionDraft) {
  let sets = 0;
  let volume = 0;

  session.entries.forEach((entry) =>
    entry.sets.forEach((set) => {
      sets += 1;
      volume += (set.reps ?? 0) * (set.weightKg ?? 0);
    }),
  );

  return { exercises: session.entries.length, sets, volume };
}

export function entryVolume(sets: WorkoutDraftSet[]) {
  return sets.reduce((sum, set) => sum + (set.reps ?? 0) * (set.weightKg ?? 0), 0);
}

/** One-line set prescription: "3 × 10 · 60 kg · RPE 8". */
export function describeSets(sets: WorkoutDraftSet[]) {
  const first = sets[0];

  if (!first) return "Sin series";

  if (first.durationMinutes) {
    return `${sets.length} × ${formatNumber(first.durationMinutes)} min${first.rpe ? ` · RPE ${first.rpe}` : ""}`;
  }

  const sameReps = sets.every((set) => set.reps === first.reps);
  const sameWeight = sets.every((set) => set.weightKg === first.weightKg);
  const reps = sameReps ? `${sets.length} × ${first.reps ?? 0}` : `${sets.length} series`;
  const weight = sameWeight && first.weightKg ? ` · ${formatNumber(first.weightKg)} kg` : "";
  const rpe = first.rpe ? ` · RPE ${first.rpe}` : "";

  return `${reps}${weight}${rpe}`;
}

export function adjustMetric(current: number | undefined, delta: number, options: { min: number; max?: number; precision?: number }) {
  const next = (current ?? options.min) + delta;
  const clamped = Math.max(options.min, options.max !== undefined ? Math.min(next, options.max) : next);

  return options.precision === 1 ? Math.round(clamped * 10) / 10 : Math.round(clamped);
}

export function duplicateLastSet(sets: WorkoutDraftSet[]): WorkoutDraftSet[] {
  const last = sets[sets.length - 1];

  return [...sets, last ? { ...last } : { reps: 10, weightKg: 40, rpe: 8 }];
}

/* --------------------------------------------------------------- History */

export interface HeatmapDay {
  date: Date;
  dateKey: string;
  sessions: PersistedTrainingSessionSummary[];
  totalSets: number;
  mode: "none" | "conditioning" | "mixed" | "strength";
  intensity: 0 | 1 | 2 | 3;
}

export function buildConsistencyHeatmap(history: PersistedTrainingSessionSummary[], days = 84): HeatmapDay[] {
  const byDay = new Map<string, PersistedTrainingSessionSummary[]>();

  history.forEach((session) => {
    const key = getDateKey(session.startedAt);
    byDay.set(key, [...(byDay.get(key) ?? []), session]);
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(today.getDate() - (days - 1));

  return Array.from({ length: days }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const dateKey = getDateKey(date);
    const sessions = byDay.get(dateKey) ?? [];
    const totalSets = sessions.reduce((sum, item) => sum + item.totalSets, 0);
    const conditioning = sessions.filter((item) => isConditioningSession(item.title)).length;
    const mode: HeatmapDay["mode"] =
      sessions.length === 0 ? "none" : conditioning === sessions.length ? "conditioning" : conditioning > 0 ? "mixed" : "strength";
    const intensity: HeatmapDay["intensity"] =
      sessions.length === 0 ? 0 : totalSets >= 16 || sessions.length >= 2 ? 3 : totalSets >= 8 ? 2 : 1;

    return { date, dateKey, sessions, totalSets, mode, intensity };
  });
}

export interface BiomechanicalAxis {
  key: string;
  label: string;
  shortLabel: string;
  value: number;
}

export function inferBiomechanicalAxes(history: PersistedTrainingSessionSummary[]): BiomechanicalAxis[] {
  const limit = new Date();
  limit.setDate(limit.getDate() - 30);

  const totals = { verticalPull: 0, horizontalPull: 0, push: 0, posteriorChain: 0, conditioning: 0 };
  const sumOf = (session: PersistedTrainingSessionSummary, slugs: string[]) =>
    session.topMuscles.filter((muscle) => slugs.includes(muscle.muscleSlug)).reduce((sum, muscle) => sum + muscle.totalSets, 0);

  history
    .filter((session) => new Date(session.startedAt) >= limit)
    .forEach((session) => {
      const title = session.title.toLowerCase();

      totals.verticalPull += sumOf(session, ["dorsal", "biceps"]) + (/pull|jalon|amplitud/.test(title) ? session.totalSets * 0.4 : 0);
      totals.horizontalPull += sumOf(session, ["trapecio", "dorsal"]) + (/remo|row|densidad/.test(title) ? session.totalSets * 0.4 : 0);
      totals.push += sumOf(session, ["pectoral", "triceps", "deltoides-anterior"]) + (/push|press|pecho|hombro/.test(title) ? session.totalSets * 0.45 : 0);
      totals.posteriorChain +=
        sumOf(session, ["femoral", "gluteo", "core", "trapecio"]) + (/pierna|legs|posterior|deadlift|rumano|glute/.test(title) ? session.totalSets * 0.45 : 0);
      totals.conditioning += isConditioningSession(session.title) ? Math.max(session.totalSets, 6) : 0;
    });

  const max = Math.max(...Object.values(totals), 1);
  const pct = (value: number) => Math.round((value / max) * 100);

  return [
    { key: "verticalPull", label: "Tracción vertical", shortLabel: "Tracción V", value: pct(totals.verticalPull) },
    { key: "horizontalPull", label: "Tracción horizontal", shortLabel: "Tracción H", value: pct(totals.horizontalPull) },
    { key: "push", label: "Empuje", shortLabel: "Empuje", value: pct(totals.push) },
    { key: "posteriorChain", label: "Cadena posterior", shortLabel: "Posterior", value: pct(totals.posteriorChain) },
    { key: "conditioning", label: "Acondicionamiento", shortLabel: "Cardio", value: pct(totals.conditioning) },
  ];
}

export function weeklyStats(history: PersistedTrainingSessionSummary[]) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  const sessions = history.filter((item) => new Date(item.startedAt) >= start);

  return {
    sessions,
    count: sessions.length,
    volume: sessions.reduce((sum, item) => sum + item.totalLoadKg, 0),
    sets: sessions.reduce((sum, item) => sum + item.totalSets, 0),
  };
}

/** Monday-first strip of the current week with a flag per trained day. */
export function currentWeekStrip(history: PersistedTrainingSessionSummary[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const trained = new Set(history.map((item) => getDateKey(item.startedAt)));
  const letters = ["L", "M", "M", "J", "V", "S", "D"];

  return letters.map((letter, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    const key = getDateKey(date);

    return {
      letter,
      key,
      day: date.getDate(),
      trained: trained.has(key),
      isToday: key === getDateKey(today),
      isFuture: date > today,
    };
  });
}

/* --------------------------------------------------------------- Athlete */

function extractMetric(notes: string | undefined, pattern: RegExp) {
  const match = notes?.match(pattern);

  if (!match?.[1]) return undefined;

  const value = Number(match[1].replace(",", "."));

  return Number.isFinite(value) ? value : undefined;
}

/** Biometrics are parsed from free-text notes until a dedicated profile table exists. */
export function athleteBiometrics(client: ClientProfile | null) {
  return {
    age: extractMetric(client?.notes, /(\d{2})\s*(?:anos|años|a\b)/i),
    heightM: extractMetric(client?.notes, /(1[.,][4-9]\d?)\s*m/i),
    weightKg: extractMetric(client?.notes, /(\d{2,3}(?:[.,]\d)?)\s*kg/i),
  };
}

export function mesocycleWeek(client: ClientProfile | null) {
  if (!client) return 1;

  return clamp(Math.ceil((Date.now() - new Date(client.createdAt).getTime()) / (7 * 86_400_000)), 1, 6);
}

/* ------------------------------------------------------------- Nutrition */

export function energyEstimate(session: TrainingSessionDraft, analysis: TrainingSessionAnalysis, client: ClientProfile | null) {
  const projected = Math.round(
    2200 +
      analysis.summary.totalSets * 22 +
      analysis.summary.totalLoadKg * 0.05 +
      session.recoveryInputs.carbsTargetRatio * 260 +
      session.recoveryInputs.hydrationTargetRatio * 140,
  );
  const goal = client?.goal?.toLowerCase() ?? "";
  const target = goal.includes("hipertrof") ? 3000 : goal.includes("fuerza") ? 2900 : 2700;

  return { projected, target, progress: clamp(projected / target, 0, 1) };
}

export function aggregateFocusMuscles(history: PersistedTrainingSessionSummary[], limit = 4) {
  const totals = new Map<string, { name: string; sets: number; volume: number }>();

  history
    .flatMap((item) => item.topMuscles)
    .forEach((muscle) => {
      const current = totals.get(muscle.muscleSlug) ?? { name: muscle.muscleName, sets: 0, volume: 0 };
      current.sets += muscle.totalSets;
      current.volume += muscle.totalLoadKg;
      totals.set(muscle.muscleSlug, current);
    });

  return Array.from(totals.entries())
    .sort((left, right) => right[1].volume - left[1].volume)
    .slice(0, limit)
    .map(([slug, value]) => ({ slug, ...value }));
}
