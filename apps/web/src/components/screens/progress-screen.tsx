"use client";

import type { PersistedTrainingSessionSummary } from "@musculator/contracts";
import { exerciseHistory, findExercise } from "@musculator/domain";
import { useMemo, useState } from "react";
import { AnatomyMap } from "@/components/charts/anatomy-map";
import { LineChart } from "@/components/charts/line-chart";
import { ConsistencyGrid, ConsistencyLegend, RadarChart } from "@/components/charts/body-charts";
import { Screen } from "@/components/shell/screen";
import { ExerciseProgress } from "@/components/training/exercise-progress";
import { Button, ButtonLink } from "@/components/ui/button";
import { IconCalendar, IconChart, IconFigure, IconText } from "@/components/ui/icons";
import { Card, CardEyebrow, ListRow, ListSection, SectionTitle } from "@/components/ui/list";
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
  isConditioningSession,
  type HeatmapDay,
} from "@/lib/training/metrics";

export function ProgressScreen() {
  const { history, data } = useTraining();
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
  const axes = inferBiomechanicalAxes(history);
  const weakest = [...axes].sort((left, right) => left.value - right.value)[0];
  const totalVolume = history.reduce((sum, item) => sum + item.totalLoadKg, 0);
  const hasHistory = history.length > 0;

  return (
    <Screen
      title="Progreso"
    >
      <div className="grid grid-cols-3 gap-3">
        <Tile label="Entrenos" value={`${history.length}`} />
        <Tile label="Días activos" value={`${activeDays}`} />
        <Tile label="Volumen" value={formatVolume(totalVolume)} />
      </div>

      {!hasHistory ? (
        <div className="flex flex-col items-center gap-3 rounded-card bg-grouped-2 px-6 py-10 text-center shadow-card">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tint-soft text-tint">
            <IconChart size={28} />
          </span>
          <p className="text-title3 font-bold">Tu progreso aparece acá</p>
          <p className="text-subhead text-label-2">
            Terminá tu primer entrenamiento para ver fuerza, músculos y constancia. También podés cargar los que ya hiciste desde Entrenar.
          </p>
        </div>
      ) : null}

      <ButtonLink href="/report" variant="tinted" size="lg" block icon={<IconText size={19} />}>
        Informe para mi entrenador
      </ButtonLink>

      {strength.length > 0 ? (
        <ListSection header="Fuerza" footer="Máximo estimado a una repetición, según peso, repeticiones y esfuerzo. El porcentaje compara con tu primera sesión.">
          {strength.map((item) => {
            const change = item.first && item.last && item.count > 1 ? ((item.last - item.first) / item.first) * 100 : null;

            return (
              <ListRow
                key={item.slug}
                onClick={() => setExercise(item.slug)}
                title={findExercise(item.slug)?.name ?? item.slug}
                subtitle={`${item.sessions} ${item.sessions === 1 ? "sesión" : "sesiones"}${change !== null ? ` · ${change >= 0 ? "+" : ""}${formatNumber(change, 1)}%` : ""}`}
                value={item.last ? `${formatNumber(item.last)} kg` : `${item.top.topReps} reps`}
              />
            );
          })}
        </ListSection>
      ) : null}

      {hasHistory ? (
        <ListSection header="Series por músculo, últimos 7 días" footer={`Referencia general: ${WEEKLY_SETS.min} a ${WEEKLY_SETS.max} por semana (zona marcada). El músculo secundario suma media serie.`}>
          {muscles.map((item) => (
            <div key={item.muscle} className="group-row flex">
              <div className="row-body ml-4 flex min-h-11 flex-1 items-center gap-3 py-2 pr-4">
                <span className="w-[34%] shrink-0 truncate text-subhead">{item.label}</span>
                <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-fill-3">
                  <span className="absolute inset-y-0 bg-tint-soft" style={{ left: `${(WEEKLY_SETS.min / 24) * 100}%`, width: `${((WEEKLY_SETS.max - WEEKLY_SETS.min) / 24) * 100}%` }} />
                  <span className="absolute inset-y-0 left-0 rounded-full bg-tint" style={{ width: `${Math.min(item.sets / 24, 1) * 100}%` }} />
                </span>
                <span className="numeric w-9 shrink-0 text-right text-subhead font-semibold">{formatNumber(item.sets)}</span>
              </div>
            </div>
          ))}
        </ListSection>
      ) : null}

      {recovery.length > 0 ? (
        <section className="grid gap-2">
          <SectionTitle>Recuperación estimada</SectionTitle>
          <Card>
            <AnatomyMap muscles={recovery} />
          </Card>
        </section>
      ) : null}

      {weights.length > 1 ? (
        <section className="grid gap-2">
          <SectionTitle>Peso corporal</SectionTitle>
          <Card>
            <LineChart points={weights} unit="kg" label="Peso corporal" color="var(--blue)" />
          </Card>
        </section>
      ) : null}

      <section className="grid gap-2">
        <SectionTitle>Constancia</SectionTitle>
        <Card className="grid gap-4">
          <CardEyebrow color="var(--tint)" icon={<IconCalendar size={16} strokeWidth={2} />} trailing="12 semanas">
            {activeDays} días activos
          </CardEyebrow>
          <ConsistencyGrid days={heatmap} onSelectDay={setDay} />
          <ConsistencyLegend />
        </Card>
      </section>

      <section className="grid gap-2">
        <SectionTitle>Equilibrio</SectionTitle>
        <Card className="grid gap-3">
          <CardEyebrow color="var(--blue)" icon={<IconFigure size={16} strokeWidth={2} />} trailing="30 días">
            Tipos de movimiento
          </CardEyebrow>
          <RadarChart axes={axes} />
          {hasHistory && weakest ? (
            <p className="text-center text-subhead text-label-2">
              Patrón menos trabajado: <span className="font-semibold text-label">{weakest.label}</span>
            </p>
          ) : null}
        </Card>
      </section>

      {hasHistory ? (
        <ListSection header="Historial">
          {history.slice(0, allSessions ? undefined : 8).map((item) => (
            <ListRow
              key={item.sessionId}
              onClick={() => setSession(item)}
              leading={<SessionDot title={item.title} />}
              title={item.title}
              subtitle={`${capitalize(formatRelativeDay(item.startedAt))} · ${item.totalSets} series · ${formatVolume(item.totalLoadKg)}`}
            />
          ))}
          {history.length > 8 && !allSessions ? <ListRow title={<span className="text-tint">Ver los {history.length}</span>} chevron={false} onClick={() => setAllSessions(true)} /> : null}
        </ListSection>
      ) : null}

      <Sheet open={Boolean(exercise)} onOpenChange={(open) => !open && setExercise(null)} title={exercise ? (findExercise(exercise)?.name ?? "Ejercicio") : "Ejercicio"} size="large">
        <div className="grid gap-6 pt-2">{exercise ? <ExerciseProgress slug={exercise} /> : null}</div>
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
                  leading={<SessionDot title={item.title} />}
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
    <div className="rounded-card bg-grouped-2 px-3.5 py-3 shadow-card">
      <p className="text-caption1 font-medium text-label-2">{label}</p>
      <p className="numeric mt-0.5 truncate text-title2 font-bold">{value}</p>
    </div>
  );
}

function SessionDot({ title }: { title: string }) {
  const conditioning = isConditioningSession(title);

  return (
    <span
      className="flex h-[30px] w-[30px] items-center justify-center rounded-full"
      style={{ background: `color-mix(in srgb, ${conditioning ? "var(--orange)" : "var(--green)"} 18%, transparent)` }}
    >
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: conditioning ? "var(--orange)" : "var(--green)" }} />
    </span>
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
