import type { MealItem } from "@musculator/contracts";

type Seen = Pick<MealItem, "kcal" | "grams"> & { gramsMin?: number | undefined; gramsMax?: number | undefined };

/** Parte del error que comparten todos los alimentos del plato, como equivocar la escala. */
const SHARED = 0.3;

/**
 * Entre que calorias esta el plato. Sumar todos los minimos y todos los maximos
 * da un rango exagerado: es raro errar todo para el mismo lado.
 */
export function plateRange(items: Seen[]) {
  const spread = (gap: (item: Seen) => number) => {
    const gaps = items.map((item) => (item.grams > 0 ? (item.kcal * Math.max(gap(item), 0)) / item.grams : 0));
    const sum = gaps.reduce((total, value) => total + value, 0);

    return Math.sqrt(SHARED * sum ** 2 + (1 - SHARED) * gaps.reduce((total, value) => total + value ** 2, 0));
  };
  const kcal = items.reduce((sum, item) => sum + item.kcal, 0);

  return { low: Math.max(0, Math.round((kcal - spread((item) => item.grams - (item.gramsMin ?? item.grams))) / 10) * 10), high: Math.round((kcal + spread((item) => (item.gramsMax ?? item.grams) - item.grams)) / 10) * 10 };
}
