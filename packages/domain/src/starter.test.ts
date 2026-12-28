import assert from "node:assert/strict";
import { test } from "node:test";
import { bodyZoneSchema, conditionSchema, emptyProfile, homeGearSchema, injuryAreaSchema, placeSchema, type Profile } from "@musculator/contracts";
import { findExercise, starterSession } from "./index";

const slugs = (change: Partial<Profile>) => starterSession({ ...emptyProfile, ...change }).map((item) => item.slug);

test("primer entreno: existe y tiene al menos dos ejercicios en cualquier combinacion", () => {
  for (const place of placeSchema.options)
    for (const experience of ["principiante", "avanzado"] as const)
      for (const area of [undefined, ...injuryAreaSchema.options])
        for (const condition of [undefined, ...conditionSchema.options])
          for (const gear of [[], ...homeGearSchema.options.map((item) => [item])]) {
            const found = slugs({ place, experience, homeGear: gear, injuryAreas: area ? [area] : [], conditions: condition ? [condition] : [] });
            assert.ok(found.length >= 2, `${place} ${experience} ${area} ${condition} ${gear}: ${found}`);
            assert.equal(new Set(found).size, found.length);
            found.forEach((slug) => assert.ok(findExercise(slug), slug));
          }
});
test("primer entreno: solo usa el equipo que hay", () => {
  const home = starterSession({ ...emptyProfile, place: "casa", homeGear: ["mancuernas"] });
  home.filter((item) => !item.bodyweight).forEach((item) => assert.equal(findExercise(item.slug)!.equipment, "Mancuernas"));
  assert.ok(starterSession({ ...emptyProfile, place: "sin_equipo" }).every((item) => item.bodyweight));
});
test("primer entreno: respeta lesion, nivel, tiempo, prioridad y lo que evita", () => {
  assert.ok(!slugs({ injuryAreas: ["rodilla"] }).some((slug) => ["back-squat", "leg-press", "goblet-squat", "lunge"].includes(slug)));
  assert.ok(slugs({}).includes("back-squat")); assert.ok(!slugs({ experience: "principiante" }).includes("back-squat"));
  assert.ok(!slugs({ avoid: "No me gustan las Sentadillas" }).some((slug) => findExercise(slug)!.name.includes("entadilla")));
  assert.equal(slugs({ sessionMinutes: 30 }).length, 4);
  for (const zone of bodyZoneSchema.options) assert.equal(slugs({ sessionMinutes: 30, priorities: [zone] }).length, 4);
  assert.ok(slugs({ sessionMinutes: 30, priorities: ["brazos"] }).includes("dumbbell-curl"));
});
