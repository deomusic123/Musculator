"use client";

import { findExercise, weightStep, type PersonalRecord } from "@musculator/domain";
import type { WorkoutRecord } from "@musculator/contracts";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ProgressRing } from "@/components/charts/rings";
import { ExercisePickerSheet } from "@/components/sheets/exercise-picker";
import { SetEditor } from "@/components/training/set-editor";
import { Button } from "@/components/ui/button";
import { IconCheck, IconChevronDown, IconPlay, IconPlus, IconTrophy } from "@/components/ui/icons";
import { ActionSheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { useNow, useTraining } from "@/lib/store/training-store";
import { describeSets, formatDuration, formatKg, formatNumber, formatRelativeDay, formatVolume } from "@/lib/training/metrics";
import { cn, haptic } from "@/lib/ui/cn";
import { playRestOver, unlockSound } from "@/lib/ui/sound";

function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;

    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      try {
        sentinel = await navigator.wakeLock.request("screen");
      } catch {
        sentinel = null;
      }

      if (cancelled) void sentinel?.release();
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") void acquire();
    };

    void acquire();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      void sentinel?.release();
    };
  }, [active]);
}

export function LiveScreen() {
  const router = useRouter();
  const toast = useToast();
  const {
    hydrated,
    live,
    session,
    totals,
    completed,
    toggleSet,
    addSet,
    setRest,
    startWorkout,
    discardWorkout,
    finishWorkout,
    data,
    suggestionFor,
    patchSession,
  } = useTraining();
  const now = useNow(Boolean(live), 500);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [summary, setSummary] = useState<{ record: WorkoutRecord; records: PersonalRecord[] } | null>(null);
  const restWasRunning = useRef(false);

  useWakeLock(Boolean(live));

  const restRemaining = live?.restEndsAt ? Math.max(Math.ceil((live.restEndsAt - now) / 1000), 0) : 0;
  const resting = restRemaining > 0;

  useEffect(() => {
    if (restWasRunning.current && !resting && live?.restEndsAt) {
      haptic([60, 40, 60]);
      playRestOver();
      setRest(null);
    }

    restWasRunning.current = resting;
  }, [live?.restEndsAt, resting, setRest]);

  if (!hydrated) {
    return <div className="theme-dark min-h-dvh bg-black" />;
  }

  if (summary) {
    return <Summary {...summary} onClose={() => router.replace("/")} />;
  }

  if (!live) {
    return (
      <div className="theme-dark flex min-h-dvh flex-col bg-black px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-[calc(env(safe-area-inset-bottom)+20px)] text-label">
        <button type="button" onClick={() => router.push("/")} className="pressable -ml-1 self-start text-body text-tint">
          Cancelar
        </button>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-tint-soft text-tint">
            <IconPlay size={34} />
          </span>
          <p className="text-title1 font-bold">{session.title}</p>
          <p className="text-subhead text-label-2">
            {totals.exercises} ejercicios · {totals.sets} series · {formatVolume(totals.volume)}
          </p>
        </div>
        <Button
          size="lg"
          block
          onClick={() => {
            unlockSound();
            startWorkout();
          }}
        >
          Empezar
        </Button>
      </div>
    );
  }

  const doneSets = completed.flat().filter(Boolean).length;
  const doneVolume = session.entries.reduce(
    (sum, entry, entryIndex) =>
      sum +
      entry.sets.reduce(
        (inner, set, setIndex) => inner + (completed[entryIndex]?.[setIndex] ? (set.reps ?? 0) * (set.weightKg ?? 0) : 0),
        0,
      ),
    0,
  );
  const currentEntry = session.entries.findIndex((entry, entryIndex) => entry.sets.some((_, setIndex) => !completed[entryIndex]?.[setIndex]));

  const finish = () => {
    const result = finishWorkout();

    if (result.status === "empty") {
      toast("Marcá al menos una serie como hecha", "error");
      return;
    }
    window.scrollTo({ top: 0 });
    setSummary(result);
  };

  return (
    <div className="theme-dark min-h-dvh bg-black text-label">
      {/* Top bar */}
      <header className="material hairline-b sticky top-0 z-30 pt-safe">
        <div className="mx-auto flex h-12 max-w-[680px] items-center justify-between px-4">
          <button
            type="button"
            onClick={() => router.push("/")}
            aria-label="Minimizar entrenamiento"
            className="pressable flex h-8 w-8 items-center justify-center rounded-full bg-fill-3 text-label"
          >
            <IconChevronDown size={18} strokeWidth={2.4} />
          </button>
          <span className="numeric text-headline font-semibold tabular-nums text-ios-yellow">
            {formatDuration((now - live.startedAt) / 1000)}
          </span>
          <button
            type="button"
            onClick={() => setFinishOpen(true)}
            className="pressable rounded-full bg-tint px-4 py-1.5 text-subhead font-semibold text-tint-contrast disabled:opacity-50"
          >
            Terminar
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-[680px] gap-4 px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+180px)]">
        <div>
          <h1 className="text-title1 font-bold">{session.title}</h1>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <LiveStat label="Series" value={`${doneSets}/${totals.sets}`} />
            <LiveStat label="Volumen" value={formatVolume(doneVolume)} />
            <LiveStat label="Progreso" value={`${Math.round((doneSets / Math.max(totals.sets, 1)) * 100)}%`} />
          </div>
        </div>

        {session.entries.map((entry, entryIndex) => {
          const flags = completed[entryIndex] ?? [];
          const done = flags.filter(Boolean).length;
          const isCurrent = entryIndex === currentEntry;
          const isDone = done === entry.sets.length;
          const suggestion = suggestionFor(entry.slug);
          const machine = data.machines.find((item) => item.settings && item.slugs.includes(entry.slug));
          const last = suggestion.last;

          return (
            <section
              key={`${entry.slug}-${entryIndex}`}
              className={cn(
                "overflow-hidden rounded-card bg-grouped-2 transition-shadow",
                isCurrent && "ring-2 ring-tint",
              )}
            >
              <div className="flex items-center gap-3 p-4 pb-2">
                <span
                  className={cn(
                    "numeric flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-subhead font-bold",
                    isDone ? "bg-tint text-tint-contrast" : "bg-fill-3 text-label-2",
                  )}
                >
                  {isDone ? <IconCheck size={16} strokeWidth={3} /> : entryIndex + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-headline font-semibold">{entry.name}</p>
                  <p className="text-footnote text-label-2">{describeSets(entry.sets)}</p>
                </div>
                <span className="numeric text-subhead font-semibold text-label-2">
                  {done}/{entry.sets.length}
                </span>
              </div>

              <div className="mx-4 mb-2 grid gap-1 rounded-[12px] bg-fill-4 px-3 py-2 text-footnote text-label-2">
                {last ? (
                  <p>
                    <span className="font-semibold text-label">Última vez</span> ({formatRelativeDay(last.at).toLowerCase()}):{" "}
                    {last.sets.map((set) => (set.durationMinutes ? `${formatNumber(set.durationMinutes)} min` : `${formatKg(set.weightKg ?? 0)}×${set.reps ?? 0}`)).join(", ")}
                  </p>
                ) : null}
                <p>{suggestion.reason}</p>
                {machine ? (
                  <p>
                    <span className="font-semibold text-label">{machine.name}:</span> {machine.settings}
                  </p>
                ) : null}
              </div>

              <ul>
                {entry.sets.map((set, setIndex) => {
                  const key = `${entryIndex}-${setIndex}`;
                  const isComplete = Boolean(flags[setIndex]);
                  const isOpen = expanded === key;

                  return (
                    <li key={key} className="hairline-t mx-4">
                      <div className="flex items-center gap-3 py-2.5">
                        <button
                          type="button"
                          aria-label={isComplete ? `Desmarcar serie ${setIndex + 1}` : `Completar serie ${setIndex + 1}`}
                          aria-pressed={isComplete}
                          onClick={() => {
                            haptic(isComplete ? 6 : 14);
                            unlockSound();
                            toggleSet(entryIndex, setIndex);
                            if (!isComplete && isOpen) setExpanded(null);
                          }}
                          className={cn(
                            "pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                            isComplete ? "border-tint bg-tint text-tint-contrast" : "border-fill text-label-3",
                          )}
                        >
                          <IconCheck size={20} strokeWidth={3} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpanded(isOpen ? null : key)}
                          aria-expanded={isOpen}
                          className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
                        >
                          <span className={cn("min-w-0", isComplete && "opacity-50")}>
                            <span className="block text-caption1 font-medium uppercase tracking-wide text-label-2">
                              Serie {setIndex + 1}
                            </span>
                            <span className="numeric block text-title3 font-bold">
                              {set.durationMinutes
                                ? `${formatNumber(set.durationMinutes)} min`
                                : !set.weightKg && findExercise(entry.slug)?.equipment !== "Peso corporal"
                                  ? `Elegí peso × ${set.reps ?? 0}`
                                  : `${formatKg(set.weightKg ?? 0)} kg × ${set.reps ?? 0}`}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            {set.rpe ? (
                              <span className="rounded-full bg-fill-3 px-2 py-0.5 text-caption1 font-semibold text-label-2">
                                RPE {set.rpe}
                              </span>
                            ) : null}
                            <IconChevronDown
                              size={16}
                              strokeWidth={2.4}
                              className={cn("text-label-3 transition-transform", isOpen && "rotate-180")}
                            />
                          </span>
                        </button>
                      </div>
                      <AnimatePresence initial={false}>
                        {isOpen ? (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
                            className="overflow-hidden"
                          >
                            <div className="pt-1 pb-4">
                              <SetEditor entryIndex={entryIndex} setIndex={setIndex} set={set} weightStep={weightStep(entry.slug)} />
                            </div>
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </li>
                  );
                })}
              </ul>

              <button
                type="button"
                onClick={() => addSet(entryIndex)}
                className="row-press hairline-t flex w-full items-center justify-center gap-1.5 py-3 text-subhead font-semibold text-tint"
              >
                <IconPlus size={16} strokeWidth={2.6} />
                Agregar serie
              </button>
            </section>
          );
        })}

        <Button variant="gray" size="lg" block icon={<IconPlus size={18} strokeWidth={2.4} />} onClick={() => setPickerOpen(true)}>
          Agregar ejercicio
        </Button>

        <textarea
          aria-label="Notas del entrenamiento"
          placeholder="Notas: cómo te sentiste, molestias, algo para tu entrenador"
          maxLength={500}
          rows={3}
          value={session.notes ?? ""}
          onChange={(event) => patchSession({ notes: event.target.value })}
          className="w-full resize-none rounded-card bg-grouped-2 p-4 text-body text-label outline-none placeholder:text-label-3"
        />
      </main>

      {/* Rest timer */}
      <AnimatePresence>
        {resting && live.restEndsAt ? (
          <motion.div
            initial={{ y: 120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 120, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),12px)]"
          >
            <div className="material-thick mx-auto flex max-w-[680px] items-center gap-4 rounded-[22px] p-3 pr-4 shadow-float">
              <ProgressRing value={restRemaining / live.restDuration} color="var(--tint)" size={64} stroke={6}>
                <span className="numeric text-subhead font-bold">{formatDuration(restRemaining)}</span>
              </ProgressRing>
              <p className="sr-only">Descanso</p>
              <div className="ml-auto flex items-center gap-2">
                <RestButton
                  label="−15"
                  onClick={() => setRest(Math.max(live.restEndsAt! - 15_000, Date.now()), Math.max(live.restDuration - 15, 15))}
                />
                <RestButton label="+15" onClick={() => setRest(live.restEndsAt! + 15_000, live.restDuration + 15)} />
                <button
                  type="button"
                  onClick={() => setRest(null)}
                  className="pressable h-10 rounded-full bg-tint px-4 text-subhead font-semibold text-tint-contrast"
                >
                  Saltar
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <ExercisePickerSheet open={pickerOpen} onOpenChange={setPickerOpen} dark />

      <ActionSheet
        dark
        open={finishOpen}
        onOpenChange={setFinishOpen}
        title="Terminar entrenamiento"
        message={`${doneSets} de ${totals.sets} series completadas · ${formatDuration((now - live.startedAt) / 1000)}`}
        actions={[
          { label: "Guardar entrenamiento", bold: true, onSelect: finish },
          { label: "Descartar", destructive: true, onSelect: () => setConfirmDiscard(true) },
        ]}
        cancelLabel="Seguir entrenando"
      />

      <ActionSheet
        dark
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        message="Se pierden las series marcadas. El plan se mantiene."
        actions={[
          {
            label: "Descartar entrenamiento",
            destructive: true,
            onSelect: () => {
              discardWorkout();
              router.replace("/");
            },
          },
        ]}
      />
    </div>
  );
}

const recordLabel = { fuerza: "Máximo estimado", peso: "Peso", repeticiones: "Repeticiones" } as const;

function Summary({ record, records, onClose }: { record: WorkoutRecord; records: PersonalRecord[]; onClose: () => void }) {
  const sets = record.entries.flatMap((entry) => entry.sets);
  const volume = sets.reduce((sum, set) => sum + (set.reps ?? 0) * (set.weightKg ?? 0), 0);

  return (
    <div className="theme-dark flex min-h-dvh flex-col bg-black px-5 pt-[calc(env(safe-area-inset-top)+48px)] pb-[calc(env(safe-area-inset-bottom)+20px)] text-label">
      <div className="mx-auto grid w-full max-w-[520px] flex-1 content-center gap-6">
        <div className="grid justify-items-center gap-3 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-tint text-tint-contrast">
            {records.length > 0 ? <IconTrophy size={38} /> : <IconCheck size={38} strokeWidth={2.6} />}
          </span>
          <h1 className="text-title1 font-bold">{records.length > 0 ? (records.length === 1 ? "¡Récord nuevo!" : `¡${records.length} récords nuevos!`) : "Entrenamiento guardado"}</h1>
          <p className="text-subhead text-label-2">{record.title}</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <LiveStat label="Tiempo" value={formatDuration(record.durationSeconds ?? 0)} />
          <LiveStat label="Series" value={`${sets.length}`} />
          <LiveStat label="Volumen" value={formatVolume(volume)} />
        </div>
        {records.length > 0 ? (
          <ul className="grid gap-2">
            {records.map((item) => (
              <li key={item.slug} className="flex items-center justify-between gap-3 rounded-[14px] bg-grouped-2 px-4 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-headline font-semibold">{item.name}</span>
                  <span className="block text-footnote text-label-2">
                    {recordLabel[item.kind]} · antes {formatNumber(item.previous)}
                  </span>
                </span>
                <span className="numeric shrink-0 text-title3 font-bold text-tint">
                  {formatNumber(item.value)}
                  {item.kind === "repeticiones" ? "" : " kg"}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="mx-auto w-full max-w-[520px] pt-6">
        <Button size="lg" block onClick={onClose}>
          Listo
        </Button>
      </div>
    </div>
  );
}

function LiveStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[14px] bg-grouped-2 px-3 py-2.5">
      <p className="text-caption1 font-medium text-label-2">{label}</p>
      <p className="numeric text-title3 font-bold">{value}</p>
    </div>
  );
}

function RestButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="pressable numeric h-10 w-12 rounded-full bg-fill-3 text-subhead font-semibold text-label"
    >
      {label}
    </button>
  );
}
