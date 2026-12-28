"use client";

import type { Profile } from "@musculator/contracts";
import { avoidsDeficit, findExercise, isTimed, minHealthyWeight, nutritionTargets, starterSession } from "@musculator/domain";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FieldRow, TextAreaRow } from "@/components/ui/controls";
import { IconChevronLeft, IconClose } from "@/components/ui/icons";
import { ListRow, ListSection } from "@/components/ui/list";
import { Glow, ObjectImage, Thumb } from "@/components/ui/object";
import { useTraining } from "@/lib/store/training-store";
import {
  conditionLabel, dietLabel, experienceFor, gearLabel, injuryLabel, kgText, markLabel, placeLabel, priorityLabel, restrictionLabel, sleepLabel, sportLabel, stressLabel,
  trainingAgeLabel, trainingNowLabel,
} from "@/lib/training/athlete";
import { formatNumber } from "@/lib/training/metrics";
import { cn } from "@/lib/ui/cn";
import { gearFor, glowFor } from "@/lib/ui/objects";
import { Group, ManyOf, NumberRow, OneOf } from "./choices";

/*
 * Cuestionario inicial. Una pregunta por pantalla; solo se pregunta lo que despues
 * usan las cuentas, la IA o el informe. El borrador queda en el telefono: cerrar a
 * la mitad no pierde nada.
 */

const DRAFT_KEY = "musculator:cuestionario:v1";
const MIN_AGE = 16;

/** Los numeros se guardan como se escriben hasta pasar de pantalla. */
type Typed = Record<"birth" | "height" | "weight" | "target" | `${Profile["marks"][number]["slug"]}-${"kg" | "reps"}`, string>;

interface Draft {
  profile: Profile;
  typed: Partial<Typed>;
  /** Preguntas ya contestadas: lo que viene por defecto no se muestra como elegido. */
  answered: string[];
  step: string;
}

interface StepContext {
  profile: Profile;
  typed: Partial<Typed>;
  has: (key: string) => boolean;
  /** Guarda la respuesta; `next` ademas pasa de pantalla. */
  set: (change: Partial<Profile>, key: string, next?: boolean) => void;
  type: (change: Partial<Typed>) => void;
}

interface Step {
  id: string;
  chapter: number;
  object: string | ((profile: Profile) => string);
  title: string;
  why?: string | undefined;
  when?: (profile: Profile) => boolean;
  /** Sin contestar no deja seguir. Las demas se pueden saltar. */
  required?: (context: StepContext) => boolean;
  /** Pasa lo escrito al perfil, o devuelve que corregir. */
  commit?: (draft: Draft) => Partial<Profile> | string;
  body: (context: StepContext) => ReactNode;
}

const chapters = ["Vos", "Objetivo", "Entrenamiento", "Salud", "Día a día"];

const options = <T extends string>(labels: Record<T, string>, notes: Partial<Record<T, string>> = {}) =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label, note: notes[value] }));

/** Vacio es null; fuera de rango o mal escrito es undefined. */
function read(text: string | undefined, min: number, max: number) {
  if (!text?.trim()) return null;
  const value = Number(text.trim().replace(",", "."));

  return value >= min && value <= max ? value : undefined;
}

const goalObject = { volumen: "discos", definicion: "soga", fuerza: "rack", mantenimiento: "cinta" } as const;
const placeObject = { gimnasio: "jalon", gimnasio_chico: "inclinado", casa: "mancuernas", sin_equipo: "colchoneta" } as const;
const lifts = Object.keys(markLabel) as (keyof typeof markLabel)[];
const trained = (profile: Profile) => profile.trainingAge !== null && profile.trainingAge !== "nunca";

const steps: Step[] = [
  {
    id: "sexo",
    chapter: 0,
    object: "botella",
    title: "¿Cuál es tu sexo biológico?",
    why: "Cambia la cuenta de las calorías que gastás.",
    required: ({ has }) => has("sexo"),
    body: ({ profile, has, set }) => (
      <OneOf<"m" | "f" | "no">
        label="Sexo biológico"
        options={[
          { value: "f", label: "Mujer" },
          { value: "m", label: "Hombre" },
          { value: "no", label: "Prefiero no decirlo", note: "No vamos a poder calcular tus calorías" },
        ]}
        value={has("sexo") ? (profile.sex ?? "no") : null}
        // El embarazo solo se pregunta si no contesto "Hombre".
        onChange={(value) => set({ sex: value === "no" ? null : value, ...(value === "m" ? { conditions: profile.conditions.filter((item) => item !== "embarazo") } : {}) }, "sexo", true)}
      />
    ),
  },
  {
    id: "medidas",
    chapter: 0,
    object: "balanza",
    title: "Tus medidas de hoy",
    why: "Con esto salen tus calorías, proteína y agua.",
    required: ({ typed }) => Boolean(typed.birth && typed.height && typed.weight),
    commit: ({ typed }) => {
      const year = new Date().getFullYear();
      const birthYear = read(typed.birth, 1920, year);
      if (!birthYear || !Number.isInteger(birthYear)) return "Revisá el año de nacimiento, con cuatro números.";
      if (year - birthYear < MIN_AGE) return `Musculator es para mayores de ${MIN_AGE} años.`;
      const heightCm = read(typed.height, 120, 230);
      if (!heightCm) return "Revisá la altura: va en centímetros, por ejemplo 172.";
      const weightKg = read(typed.weight, 30, 300);
      if (!weightKg) return "Revisá el peso: va en kilos, por ejemplo 74,5.";
      return { birthYear, heightCm, weightKg };
    },
    body: ({ typed, type }) => (
      <ListSection>
        <FieldRow label="Nacimiento" inputMode="numeric" maxLength={4} placeholder="Año" value={typed.birth ?? ""} onChange={(event) => type({ birth: event.target.value })} />
        <FieldRow label="Altura" inputMode="decimal" maxLength={5} placeholder="cm" value={typed.height ?? ""} onChange={(event) => type({ height: event.target.value })} />
        <FieldRow label="Peso" inputMode="decimal" maxLength={5} placeholder="kg" value={typed.weight ?? ""} onChange={(event) => type({ weight: event.target.value })} />
      </ListSection>
    ),
  },
  {
    id: "objetivo",
    chapter: 1,
    object: (profile) => goalObject[profile.goal],
    title: "¿Qué buscás primero?",
    why: "Si querés varias cosas, elegí la que más te importa hoy.",
    required: ({ has }) => has("objetivo"),
    body: ({ profile, has, set }) => (
      <OneOf<Profile["goal"]>
        label="Objetivo"
        options={[
          { value: "volumen", label: "Ganar músculo" },
          { value: "definicion", label: "Bajar grasa" },
          { value: "fuerza", label: "Ganar fuerza" },
          { value: "mantenimiento", label: "Mantenerme y sentirme bien" },
        ]}
        value={has("objetivo") ? profile.goal : null}
        onChange={(goal) => set({ goal }, "objetivo", true)}
      />
    ),
  },
  {
    id: "meta",
    chapter: 1,
    object: "trofeo",
    title: "¿A dónde querés llegar?",
    why: "Contalo como se lo dirías a tu entrenador.",
    commit: ({ typed, profile }) => {
      const target = read(typed.target, 30, 300);
      if (target === undefined) return "Revisá el peso: va en kilos, por ejemplo 80.";
      const min = profile.heightCm ? minHealthyWeight(profile.heightCm) : 0;
      if (target !== null && target < min) return `Para tu altura, menos de ${min} kg queda por debajo de un peso saludable. Elegí uno más alto o dejalo vacío.`;
      return { targetWeightKg: target, motivation: profile.motivation.trim() };
    },
    body: ({ profile, typed, set, type }) => (
      <ListSection>
        <TextAreaRow label="Por ejemplo: llegar al verano con más espalda y hacer 5 dominadas seguidas" maxLength={300} value={profile.motivation} onChange={(event) => set({ motivation: event.target.value }, "meta")} />
        <FieldRow label="Peso ideal" inputMode="decimal" maxLength={5} placeholder="kg, si tenés uno" value={typed.target ?? ""} onChange={(event) => type({ target: event.target.value })} />
      </ListSection>
    ),
  },
  {
    id: "zonas",
    chapter: 1,
    object: "cuerpo-frente",
    title: "¿Qué zonas querés trabajar más?",
    why: "Hasta tres. El resto del cuerpo se entrena igual.",
    body: ({ profile, set }) => <ManyOf label="Zonas" labels={priorityLabel} values={profile.priorities} max={3} onChange={(priorities) => set({ priorities }, "zonas")} />,
  },
  {
    id: "experiencia",
    chapter: 2,
    object: "barra",
    title: "¿Cuánto hace que entrenás con pesas?",
    why: "Sumá todo el tiempo, aunque hayas parado en el medio.",
    required: ({ profile }) => profile.trainingAge !== null,
    body: ({ profile, set }) => (
      <OneOf
        label="Tiempo entrenando"
        options={options(trainingAgeLabel)}
        value={profile.trainingAge}
        onChange={(trainingAge) => set({ trainingAge, experience: experienceFor[trainingAge], ...(trainingAge === "nunca" ? { trainingNow: null, marks: [] } : {}) }, "experiencia", true)}
      />
    ),
  },
  {
    id: "ahora",
    chapter: 2,
    object: "banco",
    title: "¿Y ahora estás entrenando?",
    why: "Después de una pausa se vuelve con menos peso.",
    when: trained,
    required: ({ profile }) => profile.trainingNow !== null,
    body: ({ profile, set }) => <OneOf label="Situación actual" options={options(trainingNowLabel)} value={profile.trainingNow} onChange={(trainingNow) => set({ trainingNow }, "ahora", true)} />,
  },
  {
    id: "marcas",
    chapter: 2,
    object: "discos",
    title: "¿Cuánto levantás?",
    why: "Tu mejor serie de hasta 12 repeticiones, contando la barra. Con esto te sugerimos el peso para arrancar.",
    when: (profile) => trained(profile) && profile.trainingAge !== "menos_6_meses",
    commit: ({ typed }) => {
      const marks: Profile["marks"] = [];
      for (const slug of lifts) {
        const weightKg = read(typed[`${slug}-kg`], 1, 500);
        const reps = read(typed[`${slug}-reps`], 1, 12);
        if (weightKg === null && reps === null) continue;
        if (!weightKg || !reps || !Number.isInteger(reps)) return `${markLabel[slug]}: poné los kilos y entre 1 y 12 repeticiones.`;
        marks.push({ slug, weightKg, reps });
      }
      return { marks };
    },
    body: ({ typed, type }) => (
      <div className="grid gap-2">
        {lifts.map((slug) => (
          <div key={slug} className="flex items-center gap-2 rounded-[22px] bg-grouped-2 py-2 pr-2 pl-5 shadow-card">
            <span className="min-w-0 flex-1 text-callout font-[560]">{markLabel[slug]}</span>
            {(["kg", "reps"] as const).map((unit) => (
              <input
                key={unit}
                inputMode={unit === "kg" ? "decimal" : "numeric"}
                maxLength={unit === "kg" ? 5 : 2}
                aria-label={`${markLabel[slug]}, ${unit === "kg" ? "kilos" : "repeticiones"}`}
                placeholder={unit}
                value={typed[`${slug}-${unit}`] ?? ""}
                onChange={(event) => type({ [`${slug}-${unit}`]: event.target.value })}
                className="numeric h-[46px] w-[70px] rounded-[16px] bg-fill-3 text-center font-semibold outline-none placeholder:font-normal placeholder:text-label-2 focus:ring-2 focus:ring-tint"
              />
            ))}
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "tiempo",
    chapter: 2,
    object: "reloj",
    title: "¿Cuánto tiempo tenés?",
    why: "Lo que podés sostener, no la mejor semana.",
    required: ({ profile, has }) => has("dias") && profile.sessionMinutes !== null,
    body: ({ profile, has, set }) => (
      <div className="grid gap-6">
        <Group title="Entrenos por semana">
          <NumberRow label="Entrenos por semana" options={[1, 2, 3, 4, 5, 6, 7]} value={has("dias") ? profile.daysPerWeek : null} onChange={(daysPerWeek) => set({ daysPerWeek }, "dias")} />
        </Group>
        <Group title="Minutos por entreno">
          <NumberRow label="Minutos por entreno" options={[30, 45, 60, 75, 90]} value={profile.sessionMinutes} onChange={(sessionMinutes) => set({ sessionMinutes }, "minutos")} />
        </Group>
      </div>
    ),
  },
  {
    id: "lugar",
    chapter: 2,
    object: (profile) => (profile.place ? placeObject[profile.place] : "jalon"),
    title: "¿Dónde vas a entrenar?",
    required: ({ profile }) => profile.place !== null,
    body: ({ profile, set }) => (
      <OneOf
        label="Lugar"
        options={options(placeLabel, { gimnasio: "Máquinas, poleas y peso libre", gimnasio_chico: "Del edificio, club o plaza", casa: "Con lo que tengas", sin_equipo: "Solo con tu cuerpo" })}
        value={profile.place}
        onChange={(place) => set({ place, ...(place === "gimnasio" || place === "sin_equipo" ? { homeGear: [] } : {}) }, "lugar", true)}
      />
    ),
  },
  {
    id: "equipo",
    chapter: 2,
    object: "mancuernas",
    title: "¿Qué hay para usar?",
    why: "Tu primer entreno sale de lo que marques.",
    when: (profile) => profile.place === "casa" || profile.place === "gimnasio_chico",
    required: ({ profile }) => profile.homeGear.length > 0,
    body: ({ profile, set }) => <ManyOf label="Equipo" labels={gearLabel} values={profile.homeGear} onChange={(homeGear) => set({ homeGear }, "equipo")} />,
  },
  {
    id: "deportes",
    chapter: 2,
    object: "bici",
    title: "¿Hacés algún otro deporte?",
    why: "También cansa, y cuenta para tu descanso.",
    body: ({ profile, has, set }) => (
      <div className="grid gap-6">
        <ManyOf label="Deportes" labels={sportLabel} values={profile.sports} none="Ninguno" noneActive={has("deportes")} onChange={(sports) => set({ sports, sportDays: sports.length ? profile.sportDays || 1 : 0 }, "deportes")} />
        {profile.sports.length > 0 ? (
          <Group title="Veces por semana">
            <NumberRow label="Veces por semana" options={[1, 2, 3, 4, 5, 6, 7]} value={profile.sportDays} onChange={(sportDays) => set({ sportDays }, "deportes")} />
          </Group>
        ) : null}
      </div>
    ),
  },
  {
    id: "salud",
    chapter: 3,
    object: "colchoneta",
    title: "¿Algo de esto te pasa?",
    why: "Es para cuidarte. Lo ves vos, sale en el informe para tu entrenador y, si usás el coach, lo lee la IA.",
    required: ({ profile, has }) => has("salud") && (profile.conditions.length === 0 || profile.medicalOk !== null),
    body: ({ profile, has, set }) => {
      const { embarazo, ...others } = conditionLabel;

      return (
        <div className="grid gap-6">
          <ManyOf
            label="Condiciones de salud"
            labels={profile.sex === "m" ? others : { ...others, embarazo }}
            values={profile.conditions}
            none="Nada de esto"
            noneActive={has("salud")}
            onChange={(conditions) => set({ conditions, ...(conditions.length ? {} : { medicalOk: null }) }, "salud")}
          />
          {profile.conditions.length > 0 ? (
            <Group title="¿Un médico te dio el visto bueno para entrenar?" note="Si todavía no, consultalo antes de empezar. Mientras tanto, los planes van a ser moderados.">
              <OneOf<"si" | "no">
                label="Visto bueno médico"
                options={[
                  { value: "si", label: "Sí" },
                  { value: "no", label: "Todavía no" },
                ]}
                value={profile.medicalOk === null ? null : profile.medicalOk ? "si" : "no"}
                onChange={(value) => set({ medicalOk: value === "si" }, "salud")}
              />
            </Group>
          ) : null}
        </div>
      );
    },
  },
  {
    id: "lesiones",
    chapter: 3,
    object: "cuerpo-espalda",
    title: "¿Tenés alguna lesión o molestia?",
    why: "Marcá dónde, aunque sea vieja.",
    required: ({ has }) => has("lesiones"),
    commit: ({ profile }) => ({ injuries: profile.injuries.trim(), avoid: profile.avoid.trim() }),
    body: ({ profile, has, set }) => (
      <div className="grid gap-5">
        <ManyOf label="Zonas con molestia" labels={injuryLabel} values={profile.injuryAreas} none="Ninguna" noneActive={has("lesiones")} onChange={(injuryAreas) => set({ injuryAreas, ...(injuryAreas.length ? {} : { injuries: "" }) }, "lesiones")} />
        <ListSection>
          {profile.injuryAreas.length > 0 ? (
            <TextAreaRow label="¿Qué pasó y con qué movimiento duele?" maxLength={400} value={profile.injuries} onChange={(event) => set({ injuries: event.target.value }, "lesiones")} />
          ) : null}
          <TextAreaRow label="¿Algún ejercicio que prefieras no hacer?" maxLength={200} className="!min-h-[64px]" value={profile.avoid} onChange={(event) => set({ avoid: event.target.value }, "evitar")} />
        </ListSection>
      </div>
    ),
  },
  {
    id: "movimiento",
    chapter: 4,
    object: "escaladora",
    title: "¿Cuánto te movés en un día normal?",
    why: "Contá el trabajo, los traslados y el gimnasio.",
    required: ({ has }) => has("movimiento"),
    body: ({ profile, has, set }) => (
      <OneOf<Profile["activity"]>
        label="Movimiento diario"
        options={[
          { value: "baja", label: "Poco", note: "Casi todo el día sentado" },
          { value: "media", label: "Medio", note: "Camino bastante o entreno seguido" },
          { value: "alta", label: "Mucho", note: "De pie o con trabajo físico, y además entreno" },
        ]}
        value={has("movimiento") ? profile.activity : null}
        onChange={(activity) => set({ activity }, "movimiento", true)}
      />
    ),
  },
  {
    id: "descanso",
    chapter: 4,
    object: "cama",
    title: "¿Cómo venís descansando?",
    why: "Durmiendo poco conviene entrenar con menos volumen.",
    body: ({ profile, set }) => (
      <div className="grid gap-6">
        <Group title="Horas de sueño por noche">
          <ManyOf label="Horas de sueño" labels={sleepLabel} values={profile.usualSleep ? [profile.usualSleep] : []} onChange={(values) => set({ usualSleep: values.at(-1) ?? null }, "descanso")} />
        </Group>
        <Group title="Nivel de estrés">
          <ManyOf label="Estrés" labels={stressLabel} values={profile.stress ? [profile.stress] : []} onChange={(values) => set({ stress: values.at(-1) ?? null }, "descanso")} />
        </Group>
      </div>
    ),
  },
  {
    id: "comida",
    chapter: 4,
    object: "plato",
    title: "¿Cómo comés?",
    why: "Para que los consejos sean cosas que de verdad comés.",
    body: ({ profile, set }) => (
      <div className="grid gap-6">
        <ManyOf label="Tipo de alimentación" labels={dietLabel} values={profile.diet ? [profile.diet] : []} onChange={(values) => set({ diet: values.at(-1) ?? null }, "comida")} />
        <Group title="Lo que no podés comer">
          <ManyOf label="Restricciones" labels={restrictionLabel} values={profile.restrictions} onChange={(restrictions) => set({ restrictions }, "comida")} />
        </Group>
        <Group title="Comidas por día">
          <NumberRow label="Comidas por día" options={[2, 3, 4, 5, 6]} value={profile.mealsPerDay} onChange={(mealsPerDay) => set({ mealsPerDay }, "comida")} />
        </Group>
      </div>
    ),
  },
];

const SUMMARY = "listo";

const comma = (value: number | null) => (value === null ? "" : String(value).replace(".", ","));

function startDraft(profile: Profile): Draft {
  const typed: Partial<Typed> = { birth: comma(profile.birthYear), height: comma(profile.heightCm), weight: comma(profile.weightKg), target: comma(profile.targetWeightKg) };
  profile.marks.forEach((mark) => {
    typed[`${mark.slug}-kg`] = comma(mark.weightKg);
    typed[`${mark.slug}-reps`] = String(mark.reps);
  });

  return { profile, typed, answered: profile.onboardedAt ? [...steps.map((step) => step.id), "dias"] : [], step: steps[0]!.id };
}

function storedDraft(): Draft | null {
  try {
    const draft = JSON.parse(window.localStorage.getItem(DRAFT_KEY) ?? "null") as Draft | null;
    return draft?.profile && draft.typed && Array.isArray(draft.answered) ? draft : null;
  } catch {
    return null;
  }
}

export function Questionnaire() {
  const { loaded, data } = useTraining();
  const [draft, setDraft] = useState<Draft | null>(null);

  useEffect(() => {
    if (!loaded || draft) return;
    const stored = storedDraft();
    const fresh = startDraft(data.profile);
    setDraft(stored ? { ...fresh, ...stored, profile: { ...fresh.profile, ...stored.profile } } : fresh);
  }, [loaded, draft, data.profile]);

  return draft ? <Questions draft={draft} setDraft={setDraft} /> : <p className="flex min-h-dvh items-center justify-center text-label-2">Cargando…</p>;
}

function Questions({ draft, setDraft }: { draft: Draft; setDraft: (update: (current: Draft | null) => Draft | null) => void }) {
  const { data, live, saveProfile, loadPlan } = useTraining();
  const router = useRouter();
  const asked = useSearchParams().get("paso");
  const [error, setError] = useState<string | null>(null);
  const depth = useRef(0);
  const timer = useRef<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { profile, typed } = draft;
  const retake = data.profile.onboardedAt !== null;
  const starts = data.workouts.length === 0 && !live;
  const [scrolled, setScrolled] = useState(false);

  const path = [...steps.filter((step) => step.when?.(profile) ?? true).map((step) => step.id), SUMMARY];
  const current = asked && path.includes(asked) ? asked : path.includes(draft.step) ? draft.step : path[0]!;
  const index = path.indexOf(current);
  const step = steps.find((item) => item.id === current);

  useEffect(() => {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, step: current }));
  }, [draft, current]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Al cambiar de pantalla: arriba de todo, y el lector anuncia la pregunta nueva.
  useEffect(() => {
    setError(null);
    window.scrollTo(0, 0);
    if (depth.current > 0) heading.current?.focus({ preventScroll: true });

    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = null;
    };
  }, [current]);

  const go = (id: string) => {
    depth.current += 1;
    window.history.pushState(null, "", `/bienvenida?paso=${id}`);
  };

  const after = (next: Profile) => {
    const ids = [...steps.filter((item) => item.when?.(next) ?? true).map((item) => item.id), SUMMARY];
    return ids[ids.indexOf(current) + 1] ?? SUMMARY;
  };

  const back = () => {
    if (depth.current > 0) {
      depth.current -= 1;
      window.history.back();
    } else if (index > 0) window.history.replaceState(null, "", `/bienvenida?paso=${path[index - 1]}`);
  };

  const context: StepContext = {
    profile,
    typed,
    has: (key) => draft.answered.includes(key),
    set: (change, key, next) => {
      setError(null);
      setDraft((value) => value && { ...value, profile: { ...value.profile, ...change }, answered: value.answered.includes(key) ? value.answered : [...value.answered, key] });
      if (timer.current) window.clearTimeout(timer.current);
      // Un instante para ver la respuesta marcada antes de pasar.
      timer.current = next ? window.setTimeout(() => go(after({ ...profile, ...change })), 260) : null;
    },
    type: (change) => {
      setError(null);
      setDraft((value) => value && { ...value, typed: { ...value.typed, ...change } });
    },
  };

  const next = () => {
    const result = step?.commit?.(draft) ?? {};
    if (typeof result === "string") {
      setError(result);
      return;
    }
    if (timer.current) window.clearTimeout(timer.current);
    setDraft((value) => value && { ...value, profile: { ...value.profile, ...result } });
    go(after({ ...profile, ...result }));
  };

  const leave = () => {
    window.localStorage.removeItem(DRAFT_KEY);
    router.replace("/");
  };

  const finish = () => {
    saveProfile({ ...profile, onboardedAt: new Date().toISOString() });
    // Con historial o un entreno en curso, manda lo que ya viene haciendo.
    if (starts) {
      loadPlan("Cuerpo entero", starterSession(profile));
    }
    leave();
  };

  const ready = step?.required?.(context) ?? true;
  const object = step ? (typeof step.object === "string" ? step.object : step.object(profile)) : "discos";

  return (
    <div className="mx-auto flex min-h-dvh max-w-[520px] flex-col">
      <header className={cn("pt-safe fixed inset-x-0 top-0 z-30 transition-[background-color] duration-200", scrolled && "material")}>
        <div className="mx-auto flex h-[60px] max-w-[520px] items-center gap-4 px-5">
          <button type="button" onClick={back} disabled={index === 0} aria-label="Volver" className="pressable flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-fill-3 shadow-card disabled:invisible">
            <IconChevronLeft size={20} strokeWidth={2.4} />
          </button>
          <Progress path={path} index={index} />
          {retake ? (
            <button type="button" onClick={leave} aria-label="Salir sin guardar" className="pressable flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-fill-3 shadow-card">
              <IconClose size={18} strokeWidth={2.4} />
            </button>
          ) : (
            <span className="w-[42px] shrink-0" />
          )}
        </div>
      </header>

      <main className="relative isolate flex-1 px-5 pt-[calc(env(safe-area-inset-top)+64px)] pb-6">
        <Glow color={glowFor(object)} y={155} />
        <ObjectImage name={object} className="mx-auto mt-1 mb-5 h-[clamp(110px,21dvh,190px)] w-full" />
        <h1 ref={heading} tabIndex={-1} className="text-[32px] leading-[1.06] font-semibold tracking-[-0.045em] text-balance outline-none">
          {step ? step.title : `Listo, ${profile.name || "ya está"}`}
        </h1>
        {step?.why ? <p className="mt-2.5 text-body text-label-2">{step.why}</p> : null}
        <div key={current} className="mt-6">
          {step ? step.body(context) : <Summary profile={profile} starts={starts} />}
        </div>
      </main>

      <footer className="sticky bottom-0 z-20 bg-[linear-gradient(transparent,#12161a_32%)] px-5 pt-7 pb-[calc(env(safe-area-inset-bottom)+18px)]">
        {error ? (
          <p role="alert" className="pb-3 text-center text-subhead text-ios-red">
            {error}
          </p>
        ) : null}
        <Button size="lg" block disabled={!ready} onClick={step ? next : finish}>
          {step ? "Seguir" : retake ? "Guardar cambios" : "Empezar a entrenar"}
        </Button>
      </footer>
    </div>
  );
}

/** Un tramo por capitulo: se ve cuanto falta sin contar preguntas. */
function Progress({ path, index }: { path: string[]; index: number }) {
  const chapterOf = (id: string) => steps.find((step) => step.id === id)?.chapter ?? chapters.length;
  const chapter = chapterOf(path[index]!);

  return (
    <div className="min-w-0 flex-1" role="progressbar" aria-label="Avance del cuestionario" aria-valuemin={0} aria-valuemax={path.length - 1} aria-valuenow={index}>
      <p className="pb-1.5 text-center text-subhead font-semibold">{chapters[chapter] ?? "Tu punto de partida"}</p>
      <div className="flex gap-1">
        {chapters.map((name, position) => {
          const inside = path.filter((id) => chapterOf(id) === position);
          const done = inside.filter((id) => path.indexOf(id) < index).length;

          return (
            <span key={name} className="h-1 flex-1 overflow-hidden rounded-full bg-fill">
              <span className={cn("block h-full rounded-full bg-tint transition-[width] duration-300")} style={{ width: `${(done / inside.length) * 100}%` }} />
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Summary({ profile, starts }: { profile: Profile; starts: boolean }) {
  const targets = nutritionTargets(profile, null);
  const held = profile.goal === "definicion" && avoidsDeficit(profile);

  return (
    <div className="grid gap-6">
      <p className="-mt-4 text-body text-label-2">Con lo que contaste, este es tu punto de partida. Lo podés cambiar cuando quieras desde tu perfil.</p>
      {targets ? (
        <ListSection
          header="Por día"
          footer={held ? "Es una estimación para mantener tu peso: en tu situación, para bajar grasa hace falta un profesional que te acompañe." : "Es una estimación (Mifflin-St Jeor). Se ajusta mirando cómo se mueve tu peso."}
        >
          <ListRow title="Calorías" value={`${formatNumber(targets.kcal, 0)} kcal`} />
          <ListRow title="Proteína" value={`${targets.protein} g`} />
          <ListRow title="Agua" value={`${formatNumber(targets.waterMl / 1000, 1)} L`} />
        </ListSection>
      ) : null}
      {starts ? (
        <ListSection header="Tu primer entreno" footer="Podés cambiar cualquier ejercicio desde Entrenar.">
          {starterSession(profile).map((item) => (
            <ListRow key={item.slug} leading={<Thumb name={gearFor(item.slug)} />} title={item.bodyweight ? findExercise(item.slug)?.name.replace(" con mancuernas", " sin peso") : findExercise(item.slug)?.name} subtitle={`${item.sets} series de ${item.reps} ${isTimed(item.slug) ? "min" : "repeticiones"}`} />
          ))}
        </ListSection>
      ) : null}
      <ListSection header="Entrenamiento">
        <ListRow title="Por semana" value={`${profile.daysPerWeek} ${profile.daysPerWeek === 1 ? "entreno" : "entrenos"}`} />
        <ListRow title="Cada uno" value={`${profile.sessionMinutes ?? 60} min`} />
        {profile.place ? <ListRow title="Lugar" value={placeLabel[profile.place]} /> : null}
        {profile.priorities.length > 0 ? <ListRow title="Más trabajo en" subtitle={profile.priorities.map((zone) => priorityLabel[zone]).join(", ")} /> : null}
        {profile.targetWeightKg ? <ListRow title="Peso ideal" value={kgText(profile.targetWeightKg)} /> : null}
        {profile.injuryAreas.length > 0 ? <ListRow title="Con cuidado" subtitle={profile.injuryAreas.map((area) => injuryLabel[area]).join(", ")} /> : null}
      </ListSection>
      {profile.conditions.length > 0 && !profile.medicalOk ? <p className="rounded-group bg-grouped-2 p-4 text-callout shadow-card">Antes del primer entreno, consultá con un médico por lo que marcaste en salud.</p> : null}
    </div>
  );
}
