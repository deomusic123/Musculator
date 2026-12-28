import type { MovementPattern, MuscleGroupSlug, StimulusVector, TrainingExerciseCatalogItem } from "@musculator/contracts";

/*
 * Catalogo de ejercicios. La IA solo puede elegir slugs de esta lista, por eso
 * cada fila esta escrita y revisada a mano. "comp" = multiarticular.
 */

type Row = [slug: string, name: string, muscle: MuscleGroupSlug, secondary: MuscleGroupSlug[], pattern: MovementPattern, equipment: string, comp?: "comp"];

const DEL_A = "deltoides-anterior";
const DEL_L = "deltoides-lateral";
const DEL_P = "deltoides-posterior";

const rows: Row[] = [
  // Pecho
  ["bench-press", "Press de banca con barra", "pectoral", [DEL_A, "triceps"], "horizontal_push", "Barra", "comp"],
  ["incline-bench-press", "Press inclinado con barra", "pectoral", [DEL_A, "triceps"], "horizontal_push", "Barra", "comp"],
  ["dumbbell-bench-press", "Press plano con mancuernas", "pectoral", [DEL_A, "triceps"], "horizontal_push", "Mancuernas", "comp"],
  ["incline-dumbbell-press", "Press inclinado con mancuernas", "pectoral", [DEL_A, "triceps"], "horizontal_push", "Mancuernas", "comp"],
  ["machine-chest-press", "Press de pecho en máquina", "pectoral", [DEL_A, "triceps"], "horizontal_push", "Máquina", "comp"],
  ["machine-incline-press", "Press inclinado en máquina", "pectoral", [DEL_A, "triceps"], "horizontal_push", "Máquina", "comp"],
  ["smith-bench-press", "Press de banca en Smith", "pectoral", [DEL_A, "triceps"], "horizontal_push", "Smith", "comp"],
  ["smith-incline-press", "Press inclinado en Smith", "pectoral", [DEL_A, "triceps"], "horizontal_push", "Smith", "comp"],
  ["machine-fly", "Aperturas en máquina (pec deck)", "pectoral", [DEL_A], "horizontal_push", "Máquina"],
  ["cable-crossover", "Cruce de poleas", "pectoral", [DEL_A], "horizontal_push", "Polea"],
  ["low-cable-fly", "Cruce de poleas desde abajo", "pectoral", [DEL_A], "horizontal_push", "Polea"],
  ["dumbbell-fly", "Aperturas con mancuernas", "pectoral", [DEL_A], "horizontal_push", "Mancuernas"],
  ["push-up", "Flexiones de brazos", "pectoral", ["triceps", DEL_A], "horizontal_push", "Peso corporal", "comp"],
  ["chest-dip", "Fondos en paralelas", "pectoral", ["triceps", DEL_A], "horizontal_push", "Peso corporal", "comp"],
  ["assisted-dip", "Fondos asistidos en máquina", "pectoral", ["triceps", DEL_A], "horizontal_push", "Máquina", "comp"],
  // Espalda
  ["barbell-row", "Remo con barra", "dorsal", ["trapecio", DEL_P, "biceps", "lumbar"], "horizontal_pull", "Barra", "comp"],
  ["dumbbell-row", "Remo con mancuerna a una mano", "dorsal", ["trapecio", DEL_P, "biceps"], "horizontal_pull", "Mancuernas", "comp"],
  ["seated-cable-row", "Remo sentado en polea", "dorsal", ["trapecio", DEL_P, "biceps"], "horizontal_pull", "Polea", "comp"],
  ["machine-row", "Remo en máquina", "dorsal", ["trapecio", DEL_P, "biceps"], "horizontal_pull", "Máquina", "comp"],
  ["chest-supported-row", "Remo con pecho apoyado", "dorsal", ["trapecio", DEL_P, "biceps"], "horizontal_pull", "Máquina", "comp"],
  ["t-bar-row", "Remo en T", "dorsal", ["trapecio", DEL_P, "biceps", "lumbar"], "horizontal_pull", "Barra", "comp"],
  ["lat-pulldown", "Jalón al pecho", "dorsal", ["biceps", DEL_P], "vertical_pull", "Polea", "comp"],
  ["close-grip-pulldown", "Jalón agarre cerrado", "dorsal", ["biceps"], "vertical_pull", "Polea", "comp"],
  ["machine-pulldown", "Jalón en máquina de palanca", "dorsal", ["biceps"], "vertical_pull", "Máquina", "comp"],
  ["pull-up", "Dominadas", "dorsal", ["biceps", "trapecio"], "vertical_pull", "Peso corporal", "comp"],
  ["chin-up", "Dominadas supinas", "dorsal", ["biceps"], "vertical_pull", "Peso corporal", "comp"],
  ["assisted-pull-up", "Dominadas asistidas en máquina", "dorsal", ["biceps"], "vertical_pull", "Máquina", "comp"],
  ["straight-arm-pulldown", "Pullover en polea", "dorsal", [], "vertical_pull", "Polea"],
  ["machine-pullover", "Pullover en máquina", "dorsal", [], "vertical_pull", "Máquina"],
  ["shrug", "Encogimientos con mancuernas", "trapecio", ["antebrazo"], "vertical_pull", "Mancuernas"],
  ["barbell-shrug", "Encogimientos con barra", "trapecio", ["antebrazo"], "vertical_pull", "Barra"],
  ["back-extension", "Extensión lumbar en banco", "lumbar", ["gluteo", "femoral"], "hip_hinge", "Peso corporal"],
  ["machine-back-extension", "Extensión lumbar en máquina", "lumbar", ["gluteo"], "hip_hinge", "Máquina"],
  ["deadlift", "Peso muerto", "femoral", ["gluteo", "lumbar", "trapecio", "antebrazo"], "hip_hinge", "Barra", "comp"],
  // Hombro
  ["overhead-press", "Press militar con barra", DEL_A, ["triceps", DEL_L, "core"], "vertical_push", "Barra", "comp"],
  ["dumbbell-shoulder-press", "Press de hombros con mancuernas", DEL_A, ["triceps", DEL_L], "vertical_push", "Mancuernas", "comp"],
  ["machine-shoulder-press", "Press de hombros en máquina", DEL_A, ["triceps", DEL_L], "vertical_push", "Máquina", "comp"],
  ["smith-shoulder-press", "Press de hombros en Smith", DEL_A, ["triceps", DEL_L], "vertical_push", "Smith", "comp"],
  ["lateral-raise", "Elevaciones laterales", DEL_L, ["trapecio"], "vertical_push", "Mancuernas"],
  ["cable-lateral-raise", "Elevación lateral en polea", DEL_L, [], "vertical_push", "Polea"],
  ["machine-lateral-raise", "Elevación lateral en máquina", DEL_L, [], "vertical_push", "Máquina"],
  ["front-raise", "Elevaciones frontales", DEL_A, [], "vertical_push", "Mancuernas"],
  ["reverse-fly", "Pájaros con mancuernas", DEL_P, ["trapecio"], "horizontal_pull", "Mancuernas"],
  ["machine-reverse-fly", "Vuelos posteriores en máquina", DEL_P, ["trapecio"], "horizontal_pull", "Máquina"],
  ["face-pull", "Face pull", DEL_P, ["trapecio"], "horizontal_pull", "Polea"],
  ["upright-row", "Remo al mentón", DEL_L, ["trapecio", "biceps"], "vertical_pull", "Barra"],
  // Piernas
  ["back-squat", "Sentadilla con barra", "cuadriceps", ["gluteo", "aductores", "lumbar"], "knee_dominant", "Barra", "comp"],
  ["front-squat", "Sentadilla frontal", "cuadriceps", ["gluteo", "core"], "knee_dominant", "Barra", "comp"],
  ["smith-squat", "Sentadilla en Smith", "cuadriceps", ["gluteo", "aductores"], "knee_dominant", "Smith", "comp"],
  ["hack-squat", "Sentadilla hack", "cuadriceps", ["gluteo", "aductores"], "knee_dominant", "Máquina", "comp"],
  ["pendulum-squat", "Sentadilla péndulo", "cuadriceps", ["gluteo"], "knee_dominant", "Máquina", "comp"],
  ["goblet-squat", "Sentadilla goblet", "cuadriceps", ["gluteo", "core"], "knee_dominant", "Mancuernas", "comp"],
  ["leg-press", "Prensa de piernas a 45°", "cuadriceps", ["gluteo", "aductores"], "knee_dominant", "Máquina", "comp"],
  ["horizontal-leg-press", "Prensa de piernas horizontal", "cuadriceps", ["gluteo", "aductores"], "knee_dominant", "Máquina", "comp"],
  ["leg-extension", "Extensión de cuádriceps", "cuadriceps", [], "knee_dominant", "Máquina"],
  ["bulgarian-split-squat", "Sentadilla búlgara", "cuadriceps", ["gluteo", "aductores"], "knee_dominant", "Mancuernas", "comp"],
  ["lunge", "Estocadas con mancuernas", "cuadriceps", ["gluteo", "aductores"], "knee_dominant", "Mancuernas", "comp"],
  ["step-up", "Subidas al cajón", "cuadriceps", ["gluteo"], "knee_dominant", "Mancuernas", "comp"],
  ["romanian-deadlift", "Peso muerto rumano", "femoral", ["gluteo", "lumbar"], "hip_hinge", "Barra", "comp"],
  ["dumbbell-romanian-deadlift", "Peso muerto rumano con mancuernas", "femoral", ["gluteo", "lumbar"], "hip_hinge", "Mancuernas", "comp"],
  ["seated-leg-curl", "Curl femoral sentado", "femoral", [], "knee_dominant", "Máquina"],
  ["lying-leg-curl", "Curl femoral acostado", "femoral", [], "knee_dominant", "Máquina"],
  ["standing-leg-curl", "Curl femoral de pie", "femoral", [], "knee_dominant", "Máquina"],
  ["hip-thrust", "Hip thrust con barra", "gluteo", ["femoral"], "hip_hinge", "Barra", "comp"],
  ["machine-hip-thrust", "Hip thrust en máquina", "gluteo", ["femoral"], "hip_hinge", "Máquina", "comp"],
  ["cable-kickback", "Patada de glúteo en polea", "gluteo", [], "hip_hinge", "Polea"],
  ["machine-glute-kickback", "Patada de glúteo en máquina", "gluteo", ["femoral"], "hip_hinge", "Máquina"],
  ["hip-abduction", "Abducción de cadera en máquina", "gluteo", [], "knee_dominant", "Máquina"],
  ["hip-adduction", "Aducción de cadera en máquina", "aductores", [], "knee_dominant", "Máquina"],
  ["standing-calf-raise", "Gemelos de pie en máquina", "pantorrilla", [], "knee_dominant", "Máquina"],
  ["seated-calf-raise", "Gemelos sentado", "pantorrilla", [], "knee_dominant", "Máquina"],
  ["leg-press-calf-raise", "Gemelos en prensa", "pantorrilla", [], "knee_dominant", "Máquina"],
  // Brazos
  ["barbell-curl", "Curl de bíceps con barra", "biceps", ["antebrazo"], "horizontal_pull", "Barra"],
  ["dumbbell-curl", "Curl de bíceps con mancuernas", "biceps", ["antebrazo"], "horizontal_pull", "Mancuernas"],
  ["incline-dumbbell-curl", "Curl inclinado con mancuernas", "biceps", [], "horizontal_pull", "Mancuernas"],
  ["hammer-curl", "Curl martillo", "biceps", ["antebrazo"], "horizontal_pull", "Mancuernas"],
  ["cable-curl", "Curl de bíceps en polea", "biceps", ["antebrazo"], "horizontal_pull", "Polea"],
  ["preacher-curl", "Curl en banco Scott", "biceps", [], "horizontal_pull", "Barra"],
  ["machine-preacher-curl", "Curl de bíceps en máquina", "biceps", [], "horizontal_pull", "Máquina"],
  ["rope-pushdown", "Tríceps en polea con soga", "triceps", [], "vertical_push", "Polea"],
  ["bar-pushdown", "Tríceps en polea con barra", "triceps", [], "vertical_push", "Polea"],
  ["overhead-cable-extension", "Tríceps sobre la cabeza en polea", "triceps", [], "vertical_push", "Polea"],
  ["dumbbell-overhead-extension", "Tríceps sobre la cabeza con mancuerna", "triceps", [], "vertical_push", "Mancuernas"],
  ["skull-crusher", "Press francés", "triceps", [], "vertical_push", "Barra"],
  ["machine-triceps-extension", "Extensión de tríceps en máquina", "triceps", [], "vertical_push", "Máquina"],
  ["close-grip-bench-press", "Press de banca agarre cerrado", "triceps", ["pectoral", DEL_A], "horizontal_push", "Barra", "comp"],
  ["wrist-curl", "Curl de muñeca", "antebrazo", [], "horizontal_pull", "Mancuernas"],
  // Core
  ["cable-crunch", "Abdominales en polea", "core", [], "core_anti_movement", "Polea"],
  ["machine-crunch", "Abdominales en máquina", "core", [], "core_anti_movement", "Máquina"],
  ["hanging-leg-raise", "Elevación de piernas colgado", "core", ["antebrazo"], "core_anti_movement", "Peso corporal"],
  ["crunch", "Abdominales en el piso", "core", [], "core_anti_movement", "Peso corporal"],
  ["ab-wheel", "Rueda abdominal", "core", ["dorsal"], "core_anti_movement", "Peso corporal"],
  ["plank", "Plancha", "core", [], "core_anti_movement", "Peso corporal"],
  ["torso-rotation", "Rotación de torso en máquina", "core", [], "rotation_ballistic", "Máquina"],
  // Cardio
  ["heavy-bag-rounds", "Saco de boxeo", "core", [DEL_A, "pectoral"], "locomotion_metabolic", "Saco"],
  ["treadmill", "Cinta", "cuadriceps", ["pantorrilla"], "locomotion_metabolic", "Cardio"],
  ["stationary-bike", "Bicicleta fija", "cuadriceps", [], "locomotion_metabolic", "Cardio"],
  ["elliptical", "Elíptico", "cuadriceps", ["gluteo"], "locomotion_metabolic", "Cardio"],
  ["rowing-machine", "Remo ergómetro", "dorsal", ["cuadriceps", "biceps"], "locomotion_metabolic", "Cardio"],
  ["stair-climber", "Escaladora", "gluteo", ["cuadriceps", "pantorrilla"], "locomotion_metabolic", "Cardio"],
];

const categoryOf: Record<MuscleGroupSlug, string> = {
  pectoral: "Pecho",
  dorsal: "Espalda",
  trapecio: "Espalda",
  lumbar: "Espalda",
  "deltoides-anterior": "Hombro",
  "deltoides-lateral": "Hombro",
  "deltoides-posterior": "Hombro",
  cuadriceps: "Pierna",
  femoral: "Pierna",
  gluteo: "Pierna",
  aductores: "Pierna",
  pantorrilla: "Pierna",
  biceps: "Brazo",
  triceps: "Brazo",
  antebrazo: "Brazo",
  core: "Core",
};

const timed = new Set(["plank"]);

export const exerciseCatalog: TrainingExerciseCatalogItem[] = rows.map(([slug, name, muscle, secondary, pattern, equipment, comp]) => {
  const cardio = pattern === "locomotion_metabolic";
  const legs = ["cuadriceps", "femoral", "gluteo"].includes(muscle);
  const free = equipment === "Barra" || equipment === "Mancuernas";
  const stimulusVector: StimulusVector = cardio ? "cardio_metabolico" : comp ? (equipment === "Barra" ? "fuerza_base" : "densidad") : "amplitud";

  return {
    slug,
    name,
    category: cardio ? "Cardio" : categoryOf[muscle],
    movementPattern: pattern,
    primaryMuscle: muscle,
    secondaryMuscles: secondary,
    stimulusVector,
    resistanceProfile: cardio ? "specific" : equipment === "Peso corporal" ? "bodyweight" : equipment === "Polea" ? "cable" : free ? "free_weight" : "machine",
    isCompound: Boolean(comp),
    equipment,
    cnsTaxMultiplier: cardio ? 4 : comp ? (equipment === "Barra" ? (legs ? 9 : 8) : legs ? 7 : 6) : 3,
    recoveryTimeHours: comp ? 72 : 48,
  };
});

const bySlug = new Map(exerciseCatalog.map((exercise) => [exercise.slug, exercise]));

export function findExercise(slug: string) {
  return bySlug.get(slug);
}

/** Ejercicios que se miden por tiempo y no por kilos y repeticiones. */
export function isTimed(slug: string) {
  return timed.has(slug) || bySlug.get(slug)?.movementPattern === "locomotion_metabolic";
}
