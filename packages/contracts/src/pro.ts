import { z } from "zod";
import { workoutDraftSetSchema } from "./training";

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
  profile: profileSchema,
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
};
