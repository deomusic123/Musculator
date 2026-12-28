import { z } from "zod";

/* Que avisos quiere cada cuenta. A que telefonos llegan se guarda aparte: depende del permiso de cada uno. */

export const clockTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
/** 0 es domingo, como en Date. */
const weekdaySchema = z.number().int().min(0).max(6);
const daily = z.object({ on: z.boolean(), time: clockTimeSchema });

export const mealSlotSchema = z.enum(["desayuno", "almuerzo", "merienda", "cena"]);

export const remindersSchema = z.object({
  descanso: z.object({ on: z.boolean() }),
  olvido: z.object({ on: z.boolean() }),
  entreno: daily.extend({ days: z.array(weekdaySchema).max(7) }),
  agua: z.object({ on: z.boolean(), everyHours: z.number().int().min(1).max(6), from: clockTimeSchema, to: clockTimeSchema }),
  comidas: z.object({ on: z.boolean(), slots: z.object({ desayuno: daily, almuerzo: daily, merienda: daily, cena: daily }) }),
  proteina: daily,
  suplemento: daily.extend({ name: z.string().max(40) }),
  sueno: daily,
  dormir: daily,
  peso: daily.extend({ day: weekdaySchema }),
  semana: daily,
});

export type Reminders = z.infer<typeof remindersSchema>;
export type ReminderKind = keyof Reminders;
export type MealSlot = z.infer<typeof mealSlotSchema>;
