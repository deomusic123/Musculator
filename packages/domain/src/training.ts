import type {
  MuscleGroupSlug,
  MuscleLoadSummary,
  StimulusBalanceSlice,
  TrainingProtocolBlueprint,
  TrainingExerciseCatalogItem,
  TrainingRecoveryInputs,
  TrainingSessionAnalysis,
  TrainingSessionDraft,
  TrainingSessionSummary,
  TrainingTemplateBlueprint,
  WorkoutDraftSet,
  WorkoutIntakeEntry,
  WorkoutIntakePayload,
  WorkoutSummary,
} from "@musculator/contracts";
import { exerciseCatalog, findExercise, isTimed } from "./catalog";
import { calculateReadinessScore } from "./readiness";

const muscleMetadata: Record<MuscleGroupSlug, { label: string; category: string }> = {
  dorsal: { label: "Dorsal", category: "Espalda" },
  trapecio: { label: "Trapecio", category: "Espalda" },
  "deltoides-anterior": { label: "Deltoides anterior", category: "Hombro" },
  "deltoides-lateral": { label: "Deltoides lateral", category: "Hombro" },
  pectoral: { label: "Pectoral", category: "Pecho" },
  biceps: { label: "Biceps", category: "Brazo" },
  triceps: { label: "Triceps", category: "Brazo" },
  cuadriceps: { label: "Cuadriceps", category: "Pierna" },
  femoral: { label: "Femoral", category: "Pierna" },
  gluteo: { label: "Gluteo", category: "Pierna" },
  core: { label: "Core", category: "Core" },
  pantorrilla: { label: "Pantorrilla", category: "Pierna" },
  "deltoides-posterior": { label: "Deltoides posterior", category: "Hombro" },
  lumbar: { label: "Lumbares", category: "Espalda" },
  aductores: { label: "Aductores", category: "Pierna" },
  antebrazo: { label: "Antebrazo", category: "Brazo" },
};

export const trainingExerciseCatalog: TrainingExerciseCatalogItem[] = exerciseCatalog;

/** Series de arranque sin peso inventado: el peso sale del historial o lo pone la persona. */
function starterSets(slug: string): WorkoutDraftSet[] {
  if (slug === "heavy-bag-rounds") return Array.from({ length: 5 }, () => ({ durationMinutes: 3, rpe: 8 }));
  if (slug === "plank") return Array.from({ length: 3 }, () => ({ durationMinutes: 1, rpe: 8 }));
  if (isTimed(slug)) return [{ durationMinutes: 20, rpe: 6 }];

  return Array.from({ length: 3 }, () => ({ reps: findExercise(slug)?.isCompound ? 8 : 12, weightKg: 0, rpe: 8 }));
}

const defaultRecoveryInputs: TrainingRecoveryInputs = {
  sleepHours: 7.5,
  carbsTargetRatio: 0.9,
  hydrationTargetRatio: 0.85,
};

function roundToOneDecimal(value: number) {
  return Math.round(value * 10) / 10;
}

/** [slug, series, repeticiones o minutos, "pesada" = una serie pesada y las demas 10% abajo] */
type TemplateRow = [slug: string, sets: number, reps: number, heavy?: "pesada"];

function templateSets(slug: string, count: number, reps: number): WorkoutDraftSet[] {
  const base = starterSets(slug)[0]!;

  return Array.from({ length: count }, () => (isTimed(slug) ? { ...base, durationMinutes: reps } : { ...base, reps }));
}

function buildTemplateEntry([slug, count, reps, heavy]: TemplateRow, sequenceIndex: number) {
  const timed = isTimed(slug);
  const target = timed ? { targetDurationSeconds: reps * 60 } : { targetRepsMin: reps, targetRepsMax: reps, targetWeightKg: 0 };

  return {
    exerciseSlug: slug,
    sequenceIndex,
    targetSets: count,
    ...target,
    targetRpe: 8,
    stimulusVector: findExercise(slug)?.stimulusVector,
    ...(heavy ? { heavyFirst: true } : {}),
    setTargets: Array.from({ length: count }, (_, index) => ({ setIndex: index + 1, ...target, targetRpe: 8 })),
  };
}

/*
 * Una semana de cinco dias para quien ya entrena. Cada dia: un basico pesado, uno o
 * dos basicos mas, aislados y al final el core. Cada musculo suma entre 8 y 20 series
 * por semana y se toca dos veces; una prueba lo controla.
 */
export const trainingTemplates: TrainingTemplateBlueprint[] = [
  {
    id: "push-hypertrophy",
    name: "Empuje",
    description: "Pecho, hombros y tríceps. El press inclinado va pesado; los laterales cierran el hombro.",
    sessionKind: "strength",
    goal: "pecho, hombros y tríceps",
    entries: ([["incline-bench-press", 3, 6, "pesada"], ["dumbbell-bench-press", 3, 8], ["machine-shoulder-press", 3, 10], ["lateral-raise", 4, 12], ["skull-crusher", 3, 10], ["plank", 2, 1]] as TemplateRow[]).map(buildTemplateEntry),
  },
  {
    id: "pull-density",
    name: "Tracción",
    description: "Espalda completa: un jalón, dos remos, hombro de atrás y bíceps.",
    sessionKind: "strength",
    goal: "espalda y bíceps",
    entries: ([["barbell-row", 3, 6, "pesada"], ["lat-pulldown", 4, 8], ["dumbbell-row", 3, 10], ["reverse-fly", 3, 12], ["dumbbell-curl", 3, 10], ["hammer-curl", 2, 12]] as TemplateRow[]).map(buildTemplateEntry),
  },
  {
    id: "legs-strength",
    name: "Cuádriceps",
    description: "Sentadilla pesada, trabajo de a una pierna, extensión y gemelos.",
    sessionKind: "strength",
    goal: "cuádriceps y gemelos",
    entries: ([["back-squat", 3, 6, "pesada"], ["bulgarian-split-squat", 3, 8], ["leg-press", 3, 10], ["leg-extension", 3, 12], ["standing-calf-raise", 4, 10], ["plank", 2, 1]] as TemplateRow[]).map(buildTemplateEntry),
  },
  {
    id: "torso-full",
    name: "Torso",
    description: "Segunda vuelta de la semana para pecho, espalda, hombros y brazos.",
    sessionKind: "strength",
    goal: "pecho, espalda y hombros",
    entries: ([["smith-incline-press", 3, 6, "pesada"], ["seated-cable-row", 3, 8], ["dumbbell-shoulder-press", 3, 8], ["close-grip-pulldown", 3, 8], ["lateral-raise", 3, 12], ["cable-curl", 3, 12], ["cable-crunch", 2, 12]] as TemplateRow[]).map(buildTemplateEntry),
  },
  {
    id: "legs-posterior",
    name: "Glúteo y femoral",
    description: "Peso muerto pesado, hip thrust, curl femoral y gemelos.",
    sessionKind: "strength",
    goal: "femoral, glúteo y gemelos",
    entries: ([["deadlift", 3, 6, "pesada"], ["hip-thrust", 3, 8], ["seated-leg-curl", 4, 10], ["lunge", 2, 10], ["seated-calf-raise", 4, 12], ["cable-crunch", 2, 12]] as TemplateRow[]).map(buildTemplateEntry),
  },
  {
    id: "boxing-cardio",
    name: "Boxeo",
    description: "Cinco rounds de 3 minutos en el saco, con un minuto de pausa.",
    sessionKind: "conditioning",
    goal: "resistencia",
    entries: ([["heavy-bag-rounds", 5, 3]] as TemplateRow[]).map(buildTemplateEntry),
  },
];

export const trainingProtocols: TrainingProtocolBlueprint[] = [
  {
    id: "strength-density-6w",
    name: "Bloque Fuerza-Densidad",
    description: "Mesociclo de 6 semanas que mezcla fuerza estricta con rounds metabolicos sin romper recuperacion.",
    goal: "densidad, fuerza base y acondicionamiento controlado",
    durationWeeks: 6,
    weeks: [
      {
        weekNumber: 1,
        label: "Base tecnica",
        weekType: "build",
        loadFactor: 0.94,
        rpeOffset: -0.5,
        templates: [
          { templateId: "pull-density", dayOffset: 0, orderIndex: 0, progressionPercent: 0, targetRpeDelta: -0.5 },
          { templateId: "push-hypertrophy", dayOffset: 2, orderIndex: 0, progressionPercent: 0, targetRpeDelta: -0.5 },
          { templateId: "boxing-cardio", dayOffset: 4, orderIndex: 0, progressionPercent: 0, targetRpeDelta: 0 },
          { templateId: "legs-strength", dayOffset: 5, orderIndex: 0, progressionPercent: 0, targetRpeDelta: -0.5 },
        ],
      },
      {
        weekNumber: 2,
        label: "Acumulacion",
        weekType: "build",
        loadFactor: 1,
        rpeOffset: 0,
        templates: [
          { templateId: "pull-density", dayOffset: 0, orderIndex: 0, progressionPercent: 2.5, targetRpeDelta: 0 },
          { templateId: "push-hypertrophy", dayOffset: 2, orderIndex: 0, progressionPercent: 2.5, targetRpeDelta: 0 },
          { templateId: "boxing-cardio", dayOffset: 4, orderIndex: 0, progressionPercent: 0, targetRpeDelta: 0.2 },
          { templateId: "legs-strength", dayOffset: 5, orderIndex: 0, progressionPercent: 2.5, targetRpeDelta: 0 },
        ],
      },
      {
        weekNumber: 3,
        label: "Densidad alta",
        weekType: "intensification",
        loadFactor: 1.04,
        rpeOffset: 0.5,
        templates: [
          { templateId: "pull-density", dayOffset: 0, orderIndex: 0, progressionPercent: 5, targetRpeDelta: 0.5 },
          { templateId: "push-hypertrophy", dayOffset: 2, orderIndex: 0, progressionPercent: 5, targetRpeDelta: 0.5 },
          { templateId: "boxing-cardio", dayOffset: 4, orderIndex: 0, progressionPercent: 0, targetRpeDelta: 0.5 },
          { templateId: "legs-strength", dayOffset: 5, orderIndex: 0, progressionPercent: 5, targetRpeDelta: 0.5 },
        ],
      },
      {
        weekNumber: 4,
        label: "Pico controlado",
        weekType: "intensification",
        loadFactor: 1.08,
        rpeOffset: 1,
        templates: [
          { templateId: "pull-density", dayOffset: 0, orderIndex: 0, progressionPercent: 7.5, targetRpeDelta: 1 },
          { templateId: "push-hypertrophy", dayOffset: 2, orderIndex: 0, progressionPercent: 7.5, targetRpeDelta: 1 },
          { templateId: "boxing-cardio", dayOffset: 4, orderIndex: 0, progressionPercent: 0, targetRpeDelta: 0.5 },
          { templateId: "legs-strength", dayOffset: 5, orderIndex: 0, progressionPercent: 7.5, targetRpeDelta: 1 },
        ],
      },
      {
        weekNumber: 5,
        label: "Descarga",
        weekType: "deload",
        loadFactor: 0.72,
        rpeOffset: -1.5,
        notes: "Baja volumen y quita sets cercanos al fallo.",
        templates: [
          { templateId: "pull-density", dayOffset: 0, orderIndex: 0, progressionPercent: -10, targetRpeDelta: -1.5 },
          { templateId: "push-hypertrophy", dayOffset: 2, orderIndex: 0, progressionPercent: -10, targetRpeDelta: -1.5 },
          { templateId: "boxing-cardio", dayOffset: 4, orderIndex: 0, progressionPercent: -15, targetRpeDelta: -1 },
          { templateId: "legs-strength", dayOffset: 5, orderIndex: 0, progressionPercent: -10, targetRpeDelta: -1.5 },
        ],
      },
      {
        weekNumber: 6,
        label: "Reaceleracion",
        weekType: "test",
        loadFactor: 1.02,
        rpeOffset: 0.5,
        templates: [
          { templateId: "pull-density", dayOffset: 0, orderIndex: 0, progressionPercent: 4, targetRpeDelta: 0.5 },
          { templateId: "push-hypertrophy", dayOffset: 2, orderIndex: 0, progressionPercent: 4, targetRpeDelta: 0.5 },
          { templateId: "boxing-cardio", dayOffset: 4, orderIndex: 0, progressionPercent: 2, targetRpeDelta: 0.2 },
          { templateId: "legs-strength", dayOffset: 5, orderIndex: 0, progressionPercent: 4, targetRpeDelta: 0.5 },
        ],
      },
    ],
  },
];

export function createEntryFromCatalog(slug: string) {
  const exercise = trainingExerciseCatalog.find((item) => item.slug === slug);

  if (!exercise) {
    throw new Error(`No existe el ejercicio ${slug} en el catalogo de musculacion.`);
  }

  return {
    ...exercise,
    sets: starterSets(exercise.slug),
  };
}

export function createTrainingTemplateSession(templateId: string): TrainingSessionDraft {
  const template = trainingTemplates.find((item) => item.id === templateId);

  if (!template) {
    throw new Error(`No existe el template ${templateId}.`);
  }

  return {
    title: template.name,
    notes: template.description,
    recoveryInputs: defaultRecoveryInputs,
    entries: template.entries.map((entry) => {
      if (!entry.exerciseSlug) {
        throw new Error(`El template ${templateId} tiene una entrada sin exerciseSlug.`);
      }

      const reps = entry.targetRepsMin ?? (entry.targetDurationSeconds ?? 60) / 60;

      return { ...createEntryFromCatalog(entry.exerciseSlug), sets: templateSets(entry.exerciseSlug, entry.targetSets, reps) };
    }),
  };
}

function buildTrainingSummary(session: TrainingSessionDraft): TrainingSessionSummary {
  let compoundSets = 0;
  let totalSets = 0;
  let totalReps = 0;
  let totalLoadKg = 0;
  let totalDurationMinutes = 0;
  let peakRpe = 0;
  let rpeSamples = 0;
  let rpeAccumulator = 0;

  session.entries.forEach((entry) => {
    if (entry.isCompound) {
      compoundSets += entry.sets.length;
    }

    entry.sets.forEach((set) => {
      totalSets += 1;
      totalReps += set.reps ?? 0;
      totalLoadKg += (set.reps ?? 0) * (set.weightKg ?? 0);
      totalDurationMinutes += set.durationMinutes ?? 0;

      if (set.rpe) {
        peakRpe = Math.max(peakRpe, set.rpe);
        rpeAccumulator += set.rpe;
        rpeSamples += 1;
      }
    });
  });

  const effectiveMinutes = totalDurationMinutes || totalSets * 3;

  return {
    entryCount: session.entries.length,
    totalSets,
    totalReps,
    totalLoadKg: roundToOneDecimal(totalLoadKg),
    totalDurationMinutes,
    boxingRounds: 0,
    peakRpe,
    compoundSets,
    averageRpe: rpeSamples > 0 ? roundToOneDecimal(rpeAccumulator / rpeSamples) : 0,
    densityScore: roundToOneDecimal(totalLoadKg / Math.max(effectiveMinutes, 1)),
  };
}

function buildMuscleLoad(session: TrainingSessionDraft): MuscleLoadSummary[] {
  const grouped = new Map<MuscleGroupSlug, Omit<MuscleLoadSummary, "muscle" | "label" | "category" | "tone"> & { rpeSamples: number }>();

  session.entries.forEach((entry) => {
    const current = grouped.get(entry.primaryMuscle) ?? {
      totalSets: 0,
      totalReps: 0,
      totalLoadKg: 0,
      averageRpe: 0,
      recoveryTimeHours: entry.recoveryTimeHours,
      fatigueIndex: 0,
      rpeSamples: 0,
    };

    entry.sets.forEach((set) => {
      current.totalSets += 1;
      current.totalReps += set.reps ?? 0;
      current.totalLoadKg += (set.reps ?? 0) * (set.weightKg ?? 0);

      if (set.rpe) {
        current.averageRpe += set.rpe;
        current.rpeSamples += 1;
      }
    });

    current.recoveryTimeHours = Math.max(current.recoveryTimeHours, entry.recoveryTimeHours);
    grouped.set(entry.primaryMuscle, current);
  });

  return Array.from(grouped.entries())
    .map(([muscle, values]) => {
      const averageRpe = values.rpeSamples > 0 ? values.averageRpe / values.rpeSamples : 0;
      const fatigueIndex = roundToOneDecimal(
        values.totalSets * 4 + values.totalLoadKg / 120 + averageRpe * 1.5,
      );
      const tone = fatigueIndex >= 55 ? "high" : fatigueIndex >= 28 ? "moderate" : "low";

      return {
        muscle,
        label: muscleMetadata[muscle].label,
        category: muscleMetadata[muscle].category,
        totalSets: values.totalSets,
        totalReps: values.totalReps,
        totalLoadKg: roundToOneDecimal(values.totalLoadKg),
        averageRpe: roundToOneDecimal(averageRpe),
        recoveryTimeHours: values.recoveryTimeHours,
        fatigueIndex,
        tone,
      } satisfies MuscleLoadSummary;
    })
    .sort((left, right) => right.fatigueIndex - left.fatigueIndex);
}

function buildStimulusBalance(session: TrainingSessionDraft): StimulusBalanceSlice[] {
  const grouped = new Map<TrainingExerciseCatalogItem["stimulusVector"], { totalSets: number; totalLoadKg: number }>();

  session.entries.forEach((entry) => {
    const current = grouped.get(entry.stimulusVector) ?? { totalSets: 0, totalLoadKg: 0 };

    entry.sets.forEach((set) => {
      current.totalSets += 1;
      current.totalLoadKg += (set.reps ?? 0) * (set.weightKg ?? 0);
    });

    grouped.set(entry.stimulusVector, current);
  });

  return Array.from(grouped.entries()).map(([stimulusVector, values]) => ({
    stimulusVector,
    totalSets: values.totalSets,
    totalLoadKg: roundToOneDecimal(values.totalLoadKg),
  }));
}

function buildRecommendations(
  summary: TrainingSessionSummary,
  muscleLoad: MuscleLoadSummary[],
  stimulusBalance: StimulusBalanceSlice[],
) {
  const recommendations: string[] = [];
  const dominantStimulus = [...stimulusBalance].sort((left, right) => right.totalSets - left.totalSets)[0];

  if (summary.compoundSets >= 9 && summary.averageRpe >= 8.3) {
    recommendations.push(
      "La sesion acumula bastante fatiga neural. Si repetis un dia pesado mañana, baja una serie compuesta o el RPE objetivo.",
    );
  }

  if (dominantStimulus && dominantStimulus.totalSets / Math.max(summary.totalSets, 1) >= 0.6) {
    recommendations.push(
      `Predomina el vector ${dominantStimulus.stimulusVector}. La proxima sesion conviene compensarla con otro estimulo para no sesgar el bloque.`,
    );
  }

  const topMuscle = muscleLoad[0];

  if (topMuscle && topMuscle.fatigueIndex >= 55) {
    recommendations.push(
      `${topMuscle.label} queda como cuello de botella. Dale al menos ${topMuscle.recoveryTimeHours} horas antes de volver a cargarlo fuerte.`,
    );
  }

  if (recommendations.length === 0) {
    recommendations.push(
      "La distribucion de la sesion esta bastante balanceada. Podes progresar con una microcarga y sostener el mismo split.",
    );
  }

  return recommendations;
}

export function summarizeWorkoutIntake(payload: WorkoutIntakePayload): WorkoutSummary {
  return payload.reduce<WorkoutSummary>(
    (summary, entry) => {
      const reps = entry.reps ?? 0;
      const weightKg = entry.weightKg ?? 0;
      const durationMinutes = entry.durationMinutes ?? 0;

      summary.entryCount += 1;
      summary.totalSets += entry.sets;
      summary.totalReps += entry.sets * reps;
      summary.totalLoadKg += entry.sets * reps * weightKg;
      summary.totalDurationMinutes += entry.sets * durationMinutes;
      summary.boxingRounds += durationMinutes > 0 ? entry.sets : 0;
      summary.peakRpe = Math.max(summary.peakRpe, entry.rpe ?? 0);

      return summary;
    },
    {
      entryCount: 0,
      totalSets: 0,
      totalReps: 0,
      totalLoadKg: 0,
      totalDurationMinutes: 0,
      boxingRounds: 0,
      peakRpe: 0,
    },
  );
}

export function analyzeTrainingSession(session: TrainingSessionDraft): TrainingSessionAnalysis {
  const summary = buildTrainingSummary(session);
  const muscleLoad = buildMuscleLoad(session);
  const stimulusBalance = buildStimulusBalance(session);

  const readiness = calculateReadinessScore({
    localFatigue: muscleLoad.map((muscle) => ({
      recoveryTimeHours: muscle.recoveryTimeHours,
      hoursSinceStimulus: 0,
      loadScore: muscle.totalLoadKg + muscle.totalSets * 120,
    })),
    centralFatigue: {
      compoundHighRpeCount: session.entries.filter(
        (entry) => entry.isCompound && entry.sets.some((set) => (set.rpe ?? 0) >= 8),
      ).length,
      boxingRounds: 0,
    },
    recoveryInputs: session.recoveryInputs,
  });

  return {
    summary,
    readiness,
    muscleLoad,
    stimulusBalance,
    recommendations: buildRecommendations(summary, muscleLoad, stimulusBalance),
  };
}

export function compressTrainingSessionToWorkoutIntakePayload(
  session: TrainingSessionDraft,
): WorkoutIntakePayload {
  return session.entries.map((entry) => {
    const averageReps =
      entry.sets.reduce((total, set) => total + (set.reps ?? 0), 0) / Math.max(entry.sets.length, 1);
    const averageWeight =
      entry.sets.reduce((total, set) => total + (set.weightKg ?? 0), 0) /
      Math.max(entry.sets.length, 1);
    const averageRpe =
      entry.sets.reduce((total, set) => total + (set.rpe ?? 0), 0) / Math.max(entry.sets.length, 1);

    return {
      exerciseName: entry.name,
      source: "manual",
      sets: entry.sets.length,
      reps: averageReps > 0 ? Math.round(averageReps) : undefined,
      weightKg: averageWeight > 0 ? roundToOneDecimal(averageWeight) : undefined,
      rpe: averageRpe > 0 ? Math.round(averageRpe) : undefined,
      stimulusVector: entry.stimulusVector,
    } satisfies WorkoutIntakeEntry;
  });
}