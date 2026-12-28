import { z } from "zod";
import { remindersSchema } from "./reminders";
import { planRefSchema, workoutDraftSetSchema } from "./training";

/* Contratos de la app personal: entrenos completos, comidas, dia y perfil. */

export const dayKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const workoutRecordEntrySchema = z.object({
  slug: z.string().min(2).max(80),
  name: z.string().min(2).max(120),
  sets: z.array(workoutDraftSetSchema).min(1).max(40),
});

export const workoutRecordSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(80),
  notes: z.string().max(500).optional(),
  startedAt: z.string().datetime(),
  durationSeconds: z.number().int().min(0).max(86400).optional(),
  entries: z.array(workoutRecordEntrySchema).min(1).max(40),
  plan: planRefSchema.optional(),
});

export const foodOriginSchema = z.enum(["usda", "ia", "manual"]);

export const mealItemSchema = z.object({
  name: z.string().min(1).max(120),
  grams: z.number().min(0).max(5000),
  kcal: z.number().min(0).max(10000),
  protein: z.number().min(0).max(1000),
  carbs: z.number().min(0).max(2000),
  fat: z.number().min(0).max(1000),
  fiber: z.number().min(0).max(500),
  foodId: z.number().int().nullable(),
  origin: foodOriginSchema,
  /** Gramos que habia estimado la foto. Comparados con los finales, enseñan a estimar mejor. */
  seenGrams: z.number().min(0).max(5000).optional(),
});

export const mealSchema = z.object({
  id: z.string().uuid(),
  day: dayKeySchema,
  eatenAt: z.string().datetime(),
  name: z.string().min(1).max(120),
  source: z.enum(["manual", "photo"]),
  items: z.array(mealItemSchema).min(1).max(40),
});

export const dayLogSchema = z.object({
  day: dayKeySchema,
  waterMl: z.number().int().min(0).max(15000),
  sleepHours: z.number().min(0).max(16).nullable(),
  weightKg: z.number().min(30).max(300).nullable(),
  pain: z.string().max(300).nullable(),
});

/* Lo que cuenta la persona en el cuestionario inicial. Todo tiene valor por defecto: un perfil viejo sigue sirviendo. */
export const bodyZoneSchema = z.enum(["pecho", "espalda", "hombros", "brazos", "abdomen", "gluteos", "piernas"]);
export const trainingAgeSchema = z.enum(["nunca", "menos_6_meses", "hasta_2_anios", "hasta_5_anios", "mas_5_anios"]);
export const trainingNowSchema = z.enum(["activo", "pausa_corta", "pausa_larga"]);
export const placeSchema = z.enum(["gimnasio", "gimnasio_chico", "casa", "sin_equipo"]);
export const homeGearSchema = z.enum(["mancuernas", "barra", "banco", "rack", "poleas", "maquinas", "dominadas", "bandas", "pesa_rusa", "cardio"]);
export const sportSchema = z.enum(["futbol", "running", "ciclismo", "natacion", "tenis_padel", "basquet_voley", "combate", "yoga_pilates", "otro"]);
export const conditionSchema = z.enum(["corazon", "dolor_de_pecho", "mareos", "presion_alta", "diabetes", "asma", "cirugia_reciente", "embarazo", "medicacion"]);
export const injuryAreaSchema = z.enum(["cuello", "hombro", "codo", "muneca", "espalda_alta", "espalda_baja", "cadera", "rodilla", "tobillo"]);
export const restrictionSchema = z.enum(["sin_gluten", "sin_lactosa", "sin_frutos_secos", "sin_mariscos", "sin_huevo", "sin_cerdo"]);
export const liftMarkSchema = z.object({
  slug: z.enum(["bench-press", "back-squat", "deadlift"]),
  weightKg: z.number().min(1).max(500),
  reps: z.number().int().min(1).max(12),
});

export const profileSchema = z.object({
  name: z.string().max(60),
  sex: z.enum(["m", "f"]).nullable(),
  birthYear: z.number().int().min(1920).max(2020).nullable(),
  heightCm: z.number().min(120).max(230).nullable(),
  weightKg: z.number().min(30).max(300).nullable(),
  goal: z.enum(["volumen", "mantenimiento", "definicion", "fuerza"]),
  experience: z.enum(["principiante", "intermedio", "avanzado"]),
  activity: z.enum(["baja", "media", "alta"]),
  daysPerWeek: z.number().int().min(1).max(7),
  injuries: z.string().max(400),

  /** Cuando termino el cuestionario inicial. Null = todavia no lo hizo. */
  onboardedAt: z.string().datetime().nullable().default(null),
  motivation: z.string().max(300).default(""),
  targetWeightKg: z.number().min(30).max(300).nullable().default(null),
  priorities: z.array(bodyZoneSchema).max(3).default([]),
  trainingAge: trainingAgeSchema.nullable().default(null),
  trainingNow: trainingNowSchema.nullable().default(null),
  marks: z.array(liftMarkSchema).max(3).default([]),
  sessionMinutes: z.number().int().min(15).max(180).nullable().default(null),
  place: placeSchema.nullable().default(null),
  homeGear: z.array(homeGearSchema).max(10).default([]),
  sports: z.array(sportSchema).max(9).default([]),
  sportDays: z.number().int().min(0).max(7).default(0),
  avoid: z.string().max(200).default(""),
  conditions: z.array(conditionSchema).max(9).default([]),
  /** Si declaro alguna condicion: tiene el visto bueno de un medico para entrenar. */
  medicalOk: z.boolean().nullable().default(null),
  injuryAreas: z.array(injuryAreaSchema).max(9).default([]),
  usualSleep: z.enum(["menos_de_6", "6_a_7", "7_a_8", "mas_de_8"]).nullable().default(null),
  stress: z.enum(["bajo", "medio", "alto"]).nullable().default(null),
  diet: z.enum(["de_todo", "vegetariana", "vegana", "otra"]).nullable().default(null),
  restrictions: z.array(restrictionSchema).max(6).default([]),
  mealsPerDay: z.number().int().min(1).max(8).nullable().default(null),
  /** El plan que sigue y desde cuando. */
  plan: z.object({ id: z.string().min(2).max(60), startedAt: z.string().datetime() }).nullable().default(null),
});

export const machineSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(120),
  slugs: z.array(z.string()).max(12),
  settings: z.string().max(300),
  createdAt: z.string().datetime(),
});

export const routineSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(80),
  createdAt: z.string().datetime(),
  entries: z.array(z.object({ slug: z.string().min(2).max(80), sets: z.number().int().min(1).max(12), reps: z.number().int().min(1).max(100) })).min(1).max(20),
});

export const appStateSchema = z.object({
  account: z.object({ email: z.string() }).nullable().default(null),
  profile: profileSchema,
  /** Null: todavia valen los sugeridos. */
  reminders: remindersSchema.nullable().default(null),
  workouts: z.array(workoutRecordSchema),
  meals: z.array(mealSchema),
  days: z.array(dayLogSchema),
  machines: z.array(machineSchema),
  routines: z.array(routineSchema),
  ai: z.object({ enabled: z.boolean(), spentUsd: z.number(), limitUsd: z.number() }),
});

export type WorkoutRecord = z.infer<typeof workoutRecordSchema>;
export type WorkoutRecordEntry = z.infer<typeof workoutRecordEntrySchema>;
export type MealItem = z.infer<typeof mealItemSchema>;
export type Meal = z.infer<typeof mealSchema>;
export type DayLog = z.infer<typeof dayLogSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Machine = z.infer<typeof machineSchema>;
export type Routine = z.infer<typeof routineSchema>;
export type AppState = z.infer<typeof appStateSchema>;

export const emptyProfile: Profile = {
  name: "",
  sex: null,
  birthYear: null,
  heightCm: null,
  weightKg: null,
  goal: "volumen",
  experience: "intermedio",
  activity: "media",
  daysPerWeek: 4,
  injuries: "",
  onboardedAt: null,
  motivation: "",
  targetWeightKg: null,
  priorities: [],
  trainingAge: null,
  trainingNow: null,
  marks: [],
  sessionMinutes: null,
  place: null,
  homeGear: [],
  sports: [],
  sportDays: 0,
  avoid: "",
  conditions: [],
  medicalOk: null,
  injuryAreas: [],
  usualSleep: null,
  stress: null,
  diet: null,
  restrictions: [],
  mealsPerDay: null,
  plan: null,
};
