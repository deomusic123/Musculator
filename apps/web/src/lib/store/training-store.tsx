"use client";

import {
  clientCreateResponseSchema,
  clientListResponseSchema,
  trainingHistoryResponseSchema,
  trainingSessionSaveResponseSchema,
  type ClientProfile,
  type ClientProfileCreate,
  type PersistedTrainingSessionSummary,
  type TrainingRecoveryInputs,
  type TrainingSessionAnalysis,
  type TrainingSessionDraft,
} from "@musculator/contracts";
import {
  analyzeTrainingSession,
  createEntryFromCatalog,
  createTrainingTemplateSession,
} from "@musculator/domain";
import {
  createContext,
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useToast } from "@/components/ui/toast";
import { adjustMetric, duplicateLastSet, sessionTotals } from "@/lib/training/metrics";

/*
 * Single source of truth for the app: athletes, history, the workout draft and
 * the live workout. Every tab reads from here, so nothing is computed or
 * fetched twice and state survives tab switches and reloads (localStorage).
 */

const STORAGE_KEY = "musculator:workout:v2";
const CLIENT_KEY = "musculator:selected-client-id";
const DEFAULT_REST_SECONDS = 90;

type SetField = "reps" | "weightKg" | "rpe";

export interface LiveWorkout {
  startedAt: number;
  restEndsAt: number | null;
  restDuration: number;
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
  | { type: "recovery"; patch: Partial<TrainingRecoveryInputs> }
  | { type: "add-exercise"; slug: string }
  | { type: "remove-entry"; entryIndex: number }
  | { type: "move-entry"; entryIndex: number; direction: -1 | 1 }
  | { type: "add-set"; entryIndex: number }
  | { type: "remove-set"; entryIndex: number; setIndex: number }
  | { type: "update-set"; entryIndex: number; setIndex: number; field: SetField; delta: number }
  | { type: "start-live" }
  | { type: "toggle-set"; entryIndex: number; setIndex: number }
  | { type: "rest"; endsAt: number | null; duration?: number | undefined }
  | { type: "end-live" };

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

    case "recovery":
      return { ...state, session: { ...session, recoveryInputs: { ...session.recoveryInputs, ...action.patch } } };

    case "add-exercise": {
      const entry = createEntryFromCatalog(action.slug);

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
        session: { ...session, entries: session.entries.filter((_, index) => index !== action.entryIndex) },
        completed: completed.filter((_, index) => index !== action.entryIndex),
      };

    case "move-entry": {
      const target = action.entryIndex + action.direction;

      if (target < 0 || target >= session.entries.length) return state;

      const entries = [...session.entries];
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

    case "update-set":
      return {
        ...state,
        session: {
          ...session,
          entries: session.entries.map((entry, index) => {
            if (index !== action.entryIndex) return entry;

            return {
              ...entry,
              sets: entry.sets.map((set, setIndex) => {
                if (setIndex !== action.setIndex) return set;
                if (action.field === "reps") return { ...set, reps: adjustMetric(set.reps, action.delta, { min: 1, max: 50 }) };
                if (action.field === "weightKg") {
                  return { ...set, weightKg: adjustMetric(set.weightKg, action.delta, { min: 0, max: 500, precision: 1 }) };
                }
                return { ...set, rpe: adjustMetric(set.rpe, action.delta, { min: 1, max: 10 }) };
              }),
            };
          }),
        },
      };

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
      const live = state.live
        ? {
            ...state.live,
            restEndsAt: nextValue ? Date.now() + state.live.restDuration * 1000 : state.live.restEndsAt,
          }
        : null;

      return { ...state, completed: flags, live };
    }

    case "rest":
      return state.live
        ? {
            ...state,
            live: {
              ...state.live,
              restEndsAt: action.endsAt,
              restDuration: action.duration ?? state.live.restDuration,
            },
          }
        : state;

    case "end-live":
      return { ...state, live: null, completed: emptyCompletion(session) };
  }
}

async function readJson<T>(response: Response, parse: (raw: unknown) => T, fallback: string): Promise<T> {
  const raw = (await response.json().catch(() => null)) as unknown;

  if (!response.ok) {
    const message =
      typeof raw === "object" && raw && "error" in raw && typeof (raw as { error: unknown }).error === "string"
        ? (raw as { error: string }).error
        : fallback;

    throw new Error(/fetch failed|ECONNREFUSED|ENOTFOUND|network/i.test(message) ? "No se pudo conectar con la base de datos." : message);
  }

  return parse(raw);
}

export type FinishResult = "saved" | "preview" | "empty" | "needs-athlete" | "error";

interface TrainingStore {
  hydrated: boolean;
  storage: "supabase" | "noop";

  clients: ClientProfile[];
  clientsLoaded: boolean;
  selectedClient: ClientProfile | null;
  selectClient: (id: string) => void;
  createClient: (input: ClientProfileCreate) => Promise<ClientProfile | null>;
  isCreatingClient: boolean;

  history: PersistedTrainingSessionSummary[];
  historyLoading: boolean;
  refreshHistory: () => Promise<void>;

  session: TrainingSessionDraft;
  analysis: TrainingSessionAnalysis;
  totals: ReturnType<typeof sessionTotals>;
  completed: boolean[][];
  patchSession: (patch: Partial<Pick<TrainingSessionDraft, "title" | "notes">>) => void;
  setRecovery: (patch: Partial<TrainingRecoveryInputs>) => void;
  applyTemplate: (templateId: string) => void;
  addExercise: (slug: string) => void;
  removeEntry: (entryIndex: number) => void;
  moveEntry: (entryIndex: number, direction: -1 | 1) => void;
  addSet: (entryIndex: number) => void;
  removeSet: (entryIndex: number, setIndex: number) => void;
  updateSet: (entryIndex: number, setIndex: number, field: SetField, delta: number) => void;

  live: LiveWorkout | null;
  startWorkout: () => void;
  toggleSet: (entryIndex: number, setIndex: number) => void;
  setRest: (endsAt: number | null, duration?: number) => void;
  discardWorkout: () => void;
  finishWorkout: () => Promise<FinishResult>;
  logSession: () => Promise<FinishResult>;
  isSaving: boolean;

  athletesOpen: boolean;
  setAthletesOpen: (open: boolean) => void;
}

const TrainingStoreContext = createContext<TrainingStore | null>(null);

function initialWorkoutState(): WorkoutState {
  const session = createTrainingTemplateSession("pull-density");

  return { session, completed: emptyCompletion(session), live: null };
}

export function TrainingStoreProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [workout, dispatch] = useReducer(reducer, undefined, initialWorkoutState);
  const [hydrated, setHydrated] = useState(false);
  const [storage, setStorage] = useState<"supabase" | "noop">("noop");
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [clientsLoaded, setClientsLoaded] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [isCreatingClient, setIsCreatingClient] = useState(false);
  const [history, setHistory] = useState<PersistedTrainingSessionSummary[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [athletesOpen, setAthletesOpen] = useState(false);
  const historyRequest = useRef(0);

  const deferredSession = useDeferredValue(workout.session);
  const analysis = useMemo(() => analyzeTrainingSession(deferredSession), [deferredSession]);
  const totals = useMemo(() => sessionTotals(workout.session), [workout.session]);
  const selectedClient = clients.find((client) => client.id === selectedClientId) ?? null;

  /* ---- Persistence of the draft + live workout across reloads. */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);

      if (raw) {
        const stored = JSON.parse(raw) as WorkoutState;

        if (stored?.session?.entries?.length) {
          const completed = stored.session.entries.map((entry, index) =>
            entry.sets.map((_, setIndex) => Boolean(stored.completed?.[index]?.[setIndex])),
          );
          dispatch({ type: "hydrate", state: { session: stored.session, completed, live: stored.live ?? null } });
        }
      }

      setSelectedClientId(window.localStorage.getItem(CLIENT_KEY));
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }

    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workout));
    }
  }, [hydrated, workout]);

  useEffect(() => {
    if (!hydrated) return;

    if (selectedClientId) {
      window.localStorage.setItem(CLIENT_KEY, selectedClientId);
    } else {
      window.localStorage.removeItem(CLIENT_KEY);
    }
  }, [hydrated, selectedClientId]);

  /* ---- Athletes. */
  useEffect(() => {
    if (!hydrated) return;

    let cancelled = false;

    (async () => {
      try {
        const response = await fetch("/api/clients", { cache: "no-store" });
        const data = await readJson(response, (raw) => clientListResponseSchema.parse(raw), "No se pudieron leer los atletas.");

        if (cancelled) return;

        setClients(data.clients);
        setStorage(data.storage);
        setSelectedClientId((current) =>
          current && data.clients.some((client) => client.id === current) ? current : (data.clients[0]?.id ?? null),
        );
      } catch (error) {
        if (!cancelled) {
          toast(error instanceof Error ? error.message : "No se pudieron leer los atletas.", "error");
        }
      } finally {
        if (!cancelled) setClientsLoaded(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hydrated, toast]);

  const refreshHistory = useCallback(async () => {
    const requestId = ++historyRequest.current;

    if (!selectedClientId) {
      setHistory([]);
      return;
    }

    setHistoryLoading(true);

    try {
      const response = await fetch(`/api/training/sessions?clientId=${selectedClientId}`, { cache: "no-store" });
      const data = await readJson(response, (raw) => trainingHistoryResponseSchema.parse(raw), "No se pudo leer el historial.");

      if (requestId === historyRequest.current) {
        setHistory(data.sessions);
        setStorage(data.storage);
      }
    } catch (error) {
      if (requestId === historyRequest.current) {
        setHistory([]);
        toast(error instanceof Error ? error.message : "No se pudo leer el historial.", "error");
      }
    } finally {
      if (requestId === historyRequest.current) setHistoryLoading(false);
    }
  }, [selectedClientId, toast]);

  useEffect(() => {
    if (clientsLoaded) {
      void refreshHistory();
    }
  }, [clientsLoaded, refreshHistory]);

  const createClient = useCallback(
    async (input: ClientProfileCreate) => {
      setIsCreatingClient(true);

      try {
        const response = await fetch("/api/clients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = await readJson(response, (raw) => clientCreateResponseSchema.parse(raw), "No se pudo crear el atleta.");

        if (!data.client) {
          toast("Vista previa: configurá Supabase para guardar atletas.", "info");
          return null;
        }

        const created = data.client;
        setClients((current) => [created, ...current]);
        setSelectedClientId(created.id);
        toast(`${created.fullName} creado`);

        return created;
      } catch (error) {
        toast(error instanceof Error ? error.message : "No se pudo crear el atleta.", "error");
        return null;
      } finally {
        setIsCreatingClient(false);
      }
    },
    [toast],
  );

  /* ---- Saving. */
  const postSession = useCallback(
    async (session: TrainingSessionDraft): Promise<FinishResult> => {
      if (storage === "supabase" && !selectedClientId) {
        return "needs-athlete";
      }

      setIsSaving(true);

      try {
        const response = await fetch("/api/training/sessions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(selectedClientId ? { "x-client-id": selectedClientId } : {}),
          },
          body: JSON.stringify(session),
        });
        const data = await readJson(response, (raw) => trainingSessionSaveResponseSchema.parse(raw), "No se pudo guardar el entrenamiento.");

        if (data.storage === "supabase") {
          toast("Entrenamiento guardado");
          void refreshHistory();
          return "saved";
        }

        toast("Vista previa: el entrenamiento no se guardó", "info");
        return "preview";
      } catch (error) {
        toast(error instanceof Error ? error.message : "No se pudo guardar el entrenamiento.", "error");
        return "error";
      } finally {
        setIsSaving(false);
      }
    },
    [refreshHistory, selectedClientId, storage, toast],
  );

  const finishWorkout = useCallback(async (): Promise<FinishResult> => {
    const entries = workout.session.entries
      .map((entry, index) => ({ ...entry, sets: entry.sets.filter((_, setIndex) => workout.completed[index]?.[setIndex]) }))
      .filter((entry) => entry.sets.length > 0);

    if (entries.length === 0) {
      return "empty";
    }

    const result = await postSession({ ...workout.session, entries });

    if (result === "saved" || result === "preview") {
      dispatch({ type: "end-live" });
    }

    return result;
  }, [postSession, workout.completed, workout.session]);

  const logSession = useCallback(() => postSession(workout.session), [postSession, workout.session]);

  const value = useMemo<TrainingStore>(
    () => ({
      hydrated,
      storage,
      clients,
      clientsLoaded,
      selectedClient,
      selectClient: setSelectedClientId,
      createClient,
      isCreatingClient,
      history,
      historyLoading,
      refreshHistory,
      session: workout.session,
      analysis,
      totals,
      completed: workout.completed,
      patchSession: (patch) => dispatch({ type: "patch-session", patch }),
      setRecovery: (patch) => dispatch({ type: "recovery", patch }),
      applyTemplate: (templateId) => dispatch({ type: "replace-session", session: createTrainingTemplateSession(templateId) }),
      addExercise: (slug) => dispatch({ type: "add-exercise", slug }),
      removeEntry: (entryIndex) => dispatch({ type: "remove-entry", entryIndex }),
      moveEntry: (entryIndex, direction) => dispatch({ type: "move-entry", entryIndex, direction }),
      addSet: (entryIndex) => dispatch({ type: "add-set", entryIndex }),
      removeSet: (entryIndex, setIndex) => dispatch({ type: "remove-set", entryIndex, setIndex }),
      updateSet: (entryIndex, setIndex, field, delta) => dispatch({ type: "update-set", entryIndex, setIndex, field, delta }),
      live: workout.live,
      startWorkout: () => dispatch({ type: "start-live" }),
      toggleSet: (entryIndex, setIndex) => dispatch({ type: "toggle-set", entryIndex, setIndex }),
      setRest: (endsAt, duration) => dispatch({ type: "rest", endsAt, duration }),
      discardWorkout: () => dispatch({ type: "end-live" }),
      finishWorkout,
      logSession,
      isSaving,
      athletesOpen,
      setAthletesOpen,
    }),
    [
      analysis,
      athletesOpen,
      clients,
      clientsLoaded,
      createClient,
      finishWorkout,
      history,
      historyLoading,
      hydrated,
      isCreatingClient,
      isSaving,
      logSession,
      refreshHistory,
      selectedClient,
      storage,
      totals,
      workout,
    ],
  );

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
