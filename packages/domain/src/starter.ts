import type { Profile } from "@musculator/contracts";
import { findExercise, isTimed } from "./catalog";

/*
 * El primer entreno, armado con el cuestionario: equipo que hay, tiempo, nivel y
 * lo que conviene cuidar. Siempre cuerpo entero; despues manda el historial.
 */

type Gear = Profile["homeGear"][number];

export interface StarterExercise {
  slug: string;
  sets: number;
  reps: number;
  /** Se hace solo con el cuerpo, aunque el ejercicio admita peso. */
  bodyweight: boolean;
}

/** Que hace falta para cada uno. Lista vacia: nada. */
const needs: Record<string, Gear[]> = {
  "back-squat": ["barra", "rack"],
  "leg-press": ["maquinas"],
  "goblet-squat": ["mancuernas"],
  lunge: [],
  "bench-press": ["barra", "banco", "rack"],
  "machine-chest-press": ["maquinas"],
  "dumbbell-bench-press": ["mancuernas", "banco"],
  "push-up": [],
  "lat-pulldown": ["poleas"],
  "machine-row": ["maquinas"],
  "dumbbell-row": ["mancuernas"],
  "barbell-row": ["barra"],
  "pull-up": ["dominadas"],
  "machine-hip-thrust": ["maquinas"],
  "romanian-deadlift": ["barra"],
  "dumbbell-romanian-deadlift": ["mancuernas"],
  "seated-leg-curl": ["maquinas"],
  "dumbbell-shoulder-press": ["mancuernas"],
  "machine-shoulder-press": ["maquinas"],
  "lateral-raise": ["mancuernas"],
  "dumbbell-curl": ["mancuernas"],
  "cable-curl": ["poleas"],
  "barbell-curl": ["barra"],
  plank: [],
  crunch: [],
};

/** De cada grupo entra el primero que se pueda hacer. El orden es el del entreno. */
const slots: { zones: Profile["priorities"]; options: string[] }[] = [
  { zones: ["piernas"], options: ["back-squat", "leg-press", "goblet-squat", "lunge"] },
  { zones: ["pecho"], options: ["bench-press", "machine-chest-press", "dumbbell-bench-press", "push-up"] },
  { zones: ["espalda"], options: ["lat-pulldown", "machine-row", "dumbbell-row", "barbell-row", "pull-up"] },
  { zones: ["gluteos"], options: ["romanian-deadlift", "machine-hip-thrust", "dumbbell-romanian-deadlift", "seated-leg-curl"] },
  { zones: ["hombros"], options: ["dumbbell-shoulder-press", "machine-shoulder-press", "lateral-raise"] },
  { zones: ["abdomen"], options: ["plank"] },
  { zones: ["brazos"], options: ["dumbbell-curl", "cable-curl", "barbell-curl"] },
  { zones: ["abdomen"], options: ["crunch"] },
];

/** Piden tecnica o fuerza previa: no van en el primer dia de alguien nuevo. */
const demanding = ["back-squat", "bench-press", "romanian-deadlift", "barbell-row", "pull-up"];

const care: Record<Profile["injuryAreas"][number], string[]> = {
  cuello: ["dumbbell-shoulder-press", "machine-shoulder-press", "back-squat", "crunch"],
  hombro: ["dumbbell-shoulder-press", "machine-shoulder-press", "lateral-raise", "bench-press", "dumbbell-bench-press", "pull-up"],
  codo: ["dumbbell-curl", "cable-curl", "barbell-curl", "pull-up"],
  muneca: ["push-up", "barbell-curl", "goblet-squat"],
  espalda_alta: ["barbell-row", "back-squat"],
  espalda_baja: ["back-squat", "goblet-squat", "romanian-deadlift", "dumbbell-romanian-deadlift", "barbell-row", "crunch"],
  cadera: ["back-squat", "lunge", "romanian-deadlift", "dumbbell-romanian-deadlift"],
  rodilla: ["back-squat", "leg-press", "goblet-squat", "lunge"],
  tobillo: ["back-squat", "lunge"],
};
const pregnancy = ["back-squat", "bench-press", "dumbbell-bench-press", "romanian-deadlift", "crunch"];

const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const vague = new Set(["barra", "maquina", "maquinas", "mancuerna", "mancuernas", "polea", "poleas", "ejercicio", "ejercicios", "pecho", "hombro", "hombros"]);

/** "Sentadillas" escrito a mano saca los que se llaman asi. */
function named(slug: string, avoid: string) {
  const name = plain(findExercise(slug)?.name ?? "");

  return (plain(avoid).match(/[a-z]{5,}/g) ?? []).some((word) => !vague.has(word) && name.includes(word.replace(/s$/, "")));
}

export function starterSession(profile: Profile): StarterExercise[] {
  const everything = profile.place === null || profile.place === "gimnasio";
  const novice = profile.experience === "principiante" || profile.trainingNow === "pausa_larga";
  const gentle = novice || (profile.conditions.length > 0 && !profile.medicalOk);
  const off = new Set([...profile.injuryAreas.flatMap((area) => care[area]), ...(gentle ? demanding : []), ...(profile.conditions.includes("embarazo") ? pregnancy : [])]);
  const can = (slug: string) => !off.has(slug) && !named(slug, profile.avoid) && (everything || needs[slug]!.every((gear) => profile.homeGear.includes(gear)));

  const minutes = profile.sessionMinutes ?? 60;
  const count = Math.min(minutes <= 30 ? 4 : minutes <= 45 ? 5 : minutes <= 60 ? 6 : 7, gentle ? 6 : 7);
  const possible = slots.flatMap((slot, order) => {
    const slug = slot.options.find(can);
    return slug ? [{ slug, order, wanted: slot.zones.some((zone) => profile.priorities.includes(zone)) }] : [];
  });

  return possible
    .sort((left, right) => Number(right.wanted) - Number(left.wanted) || left.order - right.order)
    .slice(0, count)
    .sort((left, right) => left.order - right.order)
    .map(({ slug }) => {
      const loaded = everything || profile.homeGear.includes("mancuernas");
      return {
        slug,
        sets: gentle ? 2 : 3,
        reps: isTimed(slug) ? 1 : findExercise(slug)?.isCompound ? (gentle ? 10 : 8) : 12,
        bodyweight: needs[slug]!.length === 0 && !(slug === "lunge" && loaded),
      };
    });
}
