import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyProfile, remindersSchema, type DayLog, type Meal, type Reminders, type WorkoutRecord } from "@musculator/contracts";
import { dueNotice, emptyReminderState, maxPerDay, suggestedReminders, trackWater, type LocalClock, type ReminderInput, type ReminderState } from "./index";

// Lunes 28/12/2026 en Buenos Aires (UTC-3).
const DAY = "2026-12-28";
const clock = (time: string, day = DAY): LocalClock => {
  const now = Date.parse(`${day}T${time}:00-03:00`);
  const local = (at: number) => new Date(at - 3 * 3_600_000);
  return { now, day, minutes: local(now).getUTCHours() * 60 + local(now).getUTCMinutes(), weekday: local(now).getUTCDay(), dayOf: (at) => local(Date.parse(at)).toISOString().slice(0, 10) };
};
const profile = { ...emptyProfile, sex: "m" as const, birthYear: 1990, heightCm: 178, weightKg: 80, daysPerWeek: 4 };
const all = suggestedReminders(profile);
const off = Object.fromEntries(Object.entries(all).map(([kind, value]) => [kind, { ...value, on: false }])) as Reminders;
const input = (change: Partial<Reminders>, data: Partial<ReminderInput> = {}): ReminderInput => ({ reminders: { ...off, ...change }, profile, workouts: [], meals: [], days: [], ...data });
const ask = (value: ReminderInput, time: string, state: ReminderState = emptyReminderState, day = DAY) => dueNotice(value, state, clock(time, day));
const log = (day: string, change: Partial<DayLog>): DayLog => ({ day, waterMl: 0, sleepHours: null, weightKg: null, pain: null, ...change });
const workout = (at: string): WorkoutRecord => ({ id: crypto.randomUUID(), title: "t", startedAt: new Date(at).toISOString(), entries: [{ slug: "bench-press", name: "x", sets: [{ reps: 8 }] }] });
const meal = (time: string, protein = 40): Meal => ({ id: crypto.randomUUID(), day: DAY, eatenAt: new Date(`${DAY}T${time}:00-03:00`).toISOString(), name: "c", source: "manual", items: [{ name: "c", grams: 100, kcal: 300, protein, carbs: 0, fat: 0, fiber: 0, foodId: null, origin: "manual" }] });

test("avisos: lo sugerido es valido y sale del cuestionario", () => {
  remindersSchema.parse(all);
  assert.equal(all.entreno.days.length, 4); assert.equal(all.comidas.slots.merienda.on, false);
  assert.equal(suggestedReminders({ ...profile, mealsPerDay: 5 }).comidas.slots.merienda.on, true);
});
test("avisos: hora fija, una vez por dia y sin llegar tarde", () => {
  const value = input({ suplemento: { on: true, time: "09:00", name: "Creatina" } });
  assert.equal(ask(value, "08:59"), null);
  const first = ask(value, "09:00")!; assert.equal(first.notice.title, "Creatina");
  assert.equal(ask(value, "09:20", first.state), null);
  assert.equal(ask(value, "09:46"), null);
  assert.ok(ask(value, "09:00", first.state, "2026-12-29"));
});
test("entreno: solo los dias elegidos, si no entreno y no cumplio la semana", () => {
  const value = (workouts: WorkoutRecord[]) => input({ entreno: { on: true, time: "18:00", days: [1] } }, { workouts });
  assert.match(ask(value([]), "18:00")!.notice.body, /primero de la semana/);
  assert.equal(ask(value([]), "18:00", emptyReminderState, "2026-12-29"), null);
  assert.equal(ask(value([workout("2026-12-28T10:00:00-03:00")]), "18:00"), null);
  assert.match(ask(value([workout("2026-12-18T10:00:00-03:00")]), "18:00")!.notice.body, /Pasaron 10 días/);
  // 23:30 del domingo es domingo aunque en UTC ya sea lunes.
  assert.ok(ask(value([workout("2026-12-27T23:30:00-03:00")]), "18:00"));
});
test("comida: no avisa si ya la cargo; dice la proteina que falta", () => {
  const value = (meals: Meal[]) => input({ comidas: all.comidas }, { meals });
  assert.equal(ask(value([meal("12:15")]), "13:00"), null);
  assert.match(ask(value([meal("08:00")]), "13:00")!.notice.body, /Te faltan 104 g/);
  assert.doesNotMatch(ask(value([]), "13:00")!.notice.body, /proteína/);
});
test("agua: cada tantas horas desde el ultimo vaso, en horario y hasta la meta", () => {
  const value = (waterMl: number) => input({ agua: { on: true, everyHours: 2, from: "10:00", to: "20:00" } }, { days: [log(DAY, { waterMl })] });
  assert.equal(ask(value(0), "09:59"), null);
  const first = ask(value(0), "10:00")!; assert.equal(first.notice.kind, "agua");
  assert.equal(ask(value(0), "11:59", first.state), null); assert.ok(ask(value(0), "12:00", first.state));
  // Tomo a las 11:30: el proximo pasa a las 13:30.
  const drank = trackWater(first.state, value(250).days, clock("11:30"));
  assert.equal(ask(value(250), "12:30", drank), null); assert.match(ask(value(250), "13:30", drank)!.notice.body, /0,25 de 2,8 L/);
  assert.equal(ask(value(2800), "19:00", first.state), null); assert.equal(ask(value(0), "20:01", first.state), null);
});
test("agua: corregir para abajo o cambiar de dia no cuenta como tomar", () => {
  const up = trackWater(emptyReminderState, [log(DAY, { waterMl: 500 })], clock("11:00"));
  assert.equal(trackWater(up, [log(DAY, { waterMl: 250 })], clock("12:00")).water.at, up.water.at);
  assert.equal(trackWater(up, [], clock("08:00", "2026-12-29")).water.at, up.water.at);
});
test("juntos: nunca dos seguidos; el agua espera", () => {
  const value = input({ suplemento: { on: true, time: "13:00", name: "Creatina" }, comidas: all.comidas, agua: all.agua });
  const one = ask(value, "13:00")!; assert.equal(one.notice.kind, "suplemento");
  assert.equal(ask(value, "13:04", one.state), null);
  const two = ask(value, "13:05", one.state)!; assert.equal(two.notice.kind, "comidas");
  assert.equal(ask(value, "13:20", two.state), null); assert.equal(ask(value, "13:35", two.state)!.notice.kind, "agua");
});
test("peso, sueño, proteina, semana y dormir: solo cuando hacen falta", () => {
  assert.ok(ask(input({ peso: { ...all.peso } }), "08:00"));
  assert.equal(ask(input({ peso: all.peso }, { days: [log("2026-12-26", { weightKg: 80 })] }), "08:00"), null);
  const sueno = { on: true, time: "09:00" };
  assert.ok(ask(input({ sueno }), "09:00")); assert.equal(ask(input({ sueno }, { days: [log(DAY, { sleepHours: 7 })] }), "09:00"), null);
  const proteina = { on: true, time: "19:30" };
  assert.equal(ask(input({ proteina }), "19:30"), null); assert.match(ask(input({ proteina }, { meals: [meal("13:00")] }), "19:30")!.notice.title, /104 g/);
  assert.equal(ask(input({ proteina }, { meals: [meal("13:00", 140)] }), "19:30"), null);
  const semana = { on: true, time: "20:00" };
  assert.equal(ask(input({ semana }), "20:00"), null);
  assert.match(ask(input({ semana }, { workouts: [workout("2026-12-23T10:00:00-03:00"), workout("2026-12-20T10:00:00-03:00")] }), "20:00", emptyReminderState, "2026-12-27")!.notice.body, /1 de 4 días/);
  assert.match(ask(input({ dormir: { on: true, time: "23:00" } }), "23:00")!.notice.body, /Mañana te toca/);
});
test("todo apagado no avisa nunca; el total por dia no miente", () => {
  let state = emptyReminderState; let count = 0;
  const value = input(all); const start = clock("00:00").now;
  for (let minute = 0; minute < 1440; minute += 1) {
    const time = `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
    assert.equal(ask(input({}), time), null);
    const found = dueNotice(value, state, { ...clock(time), now: start + minute * 60_000 });
    if (found) { count += 1; state = found.state; }
  }
  assert.ok(count >= 5 && count <= maxPerDay(all), `${count} de ${maxPerDay(all)}`);
});
