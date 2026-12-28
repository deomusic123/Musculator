import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { exerciseCatalog, isTimed } from "@musculator/domain";
import { commonFoods } from "../server/common-foods";
import { tutorials } from "../training/tutorials";
import { foodPicture, gearFor, mealPictures } from "./objects";

const gear = new URL("../../../public/gear/", import.meta.url);
const drawn = (name: string) => existsSync(new URL(`${name}.webp`, gear)) && existsSync(new URL(`${name}-t.webp`, gear));

test("cada alimento de la tabla tiene su dibujo", () => {
  const missing = commonFoods.map(([, name]) => [name, foodPicture(name)] as const).filter(([, picture]) => picture === "campana" || !drawn(picture));
  assert.deepEqual(missing, []);
});

test("cada ejercicio tiene su dibujo", () => {
  assert.deepEqual(exerciseCatalog.map((exercise) => [exercise.name, gearFor(exercise.slug)] as const).filter(([, picture]) => !drawn(picture)), []);
});

test("cada ejercicio tiene su ficha y su figura en movimiento", () => {
  const slugs = exerciseCatalog.map((exercise) => exercise.slug);
  assert.deepEqual(Object.keys(tutorials).sort(), [...slugs].sort());
  assert.deepEqual(slugs.filter((slug) => !existsSync(new URL(`../como/${slug}.webp`, gear))), []);
  assert.deepEqual(slugs.filter((slug) => tutorials[slug]!.steps.length !== 4 || tutorials[slug]!.mistakes.length !== 3), []);
  // Los que se miden en minutos llevan ritmo; los de repeticiones, positiva y negativa.
  assert.deepEqual(exerciseCatalog.filter((exercise) => isTimed(exercise.slug) !== (tutorials[exercise.slug]!.kind === "pace")).map((exercise) => exercise.slug), []);
});

test("nombres que se pisan", () => {
  const expected: Record<string, string> = {
    "Ananá": "anana", Banana: "banana", "Atún en aceite escurrido": "atun", "Mantequilla de maní": "mantecamani", "Chocolate con leche": "chocolateleche", "Dulce de leche": "dulcedeleche",
    "Pizza de muzzarella": "pizza", "Queso cottage light": "cottage", "Huevo frito": "huevofrito", "Huevos revueltos": "revueltos", "Huevo duro": "huevos", "Papas fritas": "fritas", "Puré de papas": "pure",
    Batata: "batata", "Pata y muslo de pollo sin piel": "muslo", "Pechuga de pollo a la plancha": "pollo", "Proteína en polvo (whey)": "whey", "Carne picada magra cocida": "picada", "Pan integral": "panintegral",
    "Arroz integral cocido": "arrozintegral", "Milanesa de pollo": "milanesa", "Eggplant, raw": "campana", "Té verde": "te", "Pollo con arroz": "plato", "Algo raro": "campana", "Leche entera": "leche",
  };
  assert.deepEqual(Object.fromEntries(Object.keys(expected).map((name) => [name, foodPicture(name)])), expected);
});

test("una comida muestra lo principal, sin el aceite", () => {
  const item = (name: string, kcal: number) => ({ name, kcal });
  assert.deepEqual(mealPictures({ name: "Almuerzo", items: [item("Aceite de oliva", 300), item("Lechuga", 10), item("Lomo de vaca", 250), item("Papa hervida", 170), item("Tomate", 20)] }), ["carne", "papa", "tomate"]);
  assert.deepEqual(mealPictures({ name: "Pollo con arroz", items: [item("Tomate", 20)] }), ["plato"]);
  assert.deepEqual(mealPictures({ name: "Cena", items: [item("Zzz", 20)] }), ["campana"]);
});

test("lo que se guarda para usar sin señal existe", () => {
  const list = JSON.parse(readFileSync(new URL("lista.json", gear), "utf8")) as string[];
  assert.deepEqual(list.filter((path) => !existsSync(new URL(path.replace("/gear/", ""), gear))), []);
});
