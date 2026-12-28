"use client";

import {
  appStateSchema,
  emptyProfile,
  type AppState,
  type DayLog,
  type Machine,
  type Meal,
  type PersistedTrainingSessionSummary,
  type Profile,
  type Reminders,
  type Routine,
  type TrainingSessionAnalysis,
  type TrainingSessionDraft,
  type TrainingSessionEntry,
  type WorkoutDraftSet,
  type WorkoutRecord,
} from "@musculator/contracts";
import {
  analyzeTrainingSession,
  createEntryFromCatalog,
  aimRange,
  createSession,
  dayKey,
  findPlan,
  heavyFirst,
  latestWeight,
  needsCaution,
  newRecords,
  nextPlanDay,
  PAIR_SECONDS,
  planDayFor,
  personalTargets,
  pushLast,
  realReadiness,
  restSeconds,
  suggestedReminders,
  suggestNext,
  type PersonalTargets,
  type Plan,
  type PersonalRecord,
  type Readiness,
  type Suggestion,
} from "@musculator/domain";
import { createContext, useCallback, useContext, useDeferredValue, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { useToast } from "@/components/ui/toast";
import { duplicateLastSet, sessionTotals, summarizeRecord } from "@/lib/training/metrics";

/*
 * Fuente unica de la app. Cada cambio se aplica en el telefono al instante y
 * queda en una cola guardada; la cola se vacia contra el servidor cuando hay
 * señal. Los ids los crea el telefono, asi que reintentar no duplica nada.
 */

const STORAGE_KEY = "musculator:workout:v3";
const DATA_KEY = "musculator:data:v1";
const QUEUE_KEY = "musculator:queue:v1";
const DEFAULT_REST_SECONDS = 120;

export type SetField = "reps" | "weightKg" | "rpe" | "durationMinutes";

export interface LiveWorkout {
  startedAt: number;
  restEndsAt: number | null;
  restDuration: number;
  /** Ejercicio que se esta descansando y los segundos que la persona le suma o resta. */
  restSlug?: string | undefined;
  restShift?: Record<string, number> | undefined;
}

interface WorkoutState {
  session: TrainingSessionDraft;
  /** completed[entryIndex][setIndex], kept parallel to session.entries. */
  completed: boolean[][];
  live: LiveWorkout | null;
}

type Action =
  | { type: "hydrate"; state: WorkoutState }
  | { type: "replace-session"; session: TrainingSessionDraft }
  | { type: "patch-session"; patch: Partial<Pick<TrainingSessionDraft, "title" | "notes">> }
  | { type: "add-exercise"; entry: TrainingSessionEntry }
  | { type: "remove-entry"; entryIndex: number }
  | { type: "move-entry"; entryIndex: number; direction: -1 | 1 }
  | { type: "add-set"; entryIndex: number }
  | { type: "remove-set"; entryIndex: number; setIndex: number }
  | { type: "start-live" }
  | { type: "set-value"; entryIndex: number; setIndex: number; field: SetField; value: number }
  | { type: "toggle-set"; entryIndex: number; setIndex: number }
  | { type: "rest"; endsAt: number | null; duration?: number | undefined }
  | { type: "end-live" };

/** Mover o sacar un ejercicio deshace su biserie. */
function unpair(entries: TrainingSessionEntry[], at: number) {
  return entries.map((entry, index) => (entry.pair && (index === at || index === at - 1) ? { ...entry, pair: false } : entry));
}

/** El otro ejercicio de la biserie, o -1. */
export function pairOf(entries: TrainingSessionEntry[], at: number) {
  if (entries[at]?.pair && entries[at + 1]) return at + 1;

  return entries[at - 1]?.pair ? at - 1 : -1;
}

function emptyCompletion(session: TrainingSessionDraft) {
  return session.entries.map((entry) => entry.sets.map(() => false));
}

function reducer(state: WorkoutState, action: Action): WorkoutState {
  const { session, completed } = state;

  switch (action.type) {
    case "hydrate":
      return action.state;

    case "replace-session":
      return { ...state, session: action.session, completed: emptyCompletion(action.session) };

    case "patch-session":
      return { ...state, session: { ...session, ...action.patch } };

    case "add-exercise": {
      const { entry } = action;

      return {
        ...state,
        session: { ...session, entries: [...session.entries, entry] },
        completed: [...completed, entry.sets.map(() => false)],
      };
    }

    case "remove-entry":
      if (session.entries.length <= 1) return state;

      return {
        ...state,
        session: { ...session, entries: unpair(session.entries, action.entryIndex).filter((_, index) => index !== action.entryIndex) },
        completed: completed.filter((_, index) => index !== action.entryIndex),
      };

    case "move-entry": {
      const target = action.entryIndex + action.direction;

      if (target < 0 || target >= session.entries.length) return state;

      const entries = [...unpair(unpair(session.entries, action.entryIndex), target)];
      const flags = [...completed];
      [entries[action.entryIndex], entries[target]] = [entries[target]!, entries[action.entryIndex]!];
      [flags[action.entryIndex], flags[target]] = [flags[target] ?? [], flags[action.entryIndex] ?? []];

      return { ...state, session: { ...session, entries }, completed: flags };
    }

    case "add-set":
      return {
        ...state,
        session: {
          ...session,
          entries: session.entries.map((entry, index) =>
            index === action.entryIndex ? { ...entry, sets: duplicateLastSet(entry.sets) } : entry,
          ),
        },
        completed: completed.map((flags, index) => (index === action.entryIndex ? [...flags, false] : flags)),
      };

    case "remove-set": {
      const entry = session.entries[action.entryIndex];

      if (!entry || entry.sets.length <= 1) return state;

      return {
        ...state,
        session: {
          ...session,
          entries: session.entries.map((current, index) =>
            index === action.entryIndex
              ? { ...current, sets: current.sets.filter((_, setIndex) => setIndex !== action.setIndex) }
              : current,
          ),
        },
        completed: completed.map((flags, index) =>
          index === action.entryIndex ? flags.filter((_, setIndex) => setIndex !== action.setIndex) : flags,
        ),
      };
    }

    case "set-value": {
      const target = session.entries[action.entryIndex]?.sets[action.setIndex];
      if (!target) return state;
      const limits = { reps: [1, 100], weightKg: [0, 500], rpe: [1, 10], durationMinutes: [0.5, 240] } as const;
      const [min, max] = limits[action.field];
      const value = Math.min(Math.max(action.value, min), max);
      const next = action.field === "weightKg" || action.field === "durationMinutes" ? Math.round(value * 100) / 100 : Math.round(value);

      return {
        ...state,
        session: {
          ...session,
          entries: session.entries.map((entry, index) =>
            index !== action.entryIndex
              ? entry
              : {
                  ...entry,
                  sets: entry.sets.map((set, setIndex) => {
                    // Cambiar el peso arrastra a las series siguientes que tenian el mismo y no se hicieron.
                    const follows = action.field === "weightKg" && setIndex > action.setIndex && set.weightKg === target.weightKg && !completed[index]?.[setIndex];
                    return setIndex === action.setIndex || follows ? { ...set, [action.field]: next } : set;
                  }),
                },
          ),
        },
      };
    }

    case "start-live":
      return {
        ...state,
        completed: emptyCompletion(session),
        live: { startedAt: Date.now(), restEndsAt: null, restDuration: DEFAULT_REST_SECONDS },
      };

    case "toggle-set": {
      const nextValue = !completed[action.entryIndex]?.[action.setIndex];
      const flags = session.entries.map((entry, index) =>
        entry.sets.map((_, setIndex) =>
          index === action.entryIndex && setIndex === action.setIndex ? nextValue : (completed[index]?.[setIndex] ?? false),
        ),
      );
      const { slug, sets } = session.entries[action.entryIndex]!;
      const mate = pairOf(session.entries, action.entryIndex);
      // En la biserie se descansa al terminar los dos: al otro se pasa enseguida.
      const quick = mate > action.entryIndex && !flags[mate]?.[action.setIndex] && flags[mate]?.[action.setIndex] !== undefined;
      const rest = quick ? PAIR_SECONDS : Math.max(15, restSeconds(slug, sets[action.setIndex]?.reps) + (state.live?.restShift?.[slug] ?? 0));
      const live = state.live && nextValue ? { ...state.live, restEndsAt: Date.now() + rest * 1000, restDuration: rest, restSlug: quick ? undefined : slug } : state.live;

      return { ...state, completed: flags, live };
    }

    case "rest": {
      const { live } = state;
      const slug = live?.restSlug;
      const shift = live && slug && action.duration !== undefined ? action.duration - live.restDuration : 0;

      return live
        ? {
            ...state,
            live: {
              ...live,
              ...(slug && shift ? { restShift: { ...live.restShift, [slug]: (live.restShift?.[slug] ?? 0) + shift } } : {}),
              restEndsAt: action.endsAt,
              restDuration: action.duration ?? live.restDuration,
            },
          }
        : state;
    }

    case "end-live":
      return { ...state, session: { ...session, notes: undefined }, live: null, completed: emptyCompletion(session) };
  }
}

/* ---------------------------------------------------------------- Datos */

type Collection = "workouts" | "meals" | "machines" | "routines";
type DocKind = "workout" | "meal" | "machine" | "routine" | "day" | "profile" | "reminders";

type Mutation = { method: "PUT"; kind: DocKind; body: unknown } | { method: "DELETE"; kind: DocKind; id: string };

const collectionOf: Partial<Record<DocKind, Collection>> = { workout: "workouts", meal: "meals", machine: "machines", routine: "routines" };

const emptyData: AppState = {
  account: null,
  profile: emptyProfile,
  reminders: null,
  workouts: [],
  meals: [],
  days: [],
  machines: [],
  routines: [],
  ai: { enabled: false, spentUsd: 0, limitUsd: 0 },
};

function applyMutation(data: AppState, mutation: Mutation): AppState {
  const collection = collectionOf[mutation.kind];

  if (mutation.method === "DELETE") {
    if (!collection) return data;
    return { ...data, [collection]: (data[collection] as { id: string }[]).filter((item) => item.id !== mutation.id) };
  }
  if (mutation.kind === "reminders") return { ...data, reminders: mutation.body as Reminders };
  if (mutation.kind === "profile") return { ...data, profile: mutation.body as Profile };
  if (mutation.kind === "day") {
    const day = mutation.body as DayLog;
    return { ...data, days: [day, ...data.days.filter((item) => item.day !== day.day)] };
  }
  if (!collection) return data;
  const body = mutation.body as { id: string };
  const next = [body, ...(data[collection] as { id: string }[]).filter((item) => item.id !== body.id)];
  const at = (item: unknown) => (item as { startedAt?: string; eatenAt?: string; createdAt?: string }).startedAt ?? (item as { eatenAt?: string }).eatenAt ?? (item as { createdAt: string }).createdAt;

  return { ...data, [collection]: next.sort((left, right) => at(right).localeCompare(at(left))) };
}

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStored(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sin espacio: el servidor sigue siendo la copia buena.
  }
}

/** randomUUID solo existe en HTTPS; esto tambien anda probando por la red local. */
export function newId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export type FinishResult = { status: "empty" } | { status: "saved"; record: WorkoutRecord; records: PersonalRecord[] };

export interface PlannedExercise {
  slug: string;
  sets?: number | undefined;
  reps?: number | undefined;
  exact?: WorkoutDraftSet[] | undefined;
  /** Primera serie pesada y las demas 10% abajo, si hay historial y nivel para eso. */
  heavy?: boolean | undefined;
  /** Biserie con el que sigue. */
  pair?: boolean | undefined;
}

interface TrainingStore {
  hydrated: boolean;
  /** Ya hay datos del servidor o de la copia del telefono. */
  loaded: boolean;
  pending: number;
  data: AppState;
  refresh: () => Promise<void>;

  history: PersistedTrainingSessionSummary[];
  today: string;
  day: DayLog;
  saveDay: (patch: Partial<Omit<DayLog, "day">>) => void;
  saveProfile: (profile: Profile) => void;
  reminders: Reminders;
  saveReminders: (reminders: Reminders) => void;
  saveMeal: (meal: Meal) => void;
  saveMachine: (machine: Machine) => void;
  saveRoutine: (routine: Routine) => void;
  saveWorkout: (record: WorkoutRecord) => PersonalRecord[];
  removeDoc: (kind: "workout" | "meal" | "machine" | "routine", id: string) => void;
  weightKg: number | null;
  targets: PersonalTargets | null;
  readiness: Readiness;

  session: TrainingSessionDraft;
  analysis: TrainingSessionAnalysis;
  totals: ReturnType<typeof sessionTotals>;
  completed: boolean[][];
  patchSession: (patch: Partial<Pick<TrainingSessionDraft, "title" | "notes">>) => void;
  loadPlan: (title: string, exercises: PlannedExercise[]) => void;
  /** El plan que sigue y el dia que toca. */
  plan: { plan: Plan; day: number } | null;
  followPlan: (plan: Plan | null) => void;
  loadPlanDay: (plan: Plan, day: number) => void;
  suggestionFor: (slug: string, aim?: number) => Suggestion;
  addExercise: (slug: string) => void;
  removeEntry: (entryIndex: number) => void;
  moveEntry: (entryIndex: number, direction: -1 | 1) => void;
  addSet: (entryIndex: number) => void;
  removeSet: (entryIndex: number, setIndex: number) => void;
  setValue: (entryIndex: number, setIndex: number, field: SetField, value: number) => void;

  live: LiveWorkout | null;
  startWorkout: () => void;
  toggleSet: (entryIndex: number, setIndex: number) => void;
  setRest: (endsAt: number | null, duration?: number) => void;
  discardWorkout: () => void;
  finishWorkout: () => FinishResult;
  logSession: (startedAt: Date) => PersonalRecord[];

  profileOpen: boolean;
  setProfileOpen: (open: boolean) => void;
}

const TrainingStoreContext = createContext<TrainingStore | null>(null);

function initialWorkoutState(): WorkoutState {
  const plan = findPlan("cuerpo-entero-3")!;
  const session = createSession(plan.days[0]!.name, plan.days[0]!.rows.map(([slug]) => createEntryFromCatalog(slug)));

  return { session, completed: emptyCompletion(session), live: null };
}

export function TrainingStoreProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [workout, dispatch] = useReducer(reducer, undefined, initialWorkoutState);
  const [hydrated, setHydrated] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [data, setData] = useState<AppState>(emptyData);
  const [pending, setPending] = useState(0);
  const [today, setToday] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const queue = useRef<Mutation[]>([]);
  const flushing = useRef(false);
  const mutations = useRef(0);

  const deferredSession = useDeferredValue(workout.session);
  const analysis = useMemo(() => analyzeTrainingSession(deferredSession), [deferredSession]);
  const totals = useMemo(() => sessionTotals(workout.session), [workout.session]);
  const history = useMemo(() => data.workouts.map(summarizeRecord), [data.workouts]);
  const weightKg = useMemo(() => latestWeight(data.days) ?? data.profile.weightKg, [data.days, data.profile.weightKg]);
  const targets = useMemo(() => personalTargets({ profile: data.profile, meals: data.meals, days: data.days }), [data.profile, data.meals, data.days]);
  const reminders = useMemo(() => data.reminders ?? suggestedReminders(data.profile), [data.reminders, data.profile]);
  const day = useMemo<DayLog>(
    () => data.days.find((item) => item.day === today) ?? { day: today, waterMl: 0, sleepHours: null, weightKg: null, pain: null },
    [data.days, today],
  );
  const plannedKey = deferredSession.entries.map((entry) => entry.slug).join(",");
  const readiness = useMemo(() => realReadiness(data.workouts, plannedKey.split(","), day.sleepHours), [data.workouts, plannedKey, day.sleepHours]);

  /* ---- Cola de cambios. */
  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;

    try {
      while (queue.current.length > 0) {
        const mutation = queue.current[0]!;
        let response: Response;
        try {
          response =
            mutation.method === "PUT"
              ? await fetch(`/api/data/${mutation.kind}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(mutation.body) })
              : await fetch(`/api/data/${mutation.kind}?id=${mutation.id}`, { method: "DELETE" });
        } catch {
          return; // Sin señal: queda en la cola.
        }
        if (response.status === 401) {
          window.location.assign("/sign-in");
          return;
        }
        if (response.status >= 500 || response.status === 429) return;
        if (!response.ok) toast("Un cambio no se pudo guardar porque tenía datos inválidos.", "error");
        queue.current = queue.current.filter((item) => item !== mutation);
        writeStored(QUEUE_KEY, queue.current);
        setPending(queue.current.length);
      }
    } finally {
      flushing.current = false;
    }
  }, [toast]);

  const mutate = useCallback(
    (mutation: Mutation) => {
      setData((current) => applyMutation(current, mutation));
      mutations.current += 1;
      queue.current = [...queue.current, mutation];
      writeStored(QUEUE_KEY, queue.current);
      setPending(queue.current.length);
      void flush();
    },
    [flush],
  );

  const refresh = useCallback(async () => {
    await flush();
    const before = mutations.current;
    try {
      const response = await fetch("/api/state", { cache: "no-store" });
      if (response.status === 401) {
        window.location.assign("/sign-in");
        return;
      }
      if (!response.ok) return;
      const fresh = appStateSchema.parse(await response.json());
      // Si se cargo algo mientras viajaba la respuesta, ya es vieja: gana lo del telefono.
      if (mutations.current !== before) return;
      // Lo que todavia no se envio gana sobre lo que dice el servidor.
      setData(queue.current.reduce(applyMutation, fresh));
      setLoaded(true);
    } catch {
      // Sin señal se sigue con la copia del telefono.
    }
  }, [flush]);

  /* ---- Arranque: primero el telefono, despues el servidor. */
  useEffect(() => {
    const stored = readStored<WorkoutState | null>(STORAGE_KEY, null);
    if (stored?.session?.entries?.length) {
      const completed = stored.session.entries.map((entry, index) => entry.sets.map((_, setIndex) => Boolean(stored.completed?.[index]?.[setIndex])));
      dispatch({ type: "hydrate", state: { session: stored.session, completed, live: stored.live ?? null } });
    }
    const cached = appStateSchema.safeParse(readStored<unknown>(DATA_KEY, null));
    if (cached.success) {
      setData(cached.data);
      setLoaded(true);
    }
    queue.current = readStored<Mutation[]>(QUEUE_KEY, []);
    setPending(queue.current.length);
    setToday(dayKey(new Date()));
    setHydrated(true);
    void refresh();

    const wake = () => {
      if (document.visibilityState !== "visible") return;
      setToday(dayKey(new Date()));
      void refresh();
    };
    const online = () => void refresh();
    const timer = window.setInterval(() => {
      // Con la app abierta a medianoche, el agua tiene que pasar al dia nuevo.
      setToday(dayKey(new Date()));
      if (queue.current.length > 0) void flush();
    }, 30_000);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", online);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", online);
    };
  }, [flush, refresh]);

  useEffect(() => {
    if (hydrated) writeStored(STORAGE_KEY, workout);
  }, [hydrated, workout]);

  useEffect(() => {
    if (loaded) writeStored(DATA_KEY, data);
  }, [loaded, data]);

  /* ---- Plan: cada ejercicio llega con el peso que toca segun el historial. */
  const buildEntry = useCallback(
    ({ slug, sets, reps, exact, heavy, pair }: PlannedExercise, workouts = data.workouts): TrainingSessionEntry => {
      const base = createEntryFromCatalog(slug);
      if (exact?.length) return { ...base, sets: exact };
      const suggestion = suggestNext(workouts, slug, data.profile.goal, Date.now(), data.profile, reps);
      const source = suggestion.sets.length > 0 ? suggestion.sets : base.sets;
      const timed = source[0]?.durationMinutes !== undefined;
      const count = sets ?? source.length;

      const planned = Array.from({ length: count }, (_, index) => {
        const set = { ...(source[index] ?? source.at(-1)!) };
        if (reps === undefined) return set;
        return timed ? { ...set, durationMinutes: reps } : { ...set, reps: suggestion.sets.length > 0 ? (set.reps ?? reps) : reps };
      });
      // Despues de una pausa o de bajar el peso, todas las series iguales.
      const strong = heavy && !needsCaution(data.profile) && data.profile.injuryAreas.length === 0 && (suggestion.action === "repetir" || suggestion.action === "subir");

      return { ...base, ...(pair ? { pair } : {}), ...(reps !== undefined && !timed ? { aim: reps } : {}), sets: pushLast(slug, strong ? heavyFirst(slug, planned, aimRange(slug, data.profile.goal, reps)[0]) : planned, data.profile) };
    },
    [data.workouts, data.profile],
  );

  const loadPlan = useCallback(
    (title: string, exercises: PlannedExercise[]) => {
      dispatch({ type: "replace-session", session: createSession(title.slice(0, 80), exercises.map((item) => buildEntry(item))) });
    },
    [buildEntry],
  );

  const loadPlanDay = useCallback(
    (plan: Plan, day: number, workouts?: WorkoutRecord[]) => {
      const rows = planDayFor(plan, day, data.profile);
      if (rows.length === 0) return;
      dispatch({ type: "replace-session", session: { ...createSession(plan.days[day]!.name, rows.map((row) => buildEntry(row, workouts))), plan: { id: plan.id, day } } });
    },
    [buildEntry, data.profile],
  );
  const activePlan = useMemo(() => {
    const plan = findPlan(data.profile.plan?.id);
    return plan ? { plan, day: nextPlanDay(plan, data.profile.plan!.startedAt, data.workouts) } : null;
  }, [data.profile.plan, data.workouts]);

  const saveWorkout = useCallback(
    (record: WorkoutRecord) => {
      const records = newRecords(
        data.workouts.filter((item) => item.id !== record.id && item.startedAt < record.startedAt),
        record,
      );
      mutate({ method: "PUT", kind: "workout", body: record });
      return records;
    },
    [data.workouts, mutate],
  );

  const toRecord = (entries: TrainingSessionEntry[], startedAt: Date, durationSeconds?: number): WorkoutRecord => ({
    id: newId(),
    title: workout.session.title.trim() || "Entrenamiento",
    startedAt: startedAt.toISOString(),
    ...(durationSeconds ? { durationSeconds } : {}),
    ...(workout.session.notes?.trim() ? { notes: workout.session.notes.trim().slice(0, 500) } : {}),
    entries: entries.map(({ slug, name, sets }) => ({ slug, name, sets })),
    ...(workout.session.plan ? { plan: workout.session.plan } : {}),
  });

  /** Terminado un dia del plan, queda cargado el que sigue con los pesos ya al dia. */
  const advance = (record: WorkoutRecord) => {
    const following = data.profile.plan;
    const plan = findPlan(following?.id);
    if (!following || !plan || record.plan?.id !== plan.id) return;
    const workouts = [record, ...data.workouts];
    loadPlanDay(plan, nextPlanDay(plan, following.startedAt, workouts), workouts);
  };

  const finishWorkout = (): FinishResult => {
    const entries = workout.session.entries
      .map((entry, index) => ({ ...entry, sets: entry.sets.filter((_, setIndex) => workout.completed[index]?.[setIndex]) }))
      .filter((entry) => entry.sets.length > 0);
    if (entries.length === 0 || !workout.live) return { status: "empty" };
    const seconds = Math.min(Math.round((Date.now() - workout.live.startedAt) / 1000), 6 * 3600);
    const record = toRecord(entries, new Date(workout.live.startedAt), seconds);
    const records = saveWorkout(record);
    dispatch({ type: "end-live" });
    advance(record);

    return { status: "saved", record, records };
  };

  const value: TrainingStore = {
    hydrated,
    loaded,
    pending,
    data,
    refresh,
    history,
    today,
    day,
    saveDay: (patch) => {
      if (today) mutate({ method: "PUT", kind: "day", body: { ...day, ...patch } });
    },
    reminders,
    saveReminders: (next) => mutate({ method: "PUT", kind: "reminders", body: next }),
    saveProfile: (profile) => mutate({ method: "PUT", kind: "profile", body: profile }),
    saveMeal: (meal) => mutate({ method: "PUT", kind: "meal", body: meal }),
    saveMachine: (machine) => mutate({ method: "PUT", kind: "machine", body: machine }),
    saveRoutine: (routine) => mutate({ method: "PUT", kind: "routine", body: routine }),
    saveWorkout,
    removeDoc: (kind, id) => mutate({ method: "DELETE", kind, id }),
    weightKg,
    targets,
    readiness,
    session: workout.session,
    analysis,
    totals,
    completed: workout.completed,
    patchSession: (patch) => dispatch({ type: "patch-session", patch }),
    loadPlan,
    plan: activePlan,
    followPlan: (plan) => {
      mutate({ method: "PUT", kind: "profile", body: { ...data.profile, plan: plan ? { id: plan.id, startedAt: new Date().toISOString() } : null } });
      if (plan) loadPlanDay(plan, 0);
    },
    loadPlanDay: (plan, day) => loadPlanDay(plan, day),
    suggestionFor: (slug, aim) => suggestNext(data.workouts, slug, data.profile.goal, Date.now(), data.profile, aim),
    addExercise: (slug) => dispatch({ type: "add-exercise", entry: buildEntry({ slug }) }),
    removeEntry: (entryIndex) => dispatch({ type: "remove-entry", entryIndex }),
    moveEntry: (entryIndex, direction) => dispatch({ type: "move-entry", entryIndex, direction }),
    addSet: (entryIndex) => dispatch({ type: "add-set", entryIndex }),
    removeSet: (entryIndex, setIndex) => dispatch({ type: "remove-set", entryIndex, setIndex }),
    setValue: (entryIndex, setIndex, field, next) => dispatch({ type: "set-value", entryIndex, setIndex, field, value: next }),
    live: workout.live,
    startWorkout: () => dispatch({ type: "start-live" }),
    toggleSet: (entryIndex, setIndex) => dispatch({ type: "toggle-set", entryIndex, setIndex }),
    setRest: (endsAt, duration) => dispatch({ type: "rest", endsAt, duration }),
    discardWorkout: () => dispatch({ type: "end-live" }),
    finishWorkout,
    logSession: (startedAt) => {
      const record = toRecord(workout.session.entries, startedAt);
      const records = saveWorkout(record);
      advance(record);
      return records;
    },
    profileOpen,
    setProfileOpen,
  };

  return <TrainingStoreContext.Provider value={value}>{children}</TrainingStoreContext.Provider>;
}

export function useTraining() {
  const context = useContext(TrainingStoreContext);

  if (!context) {
    throw new Error("useTraining debe usarse dentro de TrainingStoreProvider.");
  }

  return context;
}

/** Re-renders every second while `active`; returns Date.now(). */
export function useNow(active: boolean, intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;

    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);

    return () => window.clearInterval(id);
  }, [active, intervalMs]);

  return now;
}
