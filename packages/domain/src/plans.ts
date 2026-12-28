import type { MuscleGroupSlug, Profile, WorkoutRecord } from "@musculator/contracts";
import { findExercise, isTimed } from "./catalog";
import { needsCaution, planMinutes } from "./method";
import { careFor, demanding, named } from "./starter";

/*
 * Planes para elegir. Criterio, segun revisiones hasta 2026:
 * - Musculo: 10 o mas series por semana en lo que el plan prioriza; con 4 ya se progresa.
 * - Lo que se quiere mejorar en fuerza va primero en la sesion.
 * - Repartir la semana de una u otra forma da lo mismo si las series son las mismas:
 *   por eso hay muchas divisiones y se elige por dias, tiempo y gusto.
 * - Las biseries de musculos opuestos ahorran tiempo sin perder resultado.
 * Las pruebas controlan series, tiempo y equipo de cada uno.
 */

/** "pesada": primera serie fuerte y las demas 10% abajo. "junto": biserie con el que sigue. */
type Row = [slug: string, sets: number, reps: number, how?: "pesada" | "junto"];

export interface PlanDay {
  name: string;
  /** Dia de fuerza: los basicos van a 4 a 6 repeticiones. */
  strength?: boolean;
  rows: Row[];
}

export type PlanFocus = "tiempo" | "empezar" | "musculo" | "fuerza" | "pierna" | "torso" | "casa";
export const planFocusLabel: Record<PlanFocus, string> = { tiempo: "Poco tiempo", empezar: "Para empezar", musculo: "Músculo", fuerza: "Fuerza", pierna: "Pierna y glúteo", torso: "Torso", casa: "En casa" };

export interface Plan {
  id: string;
  name: string;
  focus: PlanFocus[];
  level: Profile["experience"];
  /** Entrenos por semana. Puede ser mas que los dias distintos: A y B se alternan. */
  perWeek: number;
  place: "gimnasio" | "mancuernas" | "nada";
  about: string;
  forWho: string;
  days: PlanDay[];
}

export const plans: Plan[] = [
  {
    id: "cuerpo-entero-3",
    name: "Cuerpo entero, 3 días",
    focus: ["empezar", "musculo"],
    level: "principiante",
    perWeek: 3,
    place: "gimnasio",
    about: "Todo el cuerpo en cada entreno, con máquinas y movimientos fáciles de aprender. Tres sesiones distintas que rotan.",
    forWho: "Tus primeros meses, o si querés algo simple que funcione.",
    days: [
      { name: "Cuerpo entero A", rows: [["leg-press", 3, 10], ["machine-chest-press", 3, 10], ["lat-pulldown", 3, 10], ["seated-leg-curl", 3, 12], ["lateral-raise", 2, 12], ["plank", 2, 1]] },
      { name: "Cuerpo entero B", rows: [["goblet-squat", 3, 10], ["machine-row", 3, 10], ["machine-shoulder-press", 3, 10], ["machine-hip-thrust", 3, 10], ["cable-curl", 2, 12], ["rope-pushdown", 2, 12]] },
      { name: "Cuerpo entero C", rows: [["dumbbell-romanian-deadlift", 3, 10], ["dumbbell-bench-press", 3, 10], ["seated-cable-row", 3, 10], ["leg-extension", 3, 12], ["standing-calf-raise", 3, 12], ["cable-crunch", 2, 12]] },
    ],
  },
  {
    id: "cuerpo-entero-2",
    name: "Cuerpo entero, 2 días",
    focus: ["tiempo", "empezar"],
    level: "principiante",
    perWeek: 2,
    place: "gimnasio",
    about: "Lo mínimo que rinde: dos entrenos de cuerpo entero que tocan todo dos veces por semana.",
    forWho: "Si solo podés ir dos veces, o hacés otro deporte el resto de la semana.",
    days: [
      { name: "Cuerpo entero A", rows: [["leg-press", 3, 8], ["dumbbell-bench-press", 3, 8], ["lat-pulldown", 3, 10], ["seated-leg-curl", 3, 10], ["lateral-raise", 2, 12, "junto"], ["cable-curl", 2, 12], ["plank", 2, 1]] },
      { name: "Cuerpo entero B", rows: [["dumbbell-romanian-deadlift", 3, 8], ["seated-cable-row", 3, 8], ["machine-shoulder-press", 3, 10], ["leg-extension", 3, 12], ["machine-chest-press", 2, 10], ["standing-calf-raise", 3, 12, "junto"], ["rope-pushdown", 3, 12]] },
    ],
  },
  {
    id: "express-30",
    name: "30 minutos",
    focus: ["tiempo", "musculo"],
    level: "principiante",
    perWeek: 3,
    place: "gimnasio",
    about: "Dos ejercicios de músculos opuestos por turno: mientras uno descansa, trabaja el otro. Misma cantidad de series en mucho menos tiempo.",
    forWho: "Agenda apretada. Cansa más por minuto que un entreno común.",
    days: [
      { name: "Express A", rows: [["machine-chest-press", 3, 8, "junto"], ["machine-row", 3, 8], ["leg-press", 3, 10, "junto"], ["seated-leg-curl", 3, 10]] },
      { name: "Express B", rows: [["dumbbell-romanian-deadlift", 3, 8, "junto"], ["machine-shoulder-press", 3, 8], ["leg-extension", 3, 12, "junto"], ["lat-pulldown", 3, 10]] },
      { name: "Express C", rows: [["goblet-squat", 3, 10, "junto"], ["seated-cable-row", 3, 10], ["dumbbell-bench-press", 3, 10, "junto"], ["dumbbell-curl", 3, 12]] },
    ],
  },
  {
    id: "volver-a-moverte",
    name: "Volver a moverte",
    focus: ["empezar", "tiempo"],
    level: "principiante",
    perWeek: 2,
    place: "gimnasio",
    about: "Pocas series, máquinas con apoyo y pesos cómodos. Suma algo de bici para el corazón.",
    forWho: "Después de una pausa larga, o si arrancás de grande. Con algún problema de salud, primero el visto bueno del médico.",
    days: [
      { name: "Vuelta A", rows: [["stationary-bike", 1, 8], ["horizontal-leg-press", 2, 12], ["machine-chest-press", 2, 12], ["machine-row", 2, 12], ["seated-leg-curl", 2, 12], ["seated-calf-raise", 2, 12]] },
      { name: "Vuelta B", rows: [["stationary-bike", 1, 8], ["leg-extension", 2, 12], ["machine-hip-thrust", 2, 12], ["lat-pulldown", 2, 12], ["machine-incline-press", 2, 12], ["lying-leg-curl", 2, 12]] },
    ],
  },
  {
    id: "solo-maquinas",
    name: "Solo máquinas, 3 días",
    focus: ["empezar", "musculo"],
    level: "principiante",
    perWeek: 3,
    place: "gimnasio",
    about: "Nada de barra libre: fácil de aprender y de llevar cerca del límite sin que nadie te cuide.",
    forWho: "Si entrenás solo o la barra te da desconfianza. Para ganar músculo rinde parecido al peso libre.",
    days: [
      { name: "Máquinas: empuje y pierna", rows: [["leg-press", 3, 10], ["machine-chest-press", 3, 10], ["machine-shoulder-press", 3, 10], ["leg-extension", 3, 12], ["machine-triceps-extension", 3, 12], ["machine-crunch", 2, 12]] },
      { name: "Máquinas: espalda y femoral", rows: [["machine-pulldown", 3, 10], ["machine-row", 3, 10], ["seated-leg-curl", 3, 10], ["machine-hip-thrust", 3, 10], ["machine-preacher-curl", 3, 12], ["standing-calf-raise", 3, 12]] },
      { name: "Máquinas: completo", rows: [["hack-squat", 3, 8], ["machine-incline-press", 3, 10], ["chest-supported-row", 3, 10], ["machine-lateral-raise", 3, 12], ["machine-reverse-fly", 3, 12], ["lying-leg-curl", 3, 12]] },
    ],
  },
  {
    id: "torso-pierna-4",
    name: "Torso y pierna, 4 días",
    focus: ["musculo"],
    level: "intermedio",
    perWeek: 4,
    place: "gimnasio",
    about: "El clásico upper/lower: dos días de torso y dos de pierna. Cada músculo se trabaja dos veces por semana.",
    forWho: "Ya entrenás hace unos meses y podés ir cuatro días. Si dudás entre varios, empezá por este.",
    days: [
      { name: "Torso A", rows: [["bench-press", 3, 6, "pesada"], ["lat-pulldown", 3, 8], ["dumbbell-shoulder-press", 3, 8], ["seated-cable-row", 3, 10], ["lateral-raise", 4, 12], ["cable-curl", 3, 12, "junto"], ["rope-pushdown", 3, 12]] },
      { name: "Pierna A", rows: [["back-squat", 3, 6, "pesada"], ["dumbbell-romanian-deadlift", 3, 8], ["leg-extension", 3, 12], ["seated-leg-curl", 3, 10], ["standing-calf-raise", 4, 10], ["cable-crunch", 3, 12]] },
      { name: "Torso B", rows: [["incline-dumbbell-press", 4, 8], ["chest-supported-row", 3, 8], ["machine-fly", 3, 12], ["close-grip-pulldown", 3, 10], ["machine-reverse-fly", 3, 12], ["cable-lateral-raise", 4, 12], ["overhead-cable-extension", 2, 12]] },
      { name: "Pierna B", rows: [["romanian-deadlift", 3, 6, "pesada"], ["leg-press", 3, 10], ["bulgarian-split-squat", 2, 10], ["lying-leg-curl", 3, 12], ["seated-calf-raise", 4, 12], ["plank", 2, 1]] },
    ],
  },
  {
    id: "ppl-3",
    name: "Empuje, tracción y pierna, 3 días",
    focus: ["musculo"],
    level: "intermedio",
    perWeek: 3,
    place: "gimnasio",
    about: "El PPL en versión corta: un día para empujar, uno para tirar y uno de pierna. Sesiones más largas porque cada músculo tiene su día.",
    forWho: "Te gusta concentrarte en una zona por día y vas tres veces.",
    days: [
      { name: "Empuje", rows: [["bench-press", 4, 6, "pesada"], ["incline-dumbbell-press", 3, 8], ["machine-shoulder-press", 3, 10], ["machine-fly", 3, 12], ["lateral-raise", 5, 12], ["overhead-cable-extension", 3, 12]] },
      { name: "Tracción", rows: [["lat-pulldown", 4, 8], ["chest-supported-row", 4, 8], ["dumbbell-row", 3, 10], ["machine-reverse-fly", 4, 12], ["dumbbell-curl", 3, 10], ["hammer-curl", 2, 12]] },
      { name: "Pierna", rows: [["back-squat", 4, 6, "pesada"], ["dumbbell-romanian-deadlift", 4, 8], ["leg-extension", 4, 12], ["seated-leg-curl", 4, 10], ["standing-calf-raise", 4, 12]] },
    ],
  },
  {
    id: "ppl-6",
    name: "Empuje, tracción y pierna, 6 días",
    focus: ["musculo"],
    level: "avanzado",
    perWeek: 6,
    place: "gimnasio",
    about: "El PPL completo: dos vueltas por semana con ejercicios distintos, para sumar muchas series en sesiones medianas.",
    forWho: "Años entrenando, buen descanso y seis días de verdad disponibles. Si faltás seguido, elegí uno de cuatro.",
    days: [
      { name: "Empuje A", rows: [["bench-press", 3, 6, "pesada"], ["incline-dumbbell-press", 3, 8], ["machine-shoulder-press", 3, 10], ["lateral-raise", 3, 12], ["rope-pushdown", 3, 12]] },
      { name: "Tracción A", rows: [["barbell-row", 3, 6, "pesada"], ["lat-pulldown", 3, 8], ["machine-reverse-fly", 3, 12], ["cable-curl", 3, 10], ["cable-crunch", 3, 12]] },
      { name: "Pierna A", rows: [["back-squat", 3, 6, "pesada"], ["leg-extension", 3, 12], ["seated-leg-curl", 4, 10], ["standing-calf-raise", 4, 10]] },
      { name: "Empuje B", rows: [["dumbbell-shoulder-press", 3, 8], ["machine-incline-press", 3, 8], ["machine-fly", 3, 12], ["cable-lateral-raise", 3, 12], ["overhead-cable-extension", 3, 12]] },
      { name: "Tracción B", rows: [["close-grip-pulldown", 3, 8], ["chest-supported-row", 3, 10], ["face-pull", 3, 12], ["incline-dumbbell-curl", 3, 10], ["plank", 2, 1]] },
      { name: "Pierna B", rows: [["romanian-deadlift", 3, 6, "pesada"], ["leg-press", 4, 10], ["hip-thrust", 3, 8], ["lying-leg-curl", 3, 12], ["seated-calf-raise", 4, 12]] },
    ],
  },
  {
    id: "cinco-dias",
    name: "Cinco días completos",
    focus: ["musculo"],
    level: "intermedio",
    perWeek: 5,
    place: "gimnasio",
    about: "Empuje, tracción, cuádriceps, torso y femoral. Cada día un ejercicio pesado y ningún músculo queda abajo de 10 series.",
    forWho: "Vas de lunes a viernes y querés repartir bien la pierna en dos días.",
    days: [
      { name: "Empuje", rows: [["incline-bench-press", 3, 6, "pesada"], ["dumbbell-bench-press", 3, 8], ["machine-shoulder-press", 4, 10], ["lateral-raise", 4, 12], ["overhead-cable-extension", 3, 12], ["plank", 2, 1]] },
      { name: "Tracción", rows: [["barbell-row", 3, 6, "pesada"], ["lat-pulldown", 4, 8], ["dumbbell-row", 3, 10], ["machine-reverse-fly", 4, 12], ["incline-dumbbell-curl", 3, 10]] },
      { name: "Cuádriceps", rows: [["back-squat", 3, 6, "pesada"], ["bulgarian-split-squat", 3, 8], ["leg-extension", 3, 12], ["seated-leg-curl", 3, 10], ["standing-calf-raise", 5, 10]] },
      { name: "Torso", rows: [["smith-incline-press", 3, 6, "pesada"], ["seated-cable-row", 3, 8], ["machine-fly", 3, 12], ["close-grip-pulldown", 3, 8], ["cable-lateral-raise", 4, 12], ["cable-curl", 2, 12, "junto"], ["rope-pushdown", 2, 12]] },
      { name: "Femoral y glúteo", rows: [["deadlift", 3, 6, "pesada"], ["hip-thrust", 4, 8], ["leg-press", 3, 10], ["lying-leg-curl", 3, 12], ["seated-calf-raise", 5, 12], ["cable-crunch", 3, 12]] },
    ],
  },
  {
    id: "un-musculo-por-dia",
    name: "Un músculo por día, 5 días",
    focus: ["musculo"],
    level: "intermedio",
    perWeek: 5,
    place: "gimnasio",
    about: "La división de siempre: pecho, espalda, pierna, hombros y brazos. Con las mismas series rinde parecido a las otras, pero si faltás un día ese músculo se queda sin entrenar.",
    forWho: "Disfrutás salir con una zona bien trabajada y no faltás.",
    days: [
      { name: "Pecho", rows: [["bench-press", 4, 6, "pesada"], ["incline-dumbbell-press", 4, 8], ["machine-fly", 3, 12], ["low-cable-fly", 3, 12], ["cable-crunch", 3, 12]] },
      { name: "Espalda", rows: [["deadlift", 3, 6, "pesada"], ["lat-pulldown", 4, 8], ["chest-supported-row", 4, 8], ["seated-cable-row", 3, 10]] },
      { name: "Pierna", rows: [["back-squat", 4, 6, "pesada"], ["dumbbell-romanian-deadlift", 4, 8], ["leg-press", 3, 10], ["leg-extension", 3, 12], ["seated-leg-curl", 4, 10], ["standing-calf-raise", 5, 12]] },
      { name: "Hombros", rows: [["dumbbell-shoulder-press", 4, 8], ["lateral-raise", 4, 12], ["machine-reverse-fly", 4, 12], ["cable-lateral-raise", 3, 12], ["seated-calf-raise", 5, 12]] },
      { name: "Brazos", rows: [["close-grip-bench-press", 3, 8], ["barbell-curl", 3, 8], ["overhead-cable-extension", 3, 12, "junto"], ["incline-dumbbell-curl", 3, 10], ["rope-pushdown", 3, 12, "junto"], ["hammer-curl", 3, 12]] },
    ],
  },
  {
    id: "pecho-espalda-6",
    name: "Pecho y espalda, hombros y brazos, pierna",
    focus: ["musculo", "torso"],
    level: "avanzado",
    perWeek: 6,
    place: "gimnasio",
    about: "División de culturismo clásico en tres días que se repiten. Junta músculos opuestos para que uno descanse mientras trabaja el otro.",
    forWho: "Experiencia, seis días y ganas de mucho torso.",
    days: [
      { name: "Pecho y espalda", rows: [["bench-press", 3, 6, "pesada"], ["incline-dumbbell-press", 3, 8, "junto"], ["chest-supported-row", 3, 8], ["machine-fly", 3, 12, "junto"], ["lat-pulldown", 3, 10]] },
      { name: "Hombros y brazos", rows: [["dumbbell-shoulder-press", 3, 8], ["lateral-raise", 4, 12, "junto"], ["machine-reverse-fly", 4, 12], ["cable-curl", 3, 10, "junto"], ["overhead-cable-extension", 3, 10]] },
      { name: "Pierna", rows: [["back-squat", 3, 6, "pesada"], ["dumbbell-romanian-deadlift", 3, 8], ["leg-extension", 3, 12, "junto"], ["seated-leg-curl", 3, 12], ["standing-calf-raise", 5, 10], ["cable-crunch", 2, 12]] },
    ],
  },
  {
    id: "fuerza-3",
    name: "Fuerza, 3 días",
    focus: ["fuerza"],
    level: "intermedio",
    perWeek: 3,
    place: "gimnasio",
    about: "Series de 5 en sentadilla, press y tirones, con dos sesiones que se alternan. Pocos ejercicios, bien pesados y con descansos largos.",
    forWho: "Querés levantar más en los básicos y ya tenés la técnica.",
    days: [
      { name: "Fuerza A", strength: true, rows: [["back-squat", 4, 5], ["bench-press", 4, 5], ["barbell-row", 4, 5], ["plank", 3, 1]] },
      { name: "Fuerza B", strength: true, rows: [["deadlift", 3, 5], ["overhead-press", 4, 5], ["close-grip-pulldown", 4, 6], ["leg-press", 3, 6], ["cable-crunch", 3, 12]] },
    ],
  },
  {
    id: "fuerza-4",
    name: "Fuerza, 4 días",
    focus: ["fuerza"],
    level: "avanzado",
    perWeek: 4,
    place: "gimnasio",
    about: "Un levantamiento por día: sentadilla, press de banca, peso muerto y press militar. Después, accesorios para lo que los sostiene.",
    forWho: "Tenés marcas y querés subirlas sin pasar horas en el gimnasio.",
    days: [
      { name: "Sentadilla", strength: true, rows: [["back-squat", 5, 5, "pesada"], ["leg-press", 3, 6], ["seated-leg-curl", 3, 10], ["cable-crunch", 3, 12]] },
      { name: "Press de banca", strength: true, rows: [["bench-press", 5, 5, "pesada"], ["chest-supported-row", 4, 6], ["dumbbell-bench-press", 3, 6], ["overhead-cable-extension", 3, 12]] },
      { name: "Peso muerto", strength: true, rows: [["deadlift", 4, 5, "pesada"], ["bulgarian-split-squat", 3, 6], ["lying-leg-curl", 3, 10], ["standing-calf-raise", 4, 10], ["plank", 3, 1]] },
      { name: "Press militar", strength: true, rows: [["overhead-press", 5, 5, "pesada"], ["lat-pulldown", 4, 6], ["incline-dumbbell-press", 3, 6], ["face-pull", 3, 12], ["cable-curl", 3, 12]] },
    ],
  },
  {
    id: "fuerza-musculo-4",
    name: "Fuerza y músculo, 4 días",
    focus: ["fuerza", "musculo"],
    level: "intermedio",
    perWeek: 4,
    place: "gimnasio",
    about: "Dos días pesados y dos con más repeticiones, uno de cada para torso y pierna.",
    forWho: "Querés las dos cosas y no elegir.",
    days: [
      { name: "Torso pesado", strength: true, rows: [["bench-press", 4, 5], ["barbell-row", 4, 5], ["overhead-press", 3, 5], ["close-grip-pulldown", 3, 6], ["cable-curl", 2, 10, "junto"], ["rope-pushdown", 2, 10]] },
      { name: "Pierna pesada", strength: true, rows: [["back-squat", 4, 5], ["romanian-deadlift", 3, 5], ["seated-leg-curl", 3, 10], ["standing-calf-raise", 4, 10], ["plank", 3, 1]] },
      { name: "Torso volumen", rows: [["incline-dumbbell-press", 3, 10], ["seated-cable-row", 3, 10], ["machine-fly", 3, 12], ["lat-pulldown", 3, 10], ["lateral-raise", 5, 12], ["machine-reverse-fly", 3, 12], ["overhead-cable-extension", 2, 12]] },
      { name: "Pierna volumen", rows: [["leg-press", 4, 10], ["hip-thrust", 3, 10], ["leg-extension", 3, 12], ["lying-leg-curl", 3, 12], ["seated-calf-raise", 4, 12]] },
    ],
  },
  {
    id: "pierna-gluteo-4",
    name: "Enfoque pierna y glúteo, 4 días",
    focus: ["pierna"],
    level: "intermedio",
    perWeek: 4,
    place: "gimnasio",
    about: "Tres días de tren inferior, con foco distinto cada uno, y uno de torso para mantener el resto.",
    forWho: "Tu prioridad es glúteo, femoral y cuádriceps.",
    days: [
      { name: "Glúteo", rows: [["hip-thrust", 4, 6, "pesada"], ["bulgarian-split-squat", 3, 8], ["dumbbell-romanian-deadlift", 3, 10], ["cable-kickback", 2, 12], ["hip-abduction", 3, 12]] },
      { name: "Torso completo", rows: [["dumbbell-bench-press", 3, 8], ["lat-pulldown", 3, 8], ["dumbbell-shoulder-press", 3, 10], ["seated-cable-row", 3, 10], ["lateral-raise", 3, 12, "junto"], ["cable-curl", 3, 12], ["rope-pushdown", 2, 12]] },
      { name: "Cuádriceps", rows: [["back-squat", 4, 6, "pesada"], ["leg-press", 3, 10], ["leg-extension", 3, 12], ["standing-calf-raise", 4, 10], ["cable-crunch", 3, 12]] },
      { name: "Femoral y glúteo", rows: [["romanian-deadlift", 3, 6, "pesada"], ["machine-hip-thrust", 3, 10], ["seated-leg-curl", 4, 10], ["machine-row", 2, 10], ["machine-chest-press", 2, 10], ["seated-calf-raise", 4, 12]] },
    ],
  },
  {
    id: "torso-4",
    name: "Enfoque torso, 4 días",
    focus: ["torso"],
    level: "intermedio",
    perWeek: 4,
    place: "gimnasio",
    about: "Tres días para pecho, espalda, hombros y brazos, y uno de pierna bien completo para no descuidarla.",
    forWho: "Tus piernas ya responden, o las trabajás con otro deporte, y querés crecer arriba.",
    days: [
      { name: "Pecho y espalda", rows: [["bench-press", 4, 6, "pesada"], ["lat-pulldown", 4, 8], ["incline-dumbbell-press", 3, 8], ["chest-supported-row", 3, 10], ["machine-fly", 2, 12]] },
      { name: "Pierna completa", rows: [["back-squat", 4, 6, "pesada"], ["dumbbell-romanian-deadlift", 3, 8], ["leg-extension", 3, 12], ["seated-leg-curl", 3, 10], ["standing-calf-raise", 4, 10]] },
      { name: "Hombros y brazos", rows: [["dumbbell-shoulder-press", 3, 8], ["lateral-raise", 5, 12], ["machine-reverse-fly", 3, 12], ["cable-curl", 3, 10, "junto"], ["overhead-cable-extension", 3, 12], ["cable-crunch", 3, 12]] },
      { name: "Torso completo", rows: [["machine-incline-press", 3, 8], ["seated-cable-row", 4, 8], ["cable-crossover", 3, 12], ["close-grip-pulldown", 3, 10], ["cable-lateral-raise", 4, 12], ["hammer-curl", 3, 12, "junto"], ["rope-pushdown", 3, 12]] },
    ],
  },
  {
    id: "hombros-brazos-4",
    name: "Enfoque hombros y brazos, 4 días",
    focus: ["torso"],
    level: "intermedio",
    perWeek: 4,
    place: "gimnasio",
    about: "Más series donde suelen faltar, repartidas en tres días, y lo justo del resto para no perder.",
    forWho: "Hombros y brazos se te quedaron atrás. Hacelo dos o tres meses y volvé a un plan parejo.",
    days: [
      { name: "Hombros y tríceps", rows: [["dumbbell-shoulder-press", 4, 8], ["lateral-raise", 4, 12], ["dumbbell-bench-press", 3, 8], ["overhead-cable-extension", 3, 10], ["rope-pushdown", 3, 12]] },
      { name: "Pierna completa", rows: [["leg-press", 4, 8], ["dumbbell-romanian-deadlift", 3, 8], ["leg-extension", 3, 12], ["seated-leg-curl", 3, 10], ["standing-calf-raise", 4, 12]] },
      { name: "Espalda y bíceps", rows: [["lat-pulldown", 3, 8], ["chest-supported-row", 3, 8], ["machine-reverse-fly", 4, 12], ["incline-dumbbell-curl", 3, 10], ["hammer-curl", 3, 12]] },
      { name: "Hombros y brazos", rows: [["machine-shoulder-press", 3, 10], ["cable-lateral-raise", 4, 12], ["machine-chest-press", 3, 10], ["face-pull", 3, 12], ["cable-curl", 3, 10, "junto"], ["skull-crusher", 3, 10]] },
    ],
  },
  {
    id: "fuerza-cardio-4",
    name: "Pesas y cardio, 4 días",
    focus: ["musculo"],
    level: "principiante",
    perWeek: 4,
    place: "gimnasio",
    about: "Dos entrenos de cuerpo entero y dos con cardio al final. Para bajar grasa manda la comida; las pesas cuidan el músculo.",
    forWho: "Buscás bajar grasa o mejorar el aire sin dejar la fuerza.",
    days: [
      { name: "Pesas A", rows: [["leg-press", 3, 10], ["dumbbell-bench-press", 3, 10], ["lat-pulldown", 3, 10], ["seated-leg-curl", 3, 12], ["lateral-raise", 2, 12, "junto"], ["cable-curl", 2, 12]] },
      { name: "Cardio y torso", rows: [["machine-chest-press", 2, 10, "junto"], ["machine-row", 2, 10], ["cable-crunch", 3, 12], ["stationary-bike", 1, 25]] },
      { name: "Pesas B", rows: [["dumbbell-romanian-deadlift", 3, 10], ["seated-cable-row", 3, 10], ["machine-shoulder-press", 3, 10], ["leg-extension", 3, 12], ["standing-calf-raise", 3, 12, "junto"], ["rope-pushdown", 3, 12]] },
      { name: "Cardio y pierna", rows: [["goblet-squat", 3, 10], ["machine-hip-thrust", 3, 10], ["plank", 2, 1], ["treadmill", 1, 25]] },
    ],
  },
  {
    id: "casa-mancuernas",
    name: "En casa con mancuernas, 3 días",
    focus: ["casa", "empezar", "musculo"],
    level: "principiante",
    perWeek: 3,
    place: "mancuernas",
    about: "Todo el cuerpo con un par de mancuernas y el piso. Si tenés banco, mejor, pero no hace falta.",
    forWho: "Entrenás en casa. Cuando el peso te quede corto, bajá más lento y acercate más al límite.",
    days: [
      { name: "Casa A", rows: [["goblet-squat", 4, 12], ["push-up", 4, 10], ["dumbbell-row", 4, 10], ["lateral-raise", 3, 12, "junto"], ["dumbbell-curl", 3, 12], ["plank", 2, 1]] },
      { name: "Casa B", rows: [["dumbbell-romanian-deadlift", 4, 10], ["dumbbell-shoulder-press", 3, 10], ["dumbbell-row", 3, 12], ["lunge", 3, 10], ["dumbbell-overhead-extension", 3, 12], ["crunch", 3, 15]] },
      { name: "Casa C", rows: [["bulgarian-split-squat", 3, 10], ["push-up", 4, 10], ["dumbbell-romanian-deadlift", 4, 12], ["reverse-fly", 3, 12], ["lateral-raise", 3, 12, "junto"], ["hammer-curl", 3, 12]] },
    ],
  },
  {
    id: "sin-equipo",
    name: "Sin equipo, 3 días",
    focus: ["casa", "tiempo", "empezar"],
    level: "principiante",
    perWeek: 3,
    place: "nada",
    about: "Solo tu cuerpo, una silla firme y poco más de media hora. Las series van cerca del límite, porque el peso no cambia.",
    forWho: "Viajes, o para empezar hoy. La espalda queda corta: si conseguís una barra o mancuernas, sumá un remo.",
    days: [
      { name: "Sin equipo A", rows: [["push-up", 3, 10, "junto"], ["lunge", 3, 12], ["crunch", 3, 15], ["plank", 2, 1]] },
      { name: "Sin equipo B", rows: [["bulgarian-split-squat", 3, 12, "junto"], ["push-up", 3, 10], ["step-up", 2, 12], ["plank", 2, 1]] },
      { name: "Sin equipo C", rows: [["step-up", 3, 12, "junto"], ["push-up", 3, 10], ["lunge", 2, 12], ["crunch", 3, 15]] },
    ],
  },
];

const byId = new Map(plans.map((plan) => [plan.id, plan]));
export const findPlan = (id: string | undefined) => (id ? byId.get(id) : undefined);

/* ------------------------------------------------------------- Adaptacion */

/** Ejercicios que se reemplazan entre si, del que mas conviene al ultimo recurso. */
const families: string[][] = [
  ["incline-bench-press", "smith-incline-press", "incline-dumbbell-press", "machine-incline-press", "low-cable-fly", "push-up"],
  ["bench-press", "dumbbell-bench-press", "machine-chest-press", "smith-bench-press", "push-up"],
  ["machine-fly", "cable-crossover", "low-cable-fly", "dumbbell-fly", "push-up"],
  ["barbell-row", "seated-cable-row", "chest-supported-row", "machine-row", "dumbbell-row"],
  ["lat-pulldown", "close-grip-pulldown", "machine-pulldown", "pull-up", "chin-up", "dumbbell-row"],
  ["straight-arm-pulldown", "machine-pullover", "lat-pulldown", "dumbbell-row"],
  ["overhead-press", "dumbbell-shoulder-press", "machine-shoulder-press", "smith-shoulder-press"],
  ["lateral-raise", "cable-lateral-raise", "machine-lateral-raise"],
  ["machine-reverse-fly", "face-pull", "reverse-fly"],
  ["back-squat", "leg-press", "hack-squat", "horizontal-leg-press", "goblet-squat", "bulgarian-split-squat", "lunge"],
  ["leg-extension", "step-up", "lunge"],
  ["bulgarian-split-squat", "lunge", "step-up", "leg-press"],
  ["deadlift", "romanian-deadlift", "dumbbell-romanian-deadlift", "seated-leg-curl", "lying-leg-curl"],
  ["seated-leg-curl", "lying-leg-curl", "standing-leg-curl", "dumbbell-romanian-deadlift"],
  ["hip-thrust", "machine-hip-thrust", "machine-glute-kickback", "cable-kickback", "hip-abduction", "step-up"],
  ["standing-calf-raise", "seated-calf-raise", "leg-press-calf-raise"],
  ["cable-curl", "dumbbell-curl", "barbell-curl", "incline-dumbbell-curl", "machine-preacher-curl", "hammer-curl"],
  ["rope-pushdown", "bar-pushdown", "overhead-cable-extension", "machine-triceps-extension", "skull-crusher", "dumbbell-overhead-extension"],
  ["cable-crunch", "machine-crunch", "crunch", "plank"],
  ["treadmill", "stationary-bike", "elliptical", "rowing-machine", "stair-climber"],
];

type Gear = Profile["homeGear"][number];
const bench = new Set(["bench-press", "incline-bench-press", "close-grip-bench-press", "dumbbell-bench-press", "incline-dumbbell-press", "dumbbell-fly", "skull-crusher", "incline-dumbbell-curl", "hip-thrust", "preacher-curl"]);
const rack = new Set(["bench-press", "incline-bench-press", "close-grip-bench-press", "back-squat", "front-squat"]);
/** Se hacen igual sin pesas, con mas repeticiones. */
const alsoBare = new Set(["lunge", "step-up", "bulgarian-split-squat"]);
const byEquipment: Record<string, Gear[]> = { Barra: ["barra"], Mancuernas: ["mancuernas"], Máquina: ["maquinas"], Smith: ["maquinas"], Polea: ["poleas"], Cardio: ["cardio"], Saco: ["maquinas"] };

function gearNeeded(slug: string): Gear[] {
  if (alsoBare.has(slug)) return [];
  if (["pull-up", "chin-up", "hanging-leg-raise"].includes(slug)) return ["dominadas"];
  if (["chest-dip", "back-extension", "ab-wheel"].includes(slug)) return ["maquinas"];

  return [...(byEquipment[findExercise(slug)?.equipment ?? ""] ?? []), ...(bench.has(slug) ? (["banco"] as const) : []), ...(rack.has(slug) ? (["rack"] as const) : [])];
}

/** Ese ejercicio se puede hacer con lo que hay. */
export function hasGear(slug: string, profile: Profile) {
  return profile.place === null || profile.place === "gimnasio" || gearNeeded(slug).every((gear) => profile.homeGear.includes(gear));
}

export interface PlannedRow {
  slug: string;
  sets: number;
  reps: number;
  heavy: boolean;
  pair: boolean;
  /** El ejercicio original, si hubo que cambiarlo. */
  instead?: string;
}

/** El dia del plan con el equipo, las molestias y el nivel de la persona. Lo que no tiene reemplazo se saca. */
export function planDayFor(plan: Plan, index: number, profile: Profile): PlannedRow[] {
  const day = plan.days[index % plan.days.length]!;
  const gentle = needsCaution(profile);
  const off = careFor(profile);
  // El plan para principiantes ya viene con ejercicios accesibles.
  if (gentle && (plan.level !== "principiante" || (profile.conditions.length > 0 && !profile.medicalOk))) demanding.forEach((slug) => off.add(slug));
  const can = (slug: string) => hasGear(slug, profile) && !off.has(slug) && !named(slug, profile.avoid);
  const used = new Set(day.rows.map(([slug]) => slug).filter(can));

  const rows = day.rows.map(([slug, sets, reps, how]): PlannedRow | null => {
    const count = gentle ? Math.min(sets, 3) : sets;
    const row = { sets: count, reps, heavy: how === "pesada", pair: how === "junto" };
    if (can(slug)) return { slug, ...row };
    // Primero la familia que encabeza: es la que mejor lo reemplaza.
    const options = [...families].sort((left, right) => Number(right[0] === slug) - Number(left[0] === slug)).filter((family) => family.includes(slug)).flat();
    const next = options.find((option) => can(option) && !used.has(option));
    if (!next) return null;
    used.add(next);
    const target = isTimed(next) === isTimed(slug) ? reps : isTimed(next) ? 1 : 12;

    return { ...row, slug: next, reps: target, heavy: row.heavy && Boolean(findExercise(next)?.isCompound), instead: slug };
  });

  // Una biserie sin pareja vuelve a ser una serie comun.
  return rows.flatMap((row, position) => (row ? [{ ...row, pair: row.pair && Boolean(rows[position + 1]) }] : []));
}

/* ---------------------------------------------------------- Seguimiento */

/** El dia que toca: el que sigue al ultimo entreno hecho con este plan desde que se eligio. */
export function nextPlanDay(plan: Plan, startedAt: string, workouts: WorkoutRecord[]) {
  const last = workouts.filter((record) => record.plan?.id === plan.id && record.startedAt >= startedAt).sort((left, right) => right.startedAt.localeCompare(left.startedAt))[0];

  return last?.plan ? (last.plan.day + 1) % plan.days.length : 0;
}

/** Series por semana de cada musculo: 1 para el principal y media para los que ayudan. */
export function planWeek(plan: Plan, profile?: Profile) {
  const totals = new Map<MuscleGroupSlug, number>();
  const add = (muscle: MuscleGroupSlug, value: number) => totals.set(muscle, (totals.get(muscle) ?? 0) + value);
  const share = plan.perWeek / plan.days.length;
  plan.days.forEach((day, index) => {
    const rows = profile ? planDayFor(plan, index, profile) : day.rows.map(([slug, sets]) => ({ slug, sets }));
    rows.forEach(({ slug, sets }) => {
      const exercise = findExercise(slug);
      if (!exercise || exercise.movementPattern === "locomotion_metabolic") return;
      add(exercise.primaryMuscle, sets * share);
      exercise.secondaryMuscles.forEach((muscle) => add(muscle, sets * share * 0.5));
    });
  });

  return totals;
}

const asItems = (day: PlanDay) => day.rows.map(([slug, sets, reps, how]) => ({ slug, sets, reps, pair: how === "junto" }));

/** Minutos del dia mas largo, de a 5. */
export function planLength(plan: Plan) {
  return Math.round(Math.max(...plan.days.map((day) => planMinutes(asItems(day)))) / 5) * 5;
}

/** Los planes que mejor le quedan, con el motivo del primero. */
export function recommendPlans(profile: Profile) {
  const zones: Partial<Record<PlanFocus, Profile["priorities"]>> = { pierna: ["piernas", "gluteos"], torso: ["pecho", "espalda", "hombros", "brazos"] };
  const levels = ["principiante", "intermedio", "avanzado"];
  const level = needsCaution(profile) ? 0 : levels.indexOf(profile.experience);
  const home = profile.place === "casa" || profile.place === "gimnasio_chico";

  return plans
    .map((plan) => {
      const rows = plan.days.flatMap((_, index) => planDayFor(plan, index, profile));
      const planned = plan.days.flatMap((day) => day.rows).length;
      const gap = levels.indexOf(plan.level) - level;
      let score = -3 * Math.abs(plan.perWeek - profile.daysPerWeek);
      score -= gap > 0 ? gap * 6 : -gap * 1.5;
      if (profile.sessionMinutes) score -= Math.max(0, planLength(plan) - profile.sessionMinutes) / 4;
      score -= ((planned - rows.filter((row) => !row.instead).length) / planned) * 14;
      if (profile.place === "sin_equipo") score += plan.place === "nada" ? 12 : 0;
      else if (plan.place === "nada") score -= 8;
      if (plan.place === "mancuernas") score += home && !profile.homeGear.includes("maquinas") ? 6 : -6;
      score += plan.focus.includes("fuerza") ? (profile.goal === "fuerza" ? 6 : -4) : 0;
      if (plan.id === "fuerza-cardio-4") score += profile.goal === "definicion" ? 1 : -4;
      if (plan.id === "volver-a-moverte") score += profile.trainingNow === "pausa_larga" ? 4 : -5;
      (["pierna", "torso"] as const).forEach((focus) => {
        if (plan.focus.includes(focus)) score += profile.priorities.length > 0 && profile.priorities.every((zone) => zones[focus]!.includes(zone)) ? 5 : -5;
      });

      return { plan, score };
    })
    .sort((left, right) => right.score - left.score)
    .map(({ plan }) => plan);
}
