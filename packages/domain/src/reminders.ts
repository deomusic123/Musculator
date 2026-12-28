import type { DayLog, Meal, MealSlot, Profile, ReminderKind, Reminders, WorkoutRecord } from "@musculator/contracts";
import { latestWeight, mealTotals, nutritionTargets } from "./coach";

/*
 * Que aviso corresponde ahora. No sabe de servidores ni de telefonos: recibe los
 * datos y la hora de la persona, y devuelve como mucho uno. Si lo que iba a
 * recordar ya esta hecho, no avisa.
 */

export interface Notice {
  kind: ReminderKind;
  title: string;
  body: string;
  /** Pantalla que abre al tocarlo. */
  url: string;
}

export interface LocalClock {
  now: number;
  /** AAAA-MM-DD en la zona de la persona. */
  day: string;
  minutes: number;
  weekday: number;
  dayOf: (at: string) => string;
}

export interface ReminderState {
  /** Avisos de hora fija ya mandados: "comidas:cena" -> dia. */
  sent: Record<string, string>;
  lastAt: number;
  waterSentAt: number;
  /** Ultima vez que se vio subir el agua. */
  water: { day: string; ml: number; at: number };
}

export interface ReminderInput {
  reminders: Reminders;
  profile: Profile;
  workouts: WorkoutRecord[];
  meals: Meal[];
  days: DayLog[];
}

export const emptyReminderState: ReminderState = { sent: {}, lastAt: 0, waterSentAt: 0, water: { day: "", ml: 0, at: 0 } };

const MINUTE = 60_000;
/** Pasada la hora elegida, cuanto tiempo mas tiene sentido mandarlo (por si el servidor se reinicio). */
const WINDOW = 45;
const GAP = 5 * MINUTE;
const WATER_GAP = 30 * MINUTE;

const trainingDays: Record<number, number[]> = { 1: [3], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6] };

/** Punto de partida segun el cuestionario. Vale hasta que la persona cambia algo. */
export function suggestedReminders(profile: Profile): Reminders {
  const many = (profile.mealsPerDay ?? 0) >= 4;

  return {
    descanso: { on: true },
    olvido: { on: true },
    entreno: { on: true, time: "18:00", days: trainingDays[profile.daysPerWeek] ?? [1, 3, 5] },
    agua: { on: true, everyHours: 3, from: "10:00", to: "21:00" },
    comidas: {
      on: true,
      slots: { desayuno: { on: many, time: "08:30" }, almuerzo: { on: true, time: "13:00" }, merienda: { on: many, time: "17:00" }, cena: { on: true, time: "21:00" } },
    },
    proteina: { on: false, time: "19:30" },
    suplemento: { on: false, time: "09:00", name: "Creatina" },
    sueno: { on: false, time: "09:00" },
    dormir: { on: false, time: "23:00" },
    peso: { on: true, time: "08:00", day: 1 },
    semana: { on: true, time: "20:00" },
  };
}

export function toMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);

  return hours! * 60 + minutes!;
}

/** Cuantos pueden llegar en un dia, sin contar los del entreno en curso. */
export function maxPerDay(reminders: Reminders) {
  const { agua, comidas, entreno } = reminders;
  const water = agua.on ? Math.max(0, Math.floor((toMinutes(agua.to) - toMinutes(agua.from)) / (agua.everyHours * 60)) + 1) : 0;
  const meals = comidas.on ? Object.values(comidas.slots).filter((slot) => slot.on).length : 0;
  const others = (["proteina", "suplemento", "sueno", "dormir", "peso", "semana"] as const).filter((kind) => reminders[kind].on);
  const weekly = others.filter((kind) => kind === "peso" || kind === "semana");
  // Peso y resumen salen un dia por semana: suman solo si caen juntos.
  const extra = weekly.length === 2 && reminders.peso.day === 0 ? 2 : Math.min(weekly.length, 1);

  return water + meals + (entreno.on && entreno.days.length > 0 ? 1 : 0) + (others.length - weekly.length) + extra;
}

/** Dia corrido sin pasar por zonas horarias. */
function shift(day: string, by: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + by);

  return date.toISOString().slice(0, 10);
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
const liters = (ml: number) => (ml / 1000).toLocaleString("es-AR", { maximumFractionDigits: 2 });
const times = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const mealTitle: Record<MealSlot, string> = { desayuno: "Hora del desayuno", almuerzo: "Hora de almorzar", merienda: "Hora de la merienda", cena: "Hora de cenar" };

/** Anota si subio el agua. Va en cada vuelta, haya o no aviso. */
export function trackWater(state: ReminderState, days: DayLog[], clock: LocalClock): ReminderState {
  const ml = days.find((day) => day.day === clock.day)?.waterMl ?? 0;
  const before = state.water.day === clock.day ? state.water.ml : 0;
  if (state.water.day === clock.day && ml === before) return state;

  return { ...state, water: { day: clock.day, ml, at: ml > before ? clock.now : state.water.at } };
}

export function dueNotice(input: ReminderInput, state: ReminderState, clock: LocalClock): { notice: Notice; state: ReminderState } | null {
  const { reminders, profile, workouts, meals, days } = input;
  if (clock.now - state.lastAt < GAP) return null;

  const today = days.find((day) => day.day === clock.day);
  const targets = nutritionTargets(profile, latestWeight(days), new Date(clock.now));
  const eatenToday = meals.filter((meal) => meal.day === clock.day);
  const protein = targets && eatenToday.length > 0 ? Math.round(targets.protein - mealTotals(eatenToday).protein) : null;
  const trainedOn = workouts.map((record) => clock.dayOf(record.startedAt));
  const monday = shift(clock.day, -((clock.weekday + 6) % 7));
  const week = new Set(trainedOn.filter((day) => day >= monday && day <= clock.day)).size;

  const due = (key: string, time: string) => {
    const late = clock.minutes - toMinutes(time);
    return late >= 0 && late < WINDOW && state.sent[key] !== clock.day;
  };
  const give = (key: string, notice: Notice) => ({ notice, state: { ...state, lastAt: clock.now, sent: { ...state.sent, [key]: clock.day } } });

  const { entreno, suplemento, comidas, peso, sueno, proteina, semana, dormir, agua } = reminders;

  if (entreno.on && entreno.days.includes(clock.weekday) && due("entreno", entreno.time) && !trainedOn.includes(clock.day) && week < profile.daysPerWeek) {
    const last = trainedOn.filter((day) => day <= clock.day).sort().at(-1);
    const away = last ? daysBetween(last, clock.day) : 0;
    const body =
      away >= 7
        ? `Pasaron ${away} días. Con algo corto alcanza para volver.`
        : week === 0
          ? "Es el primero de la semana. Tu plan está listo."
          : `Llevás ${week} de ${profile.daysPerWeek} esta semana. Tu plan está listo.`;
    return give("entreno", { kind: "entreno", title: "Hoy toca entrenar", body, url: "/" });
  }

  if (suplemento.on && due("suplemento", suplemento.time)) {
    return give("suplemento", { kind: "suplemento", title: suplemento.name.trim() || "Tu suplemento", body: "Es la hora que elegiste para tomarlo.", url: "/" });
  }

  if (comidas.on) {
    for (const slot of Object.keys(comidas.slots) as MealSlot[]) {
      const { on, time } = comidas.slots[slot];
      if (!on || !due(`comidas:${slot}`, time)) continue;
      // Si ya cargo algo cerca de esa hora, esa comida esta hecha.
      const since = clock.now - (clock.minutes - toMinutes(time) + 90) * MINUTE;
      if (eatenToday.some((meal) => Date.parse(meal.eatenAt) >= since)) continue;
      return give(`comidas:${slot}`, {
        kind: "comidas",
        title: mealTitle[slot],
        body: protein !== null && protein > 0 ? `Te faltan ${protein} g de proteína hoy. Cargala cuando termines.` : "Cargala cuando termines, así tu día queda completo.",
        url: "/nutrition",
      });
    }
  }

  if (peso.on && peso.day === clock.weekday && due("peso", peso.time) && !days.some((day) => day.weightKg !== null && day.day > shift(clock.day, -6))) {
    return give("peso", { kind: "peso", title: "Día de pesarte", body: "En ayunas y con poca ropa, así se compara con la semana pasada.", url: "/progress" });
  }

  if (sueno.on && due("sueno", sueno.time) && (today?.sleepHours ?? null) === null) {
    return give("sueno", { kind: "sueno", title: "¿Cuánto dormiste?", body: "Cargalo y te digo qué tan listo estás para entrenar.", url: "/" });
  }

  if (proteina.on && due("proteina", proteina.time) && protein !== null && protein >= 20) {
    return give("proteina", { kind: "proteina", title: `Te faltan ${protein} g de proteína`, body: "Todavía llegás con la cena.", url: "/nutrition" });
  }

  if (semana.on && clock.weekday === 0 && due("semana", semana.time)) {
    const body =
      week === 0
        ? "Esta semana no hubo entrenos. Mañana arranca otra."
        : week >= profile.daysPerWeek
          ? `Cumpliste: ${times(week, "día", "días")} de entreno. Mirá cómo venís.`
          : `Entrenaste ${week} de ${times(profile.daysPerWeek, "día", "días")}. Mirá cómo venís.`;
    return give("semana", { kind: "semana", title: "Tu semana", body, url: "/progress" });
  }

  if (dormir.on && due("dormir", dormir.time)) {
    const tomorrow = entreno.days.includes((clock.weekday + 1) % 7);
    return give("dormir", { kind: "dormir", title: "Hora de ir a dormir", body: tomorrow ? "Mañana te toca entrenar: el descanso también cuenta." : "El músculo crece mientras dormís.", url: "/" });
  }

  if (agua.on && clock.minutes >= toMinutes(agua.from) && clock.minutes <= toMinutes(agua.to)) {
    const every = agua.everyHours * 60 * MINUTE;
    const ml = today?.waterMl ?? 0;
    const reached = targets !== null && ml >= targets.waterMl;
    if (!reached && clock.now - state.lastAt >= WATER_GAP && clock.now - state.waterSentAt >= every && clock.now - state.water.at >= every) {
      return {
        notice: { kind: "agua", title: "Tomá un vaso de agua", body: targets ? `Llevás ${liters(ml)} de ${liters(targets.waterMl)} L.` : ml > 0 ? `Llevás ${liters(ml)} L hoy.` : "Todavía no cargaste agua hoy.", url: "/" },
        state: { ...state, lastAt: clock.now, waterSentAt: clock.now },
      };
    }
  }

  return null;
}
