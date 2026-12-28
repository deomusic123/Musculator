import assert from "node:assert/strict";
import { test } from "node:test";
import type { WorkoutRecord } from "@musculator/contracts";
import { matchCommonFoods } from "../server/common-foods";
import { dayName, eatenAtFor, entryVolume, inferBiomechanicalAxes, shiftDay } from "./metrics";
import { plateRange } from "./plate";

const NOW = new Date("2026-12-20T18:00:00Z").getTime();
const axes = (slug: string, title: string) =>
  inferBiomechanicalAxes(Array.from({ length: 6 }, (_, i): WorkoutRecord => ({ id: String(i), title, startedAt: new Date(NOW - (i * 3 + 1) * 86_400_000).toISOString(), entries: [{ slug, name: slug, sets: Array.from({ length: 4 }, () => ({ reps: 8, weightKg: 60, rpe: 8 })) }] })), NOW);
const values = (slug: string, title = "Lunes") => JSON.stringify(axes(slug, title).map((axis) => axis.value));

test("9. equilibrio: separa jalones de remos y no mira el titulo", () => {
  assert.notEqual(values("lat-pulldown"), values("barbell-row"));
  assert.equal(values("back-squat", "Pierna"), values("back-squat", "Lunes"));
});
test("la ayuda de la maquina no suma kilos movidos", () => {
  assert.equal(entryVolume([{ reps: 10, weightKg: 40 }], "assisted-pull-up"), 0);
  assert.ok(entryVolume([{ reps: 10, weightKg: 40 }], "bench-press") > 0);
});
test("rango del plato: contiene el total y es mas angosto que sumar extremos", () => {
  const items = [300, 200, 100].map((kcal) => ({ kcal, grams: 100, gramsMin: 60, gramsMax: 150 }));
  const { low, high } = plateRange(items);
  assert.ok(low > 360 && low < 600); assert.ok(high < 900 && high > 600);
  assert.deepEqual(plateRange([{ kcal: 200, grams: 100, gramsMin: 80, gramsMax: 130 }]), { low: 160, high: 260 });
  assert.deepEqual(plateRange([]), { low: 0, high: 0 });
});
test("alimentos de todos los dias: se encuentran por el nombre en español", () => {
  for (const name of ["Leche entera", "Arroz blanco cocido", "Pechuga de pollo a la plancha", "Banana"]) assert.ok(matchCommonFoods(name).length > 0, name);
  assert.deepEqual(matchCommonFoods("de la"), []);
});

test("cambiar el dia de una comida mueve la fecha y la hora juntas", () => {
  const now = new Date(2026, 11, 28, 13, 40);
  const from = { day: "2026-12-28", eatenAt: new Date(2026, 11, 28, 13, 5).toISOString() };
  assert.equal(eatenAtFor("2026-12-28", from, now), from.eatenAt);
  assert.equal(eatenAtFor("2026-12-25", from, now), new Date(2026, 11, 25, 12).toISOString());
  assert.equal(eatenAtFor("2026-12-28", { day: "2026-12-25", eatenAt: new Date(2026, 11, 25, 12).toISOString() }, now), now.toISOString());
  assert.equal(shiftDay("2027-01-01", -1), "2026-12-31");
  assert.deepEqual(["2026-12-28", "2026-12-27", "2026-12-25"].map((day) => dayName(day, "2026-12-28")), ["Hoy", "Ayer", "Viernes 25"]);
});
