"use client";

import type { PersistedTrainingSessionSummary } from "@musculator/contracts";
import { exerciseHistory, findExercise, isAssisted } from "@musculator/domain";
import { useMemo, useState } from "react";
import { AnatomyMap } from "@/components/charts/anatomy-map";
import { ObjectBars } from "@/components/charts/object-bars";
import { LineChart } from "@/components/charts/line-chart";
import { ConsistencyGrid, ConsistencyLegend, RadarChart } from "@/components/charts/body-charts";
import { Screen } from "@/components/shell/screen";
import { ExerciseProgress } from "@/components/training/exercise-progress";
import { Button, ButtonLink } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/controls";
import { ObjectImage, Thumb } from "@/components/ui/object";
import { Card, ListRow, ListSection, SectionTitle } from "@/components/ui/list";
import { ActionSheet, Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { useTraining } from "@/lib/store/training-store";
import { recoveryAsLoad, WEEKLY_SETS, weeklyMuscles } from "@/lib/training/insights";
import {
  buildConsistencyHeatmap,
  capitalize,
  formatKg, formatNumber,
  formatRelativeDay,
  formatTime,
  formatVolume,
  inferBiomechanicalAxes,
  type HeatmapDay,
} from "@/lib/training/metrics";
import { cn } from "@/lib/ui/cn";
import { gearFor, glowFor } from "@/lib/ui/objects";

type View = "fuerza" | "musculos" | "historial";

export function ProgressScreen() {
  const { history, data } = useTraining();
  const [view, setView] = useState<View>("fuerza");
  const [exercise, setExercise] = useState<string | null>(null);
  const [allSessions, setAllSessions] = useState(false);
  const recovery = useMemo(() => recoveryAsLoad(data.workouts), [data.workouts]);
  const muscles = useMemo(() => weeklyMuscles(data.workouts), [data.workouts]);
  const strength = useMemo(
    () =>
      Array.from(new Set(data.workouts.flatMap((record) => record.entries.map((entry) => entry.slug))))
        .map((slug) => {
          const points = exerciseHistory(data.workouts, slug);
          const maxes = points.flatMap((point) => (point.oneRepMax ? [point.oneRepMax] : []));
          return { slug, sessions: points.length, top: points.at(-1)!, first: maxes[0], last: maxes.at(-1), count: maxes.length };
        })
        .sort((left, right) => right.sessions - left.sessions)
        .slice(0, 8),
    [data.workouts],
  );
  const weights = useMemo(
    () => data.days.flatMap((item) => (item.weightKg !== null ? [{ at: `${item.day}T12:00:00`, value: item.weightKg }] : [])).sort((left, right) => left.at.localeCompare(right.at)).slice(-60),
    [data.days],
  );
  const [day, setDay] = useState<HeatmapDay | null>(null);
  const [session, setSession] = useState<PersistedTrainingSessionSummary | null>(null);

  const heatmap = buildConsistencyHeatmap(history);
  const activeDays = heatmap.filter((item) => item.sessions.length > 0).length;
  const axes = inferBiomechanicalAxes(data.workouts);
  const weakest = [...axes].sort((left, right) => left.value - right.value)[0];
  const totalVolume = history.reduce((sum, item) => sum + item.totalLoadKg, 0);
  const hasHistory = history.length > 0;
  const inRange = muscles.filter((item) => item.sets >= WEEKLY_SETS.min).length;
  const least = [...muscles].sort((left, right) => left.sets - right.sets)[0];
  const gearOf = (id: string) => gearFor(data.workouts.find((record) => record.id === id)?.entries[0]?.slug);

  const main = strength.find((item) => item.last) ?? null;
  const mainPoints = main ? exerciseHistory(data.workouts, main.slug).flatMap((point) => (point.oneRepMax ? [{ at: point.at, value: point.oneRepMax }] : [])).slice(-6) : [];
  const gear = gearFor(main?.slug);
  const gained = mainPoints.length > 1 ? mainPoints.at(-1)!.value - mainPoints[0]!.value : null;
  const low = Math.min(...mainPoints.map((point) => point.value));
  const high = Math.max(...mainPoints.map((point) => point.value));
  const change = (item: (typeof strength)[number]) => (item.first && item.last && item.count > 1 ? ((item.last - item.first) / item.first) * 100 : null);
  const ranking = [...strength].sort((left, right) => (change(right) ?? -999) - (change(left) ?? -999));
  const glow = view === "fuerza" && main ? glowFor(gear) : undefined;

  return (
    <Screen
      title="Progreso"
      glow={glow}
      actions={
        <ButtonLink href="/report" variant="gray" size="sm">
          Informe
        </ButtonLink>
      }
      accessory={
        hasHistory ? (
          <SegmentedControl<View>
            value={view}
            onChange={(next) => {
              setView(next);
              window.scrollTo({ top: 0 });
            }}
            options={[
              { value: "fuerza", label: "Fuerza" },
              { value: "musculos", label: "Músculos" },
              { value: "historial", label: "Historial" },
            ]}
          />
        ) : undefined
      }
    >
      {!hasHistory ? (
        <div className="grid justify-items-center gap-3 pt-6 text-center">
          <ObjectImage name="discos" className="h-[240px] w-full" />
          <p className="big-number text-[34px] !leading-[1.05]">Tu progreso aparece acá</p>
          <p className="text-body text-label-2">Terminá tu primer entrenamiento para ver fuerza, músculos y constancia. También podés cargar los que ya hiciste desde Entrenar.</p>
        </div>
      ) : null}

      {hasHistory && view === "fuerza" ? (
        <>
          {main ? (
            <section>
              <p className="text-callout text-label-2">{findExercise(main.slug)?.name}, máximo estimado</p>
              <p className="big-number mt-1.5 -ml-1 text-[84px]">
                {formatNumber(main.last!, 0)}
                <span className="ml-2 text-[26px] font-[560] tracking-[-0.03em] text-label-2">kg</span>
              </p>
              <p className="mt-2 text-body font-[560] tracking-[-0.012em]">
                {gained === null ? "Con otra sesión se ve cuánto subís." : Math.round(gained) === 0 ? "Te mantenés. " : gained > 0 ? `Subiste ${formatNumber(gained, 0)} kg. ` : `Bajaste ${formatNumber(-gained, 0)} kg. `}
                {gained === null ? null : <span className="font-normal text-label-2">En tus últimas {mainPoints.length} sesiones.</span>}
              </p>
              {mainPoints.length > 1 ? (
                <div className="mt-2">
                  <ObjectBars
                    height={150}
                    bars={mainPoints.map((point, index) => ({
                      key: point.at,
                      label: new Date(point.at).toLocaleDateString("es-AR", { day: "numeric", month: "numeric" }),
                      text: formatNumber(point.value, 0),
                      size: high > low ? (point.value - low) / (high - low) : 0.5,
                      active: index === mainPoints.length - 1,
                      object: index === mainPoints.length - 1 ? gear : undefined,
                    }))}
                  />
                </div>
              ) : null}
            </section>
          ) : null}
          <ListSection header={main ? "Los que más subieron" : "Tus ejercicios"} footer="Máximo estimado a una repetición, según peso, repeticiones y esfuerzo. El porcentaje compara con tu primera sesión.">
            {ranking.map((item) => {
              const percent = change(item);

              return (
                <ListRow
                  key={item.slug}
                  chevron={false}
                  onClick={() => setExercise(item.slug)}
                  leading={<Thumb name={gearFor(item.slug)} />}
                  title={findExercise(item.slug)?.name ?? item.slug}
                  subtitle={item.last ? `${formatNumber(item.last, 0)} kg` : isAssisted(item.slug) ? `${formatNumber(item.top.topWeight, 1)} kg de ayuda` : `${item.top.topReps} repeticiones`}
                  value={percent === null ? <span className="text-label-3">{item.sessions === 1 ? "1 vez" : `${item.sessions} veces`}</span> : `${percent > 0 ? "+" : ""}${formatNumber(percent, 0)}%`}
                />
              );
            })}
          </ListSection>
        </>
      ) : null}

      {hasHistory && view === "musculos" ? (
        <>
          <section>
            <p className="text-callout text-label-2">Últimos 7 días</p>
            <p className="big-number mt-1.5 -ml-1 text-[84px]">
              {inRange}
              <span className="ml-2 text-[26px] font-[560] tracking-[-0.03em] text-label-2">de {muscles.length}</span>
            </p>
            <p className="mt-2 text-body font-[560] tracking-[-0.012em]">
              Músculos con {WEEKLY_SETS.min} series o más. {least ? <span className="font-normal text-label-2">El que menos: {least.label.toLowerCase()}.</span> : null}
            </p>
          </section>
          {recovery.length > 0 ? (
            <section className="grid gap-2.5">
              <SectionTitle>Recuperación estimada</SectionTitle>
              <Card>
                <AnatomyMap muscles={recovery} />
              </Card>
            </section>
          ) : null}
          <ListSection header="Series por músculo" footer={`Referencia general: ${WEEKLY_SETS.min} a ${WEEKLY_SETS.max} por semana (zona marcada). El músculo secundario suma media serie.`}>
            {muscles.map((item) => (
              <div key={item.muscle} className="group-row flex">
                <div className="row-body ml-4 flex min-h-[52px] flex-1 items-center gap-3 pr-4">
                  <span className="w-[34%] shrink-0 truncate text-callout font-[560]">{item.label}</span>
                  <span className="relative h-3 flex-1 overflow-hidden rounded-full bg-fill-4">
                    <span className="absolute inset-y-0 bg-fill-3" style={{ left: `${(WEEKLY_SETS.min / 24) * 100}%`, width: `${((WEEKLY_SETS.max - WEEKLY_SETS.min) / 24) * 100}%` }} />
                    <span className={cn("absolute inset-y-0 left-0 rounded-full", item.sets >= WEEKLY_SETS.min ? "bg-done" : "bg-tint")} style={{ width: `${Math.min(item.sets / 24, 1) * 100}%` }} />
                  </span>
                  <span className="w-9 shrink-0 text-right text-body font-semibold tabular-nums">{formatNumber(item.sets)}</span>
                </div>
              </div>
            ))}
          </ListSection>
          <section className="grid gap-2.5">
            <SectionTitle action={<span className="text-subhead text-label-2">30 días</span>}>Equilibrio</SectionTitle>
            <Card className="grid gap-3">
              <RadarChart axes={axes} />
              {weakest ? (
                <p className="text-center text-subhead text-label-2">
                  Lo que menos trabajaste: <span className="font-semibold text-label">{weakest.label}</span>
                </p>
              ) : null}
            </Card>
          </section>
        </>
      ) : null}

      {hasHistory && view === "historial" ? (
        <>
          <section>
            <p className="text-callout text-label-2">Hasta hoy</p>
            <p className="big-number mt-1.5 -ml-1 text-[84px]">
              {history.length}
              <span className="ml-2 text-[26px] font-[560] tracking-[-0.03em] text-label-2">{history.length === 1 ? "entreno" : "entrenos"}</span>
            </p>
            <p className="mt-2 text-body font-[560] tracking-[-0.012em]">
              {formatVolume(totalVolume)} levantados. <span className="font-normal text-label-2">{activeDays} días activos en 12 semanas.</span>
            </p>
          </section>
          <section className="grid gap-2.5">
            <SectionTitle>Constancia</SectionTitle>
            <Card className="grid gap-4">
              <ConsistencyGrid days={heatmap} onSelectDay={setDay} />
              <ConsistencyLegend />
            </Card>
          </section>
          <ListSection header="Entrenos">
            {history.slice(0, allSessions ? undefined : 8).map((item) => (
              <ListRow
                key={item.sessionId}
                chevron={false}
                onClick={() => setSession(item)}
                leading={<Thumb name={gearOf(item.sessionId)} />}
                title={item.title}
                subtitle={`${capitalize(formatRelativeDay(item.startedAt))}, ${item.totalSets} series`}
                value={item.totalLoadKg > 0 ? formatVolume(item.totalLoadKg) : undefined}
              />
            ))}
            {history.length > 8 && !allSessions ? <ListRow title={`Ver los ${history.length}`} onClick={() => setAllSessions(true)} /> : null}
          </ListSection>
          {weights.length > 1 ? (
            <section className="grid gap-2.5">
              <SectionTitle>Peso corporal</SectionTitle>
              <Card>
                <LineChart points={weights} unit="kg" label="Peso corporal" />
              </Card>
            </section>
          ) : null}
        </>
      ) : null}

      <Sheet open={Boolean(exercise)} onOpenChange={(open) => !open && setExercise(null)} title={exercise ? (findExercise(exercise)?.name ?? "Ejercicio") : "Ejercicio"} size="large">
        {exercise ? (
          <div className="grid grid-cols-1 gap-7 pt-1">
            <ObjectImage name={gearFor(exercise)} className="mx-auto h-[210px] w-full" />
            <ExerciseProgress slug={exercise} />
          </div>
        ) : null}
      </Sheet>

      <Sheet
        open={Boolean(day)}
        onOpenChange={(open) => !open && setDay(null)}
        title={day ? capitalize(day.date.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })) : "Día"}
      >
        <div className="grid gap-4 pt-2">
          {day && day.sessions.length > 0 ? (
            <ListSection>
              {day.sessions.map((item) => (
                <ListRow
                  key={item.sessionId}
                  onClick={() => {
                    setDay(null);
                    setSession(item);
                  }}
                  leading={<Thumb name={gearOf(item.sessionId)} />}
                  title={item.title}
                  subtitle={`${formatTime(item.startedAt)} · ${item.totalSets} series · ${formatVolume(item.totalLoadKg)}`}
                />
              ))}
            </ListSection>
          ) : (
            <p className="py-10 text-center text-subhead text-label-2">Día de descanso. No hay entrenamientos registrados.</p>
          )}
        </div>
      </Sheet>

      <SessionSheet session={session} onClose={() => setSession(null)} />
    </Screen>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[20px] bg-grouped-2 px-3.5 py-3 shadow-card">
      <p className="text-footnote text-label-2">{label}</p>
      <p className="truncate text-title3 font-semibold tracking-[-0.035em] tabular-nums">{value}</p>
    </div>
  );
}

function SessionSheet({ session, onClose }: { session: PersistedTrainingSessionSummary | null; onClose: () => void }) {
  const { data, loadPlan, removeDoc, live } = useTraining();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const record = session ? data.workouts.find((item) => item.id === session.sessionId) : undefined;

  return (
    <>
      <Sheet open={Boolean(record)} onOpenChange={(open) => !open && onClose()} title={record?.title ?? "Entrenamiento"} size="large">
        {session && record ? (
          <div className="grid gap-6 pt-2">
            <p className="text-center text-subhead text-label-2">
              {capitalize(new Date(record.startedAt).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }))} · {formatTime(record.startedAt)}
            </p>
            <div className="grid grid-cols-3 gap-3">
              <Tile label="Duración" value={record.durationSeconds ? `${Math.max(1, Math.round(record.durationSeconds / 60))} min` : "—"} />
              <Tile label="Series" value={`${session.totalSets}`} />
              <Tile label="Volumen" value={formatVolume(session.totalLoadKg)} />
            </div>
            <ListSection header="Ejercicios">
              {record.entries.map((entry, index) => (
                <ListRow
                  key={index}
                  leading={<Thumb name={gearFor(entry.slug)} />}
                  title={entry.name}
                  subtitle={entry.sets.map((set) => (set.durationMinutes ? `${formatNumber(set.durationMinutes)} min` : `${formatKg(set.weightKg ?? 0)} kg × ${set.reps ?? 0}`) + (set.rpe ? ` (RPE ${set.rpe})` : "")).join(", ")}
                />
              ))}
            </ListSection>
            {record.notes ? <p className="whitespace-pre-wrap rounded-group bg-grouped-2 p-4 text-body shadow-card">{record.notes}</p> : null}
            <div className="grid grid-cols-2 gap-3 pb-2">
              <Button variant="destructive" onClick={() => setConfirm(true)}>
                Borrar
              </Button>
              <Button
                disabled={Boolean(live)}
                onClick={() => {
                  loadPlan(record.title, record.entries.map((entry) => ({ slug: entry.slug, sets: entry.sets.length })));
                  toast("Cargado en Entrenar con los pesos que tocan");
                  onClose();
                }}
              >
                Repetir
              </Button>
            </div>
          </div>
        ) : null}
      </Sheet>
      <ActionSheet
        open={confirm}
        onOpenChange={setConfirm}
        message="Se borra este entrenamiento y deja de contar en tu progreso."
        actions={[
          {
            label: "Borrar entrenamiento",
            destructive: true,
            onSelect: () => {
              if (record) removeDoc("workout", record.id);
              onClose();
            },
          },
        ]}
      />
    </>
  );
}
