import { findExercise } from "@musculator/domain";

/** Objeto propio de cada ejercicio. Si no hay uno exacto, manda el equipo que usa. */
const byExercise: Record<string, string> = {
  "bench-press": "banco",
  "close-grip-bench-press": "banco",
  "incline-bench-press": "inclinado",
  "back-squat": "rack",
  "front-squat": "rack",
  "overhead-press": "rack",
  "machine-fly": "pecdeck",
  "machine-reverse-fly": "pecdeck",
  "machine-chest-press": "pressmaq",
  "leg-press": "prensa",
  "leg-press-calf-raise": "prensa",
  "leg-extension": "extension",
  "lying-leg-curl": "femoral",
  "lat-pulldown": "jalon",
  "close-grip-pulldown": "triangulo",
  "seated-cable-row": "triangulo",
  "straight-arm-pulldown": "barra-corta",
  "bar-pushdown": "barra-corta",
  "cable-curl": "barra-corta",
  "rope-pushdown": "soga",
  "face-pull": "soga",
  "overhead-cable-extension": "soga",
  "cable-crunch": "soga",
  "cable-crossover": "manija",
  "low-cable-fly": "manija",
  "cable-lateral-raise": "manija",
  "pull-up": "dominadas",
  "chin-up": "dominadas",
  "hanging-leg-raise": "dominadas",
  "chest-dip": "paralelas",
  "ab-wheel": "rueda",
  treadmill: "cinta",
  "stationary-bike": "bici",
};

const byEquipment: Record<string, string> = {
  Barra: "barra",
  Mancuernas: "mancuernas",
  Smith: "smith",
  Polea: "pila",
  Máquina: "pila",
  "Peso corporal": "colchoneta",
  Saco: "saco",
  Cardio: "reloj",
};

export function gearFor(slug: string | undefined) {
  if (!slug) return "discos";
  return byExercise[slug] ?? byEquipment[findExercise(slug)?.equipment ?? ""] ?? "discos";
}

const plain = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** En orden: lo primero que coincide manda. Lo que no reconoce queda como plato. */
const foods: [RegExp, string][] = [
  [/pollo.*arroz|arroz.*pollo|chicken.*rice/, "plato"],
  [/hamburgues|burger/, "hamburguesa"],
  [/medialuna|croissant/, "medialuna"],
  [/\b(pollo|pechuga|pavo|suprema|chicken|turkey)/, "pollo"],
  [/\barroz|\brice\b/, "arroz"],
  [/\bhuevo|\begg/, "huevos"],
  [/\b(yogur|yogurt|skyr)/, "yogur"],
  [/\b(leche|milk)\b/, "leche"],
  [/\b(pan|tostada|tostadas|bread|toast)\b/, "pan"],
  [/\b(bife|carne|lomo|vacio|asado|churrasco|beef|steak|peceto|cuadril)\b/, "carne"],
  [/\bbanana/, "banana"],
  [/\b(palta|aguacate|avocado)/, "palta"],
  [/\b(manzana|apple)/, "manzana"],
  [/\b(batata|boniato|sweet potato)/, "batata"],
  [/\bkiwi/, "kiwi"],
  [/\b(limon|lemon)/, "limon"],
];

export function foodPicture(...names: string[]) {
  for (const name of names) {
    const text = plain(name);
    const found = foods.find(([pattern]) => pattern.test(text));
    if (found) return found[1];
  }
  return "plato-vacio";
}

/** Luz que acompaña a cada objeto en la cabecera de la pantalla. */
const glows: Record<string, string> = {
  discos: "#1b4a96", smith: "#1b4a96", prensa: "#1b4a96", rack: "#1b4a96", botella: "#1b4a96", cama: "#1b4a96",
  mancuernas: "#3f4c5a", soga: "#3f4c5a", jalon: "#3f4c5a", manija: "#3f4c5a", triangulo: "#3f4c5a", "barra-corta": "#3f4c5a", pila: "#3f4c5a", reloj: "#3f4c5a",
  saco: "#7a2226", manzana: "#7a2226",
  plato: "#7a4a24", pollo: "#7a4a24", carne: "#7a4a24", pan: "#7a4a24", huevos: "#7a4a24", medialuna: "#7a4a24", hamburguesa: "#7a4a24", batata: "#6a3340", trofeo: "#7a5a1c", banana: "#6d5a22", limon: "#6d5a22", kiwi: "#5f4526",
  arroz: "#35506a", yogur: "#35506a", leche: "#35506a", "plato-vacio": "#2f4a63",
};

export const glowFor = (name: string) => glows[name] ?? "#1d6a4a";

/* ------------------------------------------------------- Discos de la barra */

export const BAR_KG = 20;
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

/** Discos de cada lado para llegar al peso con una barra de 20 kg. `missing` es lo que no se puede armar. */
export function platesPerSide(total: number) {
  let side = Math.round(((total - BAR_KG) / 2) * 1000) / 1000;
  const plates: number[] = [];
  if (side < 0) return { plates, missing: 0 };
  for (const plate of PLATES) {
    while (side >= plate - 1e-6) {
      plates.push(plate);
      side = Math.round((side - plate) * 1000) / 1000;
    }
  }
  return { plates, missing: Math.round(side * 2 * 100) / 100 };
}
