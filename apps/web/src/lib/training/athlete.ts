import type { Profile } from "@musculator/contracts";

/* Como se dice cada respuesta del cuestionario. Lo usan las pantallas y el informe para el entrenador. */

type One<K extends keyof Profile> = NonNullable<Profile[K]>;
type Many<K extends keyof Profile> = Profile[K] extends (infer Item)[] ? Item & string : never;

export const priorityLabel: Record<Many<"priorities">, string> = {
  pecho: "Pecho",
  espalda: "Espalda",
  hombros: "Hombros",
  brazos: "Brazos",
  abdomen: "Abdomen",
  gluteos: "Glúteos",
  piernas: "Piernas",
};

export const trainingAgeLabel: Record<One<"trainingAge">, string> = {
  nunca: "Nunca entrené",
  menos_6_meses: "Menos de 6 meses",
  hasta_2_anios: "Entre 6 meses y 2 años",
  hasta_5_anios: "Entre 2 y 5 años",
  mas_5_anios: "Más de 5 años",
};

export const trainingNowLabel: Record<One<"trainingNow">, string> = {
  activo: "Entreno todas las semanas",
  pausa_corta: "Paré hace menos de 3 meses",
  pausa_larga: "Paré hace más de 3 meses",
};

export const placeLabel: Record<One<"place">, string> = {
  gimnasio: "Gimnasio completo",
  gimnasio_chico: "Gimnasio chico",
  casa: "En casa, con equipo",
  sin_equipo: "Sin equipo",
};

export const gearLabel: Record<Many<"homeGear">, string> = {
  mancuernas: "Mancuernas",
  barra: "Barra y discos",
  banco: "Banco",
  rack: "Rack de sentadilla",
  poleas: "Poleas",
  maquinas: "Máquinas",
  dominadas: "Barra de dominadas",
  bandas: "Bandas elásticas",
  pesa_rusa: "Pesa rusa",
  cardio: "Cinta o bici",
};

export const sportLabel: Record<Many<"sports">, string> = {
  futbol: "Fútbol",
  running: "Running",
  ciclismo: "Ciclismo",
  natacion: "Natación",
  tenis_padel: "Tenis o pádel",
  basquet_voley: "Básquet o vóley",
  combate: "Boxeo o artes marciales",
  yoga_pilates: "Yoga o pilates",
  otro: "Otro",
};

export const conditionLabel: Record<Many<"conditions">, string> = {
  corazon: "Problema del corazón",
  dolor_de_pecho: "Dolor en el pecho al hacer esfuerzo",
  mareos: "Mareos o desmayos",
  presion_alta: "Presión alta",
  diabetes: "Diabetes",
  asma: "Asma o problema para respirar",
  cirugia_reciente: "Cirugía en el último año",
  embarazo: "Embarazo o parto reciente",
  medicacion: "Medicación diaria",
};

export const injuryLabel: Record<Many<"injuryAreas">, string> = {
  cuello: "Cuello",
  hombro: "Hombro",
  codo: "Codo",
  muneca: "Muñeca",
  espalda_alta: "Espalda alta",
  espalda_baja: "Espalda baja",
  cadera: "Cadera",
  rodilla: "Rodilla",
  tobillo: "Tobillo",
};

export const sleepLabel: Record<One<"usualSleep">, string> = { menos_de_6: "Menos de 6 h", "6_a_7": "6 a 7 h", "7_a_8": "7 a 8 h", mas_de_8: "Más de 8 h" };
export const stressLabel: Record<One<"stress">, string> = { bajo: "Bajo", medio: "Medio", alto: "Alto" };
export const dietLabel: Record<One<"diet">, string> = { de_todo: "Como de todo", vegetariana: "Vegetariana", vegana: "Vegana", otra: "Otra" };

export const restrictionLabel: Record<Many<"restrictions">, string> = {
  sin_gluten: "Sin gluten",
  sin_lactosa: "Sin lactosa",
  sin_frutos_secos: "Sin frutos secos",
  sin_mariscos: "Sin mariscos",
  sin_huevo: "Sin huevo",
  sin_cerdo: "Sin cerdo",
};

export const markLabel: Record<Profile["marks"][number]["slug"], string> = { "bench-press": "Press de banca", "back-squat": "Sentadilla", deadlift: "Peso muerto" };

/** El nivel sale del tiempo entrenando: es un dato, no una opinion sobre uno mismo. */
export const experienceFor: Record<One<"trainingAge">, Profile["experience"]> = {
  nunca: "principiante",
  menos_6_meses: "principiante",
  hasta_2_anios: "intermedio",
  hasta_5_anios: "intermedio",
  mas_5_anios: "avanzado",
};

export const kgText = (value: number) => `${value.toLocaleString("es-AR", { maximumFractionDigits: 1 })} kg`;

/** Lo que contesto, listo para leer. Lo que no contesto no aparece. */
export function profileFacts(profile: Profile): [label: string, value: string][] {
  const names = <T extends string>(values: T[], labels: Record<T, string>) => values.map((value) => labels[value]).join(", ");
  const facts: [string, string | null][] = [
    ["Qué busca", profile.motivation || null],
    ["Peso al que quiere llegar", profile.targetWeightKg ? kgText(profile.targetWeightKg) : null],
    ["Zonas prioritarias", names(profile.priorities, priorityLabel)],
    ["Tiempo entrenando", profile.trainingAge && trainingAgeLabel[profile.trainingAge]],
    ["Hoy", profile.trainingNow && trainingNowLabel[profile.trainingNow]],
    ["Marcas que declaró", profile.marks.map((mark) => `${markLabel[mark.slug]} ${kgText(mark.weightKg)} × ${mark.reps}`).join(", ")],
    ["Tiempo por entreno", profile.sessionMinutes ? `${profile.sessionMinutes} min` : null],
    ["Lugar", profile.place && placeLabel[profile.place]],
    ["Equipo", names(profile.homeGear, gearLabel)],
    ["Otros deportes", profile.sports.length ? `${names(profile.sports, sportLabel)}${profile.sportDays ? `, ${profile.sportDays} por semana` : ""}` : null],
    ["Zonas con lesión o molestia", names(profile.injuryAreas, injuryLabel)],
    ["Prefiere evitar", profile.avoid || null],
    ["Salud", profile.conditions.length ? `${names(profile.conditions, conditionLabel)}. ${profile.medicalOk ? "Dice tener el visto bueno médico" : "Sin visto bueno médico"}` : null],
    ["Sueño habitual", profile.usualSleep && sleepLabel[profile.usualSleep]],
    ["Estrés", profile.stress && stressLabel[profile.stress]],
    ["Alimentación", [profile.diet && dietLabel[profile.diet], names(profile.restrictions, restrictionLabel)].filter(Boolean).join(", ")],
    ["Comidas por día", profile.mealsPerDay ? `${profile.mealsPerDay}` : null],
  ];

  return facts.flatMap(([label, value]) => (value ? [[label, value] as [string, string]] : []));
}
