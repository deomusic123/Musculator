"use client";

import { findExercise, hasHeavyFirst, isAssisted, warmupSets, weightStep, type PersonalRecord } from "@musculator/domain";
import type { Profile, WorkoutRecord } from "@musculator/contracts";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ExercisePickerSheet } from "@/components/sheets/exercise-picker";
import { HowToSheet, preloadHowTo } from "@/components/training/how-to";
import { SetEditor } from "@/components/training/set-editor";
import { Button, IconButton } from "@/components/ui/button";
import { CountUp } from "@/components/ui/count-up";
import { IconCheck, IconChevronDown, IconPlay, IconPlus } from "@/components/ui/icons";
import { Card, ListRow, ListSection } from "@/components/ui/list";
import { bigTitle, Glow, ObjectImage, plateColor, PlateStack, Thumb } from "@/components/ui/object";
import { ActionSheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { pairOf, useNow, useTraining } from "@/lib/store/training-store";
import { entryVolume, describeSets, formatDuration, formatKg, formatNumber, formatRelativeDay, formatVolume } from "@/lib/training/metrics";
import { cn, haptic } from "@/lib/ui/cn";
import { BAR_KG, gearFor, glowFor, platesPerSide } from "@/lib/ui/objects";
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

/** Con lo que hay en casa, algunos ejercicios de mancuernas se hacen sin peso. */
const hasOwnWeights = (profile: Profile, equipment: string | undefined) => equipment !== "Mancuernas" || profile.place === null || profile.place === "gimnasio" || profile.homeGear.includes("mancuernas");

const plateGlow: Record<number, string> = { 25: "#7a2226", 20: "#1b4a96", 15: "#7a5a1c", 10: "#1d6a4a" };
const groupPlates = (plates: number[]) => Array.from(new Set(plates)).map((plate) => [plate, plates.filter((item) => item === plate).length] as const);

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
  const [focus, setFocus] = useState<{ entry: number; set: number } | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [howTo, setHowTo] = useState<string | null>(null);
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

  const exercises = live && session.entries.map((entry) => entry.slug).join(" ");
  useEffect(() => {
    if (exercises) preloadHowTo(exercises.split(" "));
  }, [exercises]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!hydrated) {
    return <div className="min-h-dvh" />;
  }

  if (summary) {
    return <Summary {...summary} onClose={() => router.replace("/")} />;
  }

  if (!live) {
    const gear = gearFor(session.entries[0]?.slug);

    return (
      <div className="relative isolate flex min-h-dvh flex-col px-5 pt-[calc(env(safe-area-inset-top)+10px)] pb-[max(env(safe-area-inset-bottom),20px)]">
        <Glow color={glowFor(gear)} y={360} />
        <IconButton label="Cancelar" onClick={() => router.push("/")}>
          <IconChevronDown size={20} strokeWidth={2.4} />
        </IconButton>
        <div className="flex flex-1 flex-col justify-center gap-4">
          <div>
            <p className={cn("big-number !leading-[1.02]", bigTitle(session.title))}>{session.title}</p>
            <p className="mt-2 text-body text-label-2">
              {totals.exercises} ejercicios, {totals.sets} series{totals.volume > 0 ? `, ${formatVolume(totals.volume)}` : ""}
            </p>
          </div>
          <ObjectImage name={gear} className="h-[42dvh] w-full" />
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
  const isDone = (entryIndex: number, setIndex: number) => Boolean(completed[entryIndex]?.[setIndex]);
  const pendingOf = (entryIndex: number) => session.entries[entryIndex]?.sets.findIndex((_, setIndex) => !isDone(entryIndex, setIndex)) ?? -1;

  // Lo que sigue: la serie elegida, o la primera sin hacer.
  const nextEntry = session.entries.findIndex((_, index) => pendingOf(index) >= 0);
  const valid = focus && session.entries[focus.entry]?.sets[focus.set] ? focus : null;
  const entryIndex = valid?.entry ?? Math.max(nextEntry, 0);
  const setIndex = valid?.set ?? Math.max(pendingOf(entryIndex), 0);
  const entry = session.entries[entryIndex]!;
  const set = entry.sets[setIndex]!;
  const done = isDone(entryIndex, setIndex);
  const allDone = nextEntry < 0;
  const suggestion = suggestionFor(entry.slug, entry.aim);
  const last = suggestion.last;
  const lastTop = last?.topWeight ?? 0;
  const assisted = isAssisted(entry.slug);
  const machine = data.machines.find((item) => item.settings && item.slugs.includes(entry.slug));
  const equipment = findExercise(entry.slug)?.equipment;
  const gear = gearFor(entry.slug);
  const kg = set.weightKg ?? 0;
  const withPlates = equipment === "Barra" && kg >= BAR_KG;
  const plates = platesPerSide(kg);
  const noWeight = set.durationMinutes === undefined && kg === 0;
  const bodyweight = equipment === "Peso corporal" || !hasOwnWeights(data.profile, equipment);
  const mate = pairOf(session.entries, entryIndex);
  // La aproximacion va una sola vez por musculo: en el primer basico, antes de empezar.
  const muscle = findExercise(entry.slug)?.primaryMuscle;
  const fresh = !entry.sets.some((_, index) => isDone(entryIndex, index)) && !session.entries.slice(0, entryIndex).some((item) => findExercise(item.slug)?.isCompound && findExercise(item.slug)?.primaryMuscle === muscle);
  const warmup = fresh ? warmupSets(entry.slug, kg) : [];
  const difference = kg - lastTop;
  const compare = !last || lastTop === 0 || kg === 0 ? null : Math.abs(difference) < 0.01 ? "Igual que la última vez." : `${formatKg(Math.abs(difference))} kg ${difference > 0 ? "más" : "menos"} que la última vez.`;
  const nextText = set.durationMinutes ? `${formatNumber(set.durationMinutes)} min` : noWeight ? `${set.reps ?? 0} repeticiones` : `${formatKg(kg)} kg por ${set.reps ?? 0}`;

  const mark = () => {
    haptic(done ? 6 : 14);
    unlockSound();
    toggleSet(entryIndex, setIndex);
    // Al terminar una serie se pasa sola a la que sigue del mismo ejercicio.
    if (done) return;
    const pendingIn = (at: number) => session.entries[at]?.sets.findIndex((_, index) => !(at === entryIndex && index === setIndex) && !isDone(at, index)) ?? -1;
    // En una biserie se va y viene entre los dos ejercicios.
    const other = mate >= 0 ? pendingIn(mate) : -1;
    const same = pendingIn(entryIndex);
    setFocus(other >= 0 ? { entry: mate, set: other } : same >= 0 ? { entry: entryIndex, set: same } : null);
  };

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
    <div className="relative isolate min-h-dvh overflow-x-clip">
      <Glow color={withPlates ? (plateGlow[plates.plates[0] ?? 0] ?? "#3f4c5a") : glowFor(gear)} y={340} />
      <header className={cn("sticky top-0 z-30 pt-safe", scrolled && "material")}>
        <div className="mx-auto flex h-[60px] max-w-[680px] items-center gap-3 px-5">
          <IconButton label="Minimizar entrenamiento" onClick={() => router.push("/")}>
            <IconChevronDown size={20} strokeWidth={2.4} />
          </IconButton>
          <h1 className="line-clamp-2 min-w-0 flex-1 text-[17px] leading-[19px] font-semibold tracking-[-0.03em]">{entry.name}</h1>
          <span className="shrink-0 text-subhead text-label-2 tabular-nums">{formatDuration((now - live.startedAt) / 1000)}</span>
          <Button size="sm" variant={allDone ? "filled" : "gray"} onClick={() => setFinishOpen(true)}>
            Terminar
          </Button>
        </div>
      </header>

      <main className="mx-auto grid max-w-[680px] grid-cols-1 gap-7 px-5 pt-2 pb-[calc(max(env(safe-area-inset-bottom),14px)+110px)]">
        <section>
          {resting && live.restEndsAt ? (
            <>
              <p className="text-callout text-label-2">Descanso</p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <p className="big-number -ml-1 text-[clamp(60px,19.4vw,84px)]" role="timer">
                  {formatDuration(restRemaining).replace(/^0(?=\d:)/, "")}
                </p>
                <div className="flex shrink-0 gap-1.5">
                  <RestButton label="−15" onClick={() => setRest(Math.max(live.restEndsAt! - 15_000, Date.now()), Math.max(live.restDuration - 15, 15))} />
                  <RestButton label="+15" onClick={() => setRest(live.restEndsAt! + 15_000, live.restDuration + 15)} />
                  <button type="button" onClick={() => setRest(null)} className="pressable white-tile h-[46px] rounded-full px-4 text-subhead font-semibold">
                    Saltar
                  </button>
                </div>
              </div>
              <span aria-hidden className="mt-3 block h-1.5 overflow-hidden rounded-full bg-fill-3">
                <span className="block h-full rounded-full bg-white transition-[width] duration-500 ease-linear" style={{ width: `${Math.min((live.restEndsAt - now) / (live.restDuration * 1000), 1) * 100}%` }} />
              </span>
              <p className="mt-2.5 truncate text-body font-[560] tracking-[-0.012em]">
                {allDone ? "Terminaste todas las series." : `Sigue: ${nextText}.`} {allDone ? null : <span className="font-normal text-label-2">Serie {setIndex + 1} de {entry.sets.length}</span>}
              </p>
            </>
          ) : (
            <>
              <p className="text-callout text-label-2">{allDone && !valid ? "Terminaste todas las series" : `Serie ${setIndex + 1} de ${entry.sets.length}${done ? ", hecha" : ""}`}</p>
              <p className="big-number mt-1.5 -ml-1 text-[84px]">
                {set.durationMinutes ? formatNumber(set.durationMinutes) : noWeight ? (set.reps ?? 0) : <CountUp key={entry.slug} value={kg} format={(value) => formatKg(value === kg ? kg : Math.round(value))} />}
                <span className="ml-2 text-[26px] font-[560] tracking-[-0.03em] text-label-2">{set.durationMinutes ? "min" : noWeight ? "repeticiones" : assisted ? "kg de ayuda" : "kg"}</span>
              </p>
              <p className="mt-2 text-body font-[560] tracking-[-0.012em]">
                {set.durationMinutes || (noWeight && bodyweight) ? (last ? "" : "Primera vez.") : noWeight ? (assisted ? "Sin ayuda." : "Falta elegir el peso.") : `${set.reps ?? 0} repeticiones.`} {compare ? <span className="font-normal text-label-2">{compare}</span> : null}
              </p>
            </>
          )}

          <div className="relative my-3 h-[min(30dvh,264px)]">
            {withPlates ? (
              <>
                <div className="absolute top-1/2 left-0 z-10 -translate-y-1/2">
                  <p className="mb-2 text-subhead text-label-2">{plates.plates.length > 0 ? "De cada lado" : "Barra sola"}</p>
                  {plates.plates.length > 0 ? (
                    <ul className="grid gap-1.5">
                      {groupPlates(plates.plates).map(([plate, count]) => (
                        <li key={plate} className="flex items-center gap-2.5">
                          <span className="h-6 w-2.5 rounded-[4px]" style={{ background: plateColor[plate] }} />
                          <span className="big-number text-[25px] !tracking-[-0.03em]">{formatNumber(plate, 2)}</span>
                          {count > 1 ? <span className="text-subhead text-label-2">× {count}</span> : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="mt-2.5 text-footnote text-label-3">{plates.missing > 0 ? `Faltan ${formatKg(plates.missing)} kg: no hay disco` : `Con barra de ${BAR_KG} kg`}</p>
                </div>
                <PlateStack kg={kg} className="absolute top-1/2 right-[-30%] h-[112%] -translate-y-1/2" />
              </>
            ) : (
              <ObjectImage name={gear} className="h-full w-full" />
            )}
            <button type="button" onClick={() => setHowTo(entry.slug)} className="absolute inset-0 z-20 flex items-end justify-start">
              <span className="pressable flex h-10 items-center gap-1.5 rounded-full bg-[#2b333bd9] pr-4 pl-3 text-subhead font-semibold shadow-card">
                <IconPlay size={15} />
                Cómo se hace
              </span>
            </button>
          </div>

          <ul className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5">
            {entry.sets.map((item, index) => {
              const complete = isDone(entryIndex, index);
              const active = index === setIndex;

              return (
                <li key={index} className="min-w-[64px] flex-1">
                  <button
                    type="button"
                    aria-label={`Serie ${index + 1}${complete ? ", hecha" : ""}`}
                    aria-pressed={active}
                    onClick={() => setFocus({ entry: entryIndex, set: index })}
                    className={cn("pressable grid h-[64px] w-full place-content-center rounded-[18px] text-center", active ? "white-tile" : complete ? "done-tile done-pop" : "bg-grouped-2 shadow-card")}
                  >
                    <span className="block text-[18px] font-semibold tracking-[-0.03em] tabular-nums">{item.durationMinutes ? `${formatNumber(item.durationMinutes)} min` : item.weightKg ? formatKg(item.weightKg) : (item.reps ?? 0)}</span>
                    <span className="block text-footnote opacity-75">{complete ? "hecha" : item.durationMinutes ? `serie ${index + 1}` : !item.weightKg ? "reps" : `${item.reps ?? 0} reps`}</span>
                  </button>
                </li>
              );
            })}
            <li>
              <button type="button" aria-label="Agregar serie" onClick={() => addSet(entryIndex)} className="pressable flex h-[64px] w-[44px] items-center justify-center rounded-[18px] bg-fill-4 text-label-2">
                <IconPlus size={20} strokeWidth={2.2} />
              </button>
            </li>
          </ul>

          <div className="mt-2.5">
            <SetEditor key={`${entryIndex}-${setIndex}`} entryIndex={entryIndex} setIndex={setIndex} set={set} weightStep={weightStep(entry.slug, set.weightKg)} assisted={assisted} firstWeight={equipment === "Barra" ? BAR_KG : undefined} />
          </div>
        </section>

        <Card className="grid gap-2 text-subhead text-label-2">
          {mate >= 0 ? (
            <p>
              <span className="font-semibold text-label">Biserie con {session.entries[mate]!.name.toLowerCase()}:</span> una serie de cada uno y recién ahí descansás.
            </p>
          ) : null}
          {last ? (
            <p>
              <span className="font-semibold text-label">Última vez</span>, {formatRelativeDay(last.at).toLowerCase()}:{" "}
              {last.sets.map((item) => (item.durationMinutes ? `${formatNumber(item.durationMinutes)} min` : `${formatKg(item.weightKg ?? 0)}×${item.reps ?? 0}`)).join(", ")}
            </p>
          ) : null}
          <p>{hasHeavyFirst(entry.slug, entry.sets) && !hasHeavyFirst(entry.slug, suggestion.sets) ? "La primera serie va pesada y las demás 10% abajo, para sumar trabajo sin quemarte. La pesada decide cuándo subís." : suggestion.reason}</p>
          {warmup.length > 0 ? (
            <p>
              <span className="font-semibold text-label">Antes, para entrar en calor:</span> {warmup.map((item) => `${formatKg(item.weightKg)}×${item.reps}`).join(", ")}
            </p>
          ) : null}
          {machine ? (
            <p>
              <span className="font-semibold text-label">{machine.name}:</span> {machine.settings}
            </p>
          ) : null}
        </Card>

        <ListSection header={session.title} action={<span className="text-subhead text-label-2 tabular-nums">{doneSets} de {totals.sets} series</span>}>
          {session.entries.map((item, index) => {
            const count = item.sets.filter((_, position) => isDone(index, position)).length;

            return (
              <ListRow
                key={`${item.slug}-${index}`}
                chevron={false}
                className={index === entryIndex ? "bg-fill-4" : undefined}
                onClick={() => {
                  setFocus({ entry: index, set: Math.max(pendingOf(index), 0) });
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                leading={<Thumb name={gearFor(item.slug)} />}
                title={item.name}
                subtitle={describeSets(item.sets).replace(/ · RPE \d+$/, "") + (item.pair ? " · biserie con el que sigue" : "")}
                trailing={
                  count === item.sets.length ? (
                    <span className="done-tile flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
                      <IconCheck size={17} strokeWidth={3} />
                    </span>
                  ) : (
                    <span className="shrink-0 text-body font-semibold tabular-nums">
                      {count}/{item.sets.length}
                    </span>
                  )
                }
              />
            );
          })}
        </ListSection>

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
          className="w-full resize-none rounded-card bg-grouped-2 p-4 text-body text-label shadow-card outline-none placeholder:text-label-3"
        />
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-b from-transparent to-bg to-55% px-5 pt-8 pb-[max(env(safe-area-inset-bottom),14px)]">
        <div className="mx-auto max-w-[680px]">
          {allDone && !valid ? (
            <Button size="lg" block onClick={() => setFinishOpen(true)}>
              Terminar entrenamiento
            </Button>
          ) : (
            <Button size="lg" block variant={done ? "gray" : "filled"} onClick={mark}>
              {done ? "Desmarcar serie" : "Serie hecha"}
            </Button>
          )}
        </div>
      </div>

      <HowToSheet slug={howTo} onClose={() => setHowTo(null)} />
      <ExercisePickerSheet open={pickerOpen} onOpenChange={setPickerOpen} />

      <ActionSheet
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

const recordLabel = { fuerza: "Máximo estimado", peso: "Peso", repeticiones: "Repeticiones", ayuda: "Menos ayuda" } as const;

function Summary({ record, records, onClose }: { record: WorkoutRecord; records: PersonalRecord[]; onClose: () => void }) {
  const sets = record.entries.flatMap((entry) => entry.sets);
  const volume = record.entries.reduce((sum, entry) => sum + entryVolume(entry.sets, entry.slug), 0);

  return (
    <div className="relative isolate flex min-h-dvh flex-col px-5 pt-[calc(env(safe-area-inset-top)+24px)] pb-[max(env(safe-area-inset-bottom),20px)]">
      <Glow color={records.length > 0 ? glowFor("trofeo") : "#1d6a4a"} y={190} />
      <div className="mx-auto grid w-full max-w-[520px] flex-1 content-center gap-6">
        <ObjectImage name={records.length > 0 ? "trofeo" : gearFor(record.entries[0]?.slug)} className="mx-auto h-[30dvh] w-full" />
        <div className="text-center">
          <h1 className="big-number text-[40px] !leading-[1.05]">{records.length > 0 ? (records.length === 1 ? "¡Récord nuevo!" : `¡${records.length} récords nuevos!`) : "Entrenamiento guardado"}</h1>
          <p className="mt-2 text-body text-label-2">{record.title}</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <LiveStat label="Tiempo" value={formatDuration(record.durationSeconds ?? 0)} />
          <LiveStat label="Series" value={`${sets.length}`} />
          <LiveStat label="Volumen" value={formatVolume(volume)} />
        </div>
        {records.length > 0 ? (
          <ListSection>
            {records.map((item) => (
              <ListRow
                key={item.slug}
                leading={<Thumb name={gearFor(item.slug)} />}
                title={item.name}
                subtitle={`${recordLabel[item.kind]}, antes ${formatNumber(item.previous)}`}
                value={`${formatNumber(item.value)}${item.kind === "repeticiones" ? "" : " kg"}`}
              />
            ))}
          </ListSection>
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
    <div className="rounded-[20px] bg-grouped-2 px-3.5 py-3 shadow-card">
      <p className="text-footnote text-label-2">{label}</p>
      <p className="text-title3 font-semibold tracking-[-0.035em] tabular-nums">{value}</p>
    </div>
  );
}

function RestButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="pressable h-[46px] w-[46px] rounded-full bg-fill-3 text-subhead font-semibold tabular-nums shadow-card">
      {label}
    </button>
  );
}
