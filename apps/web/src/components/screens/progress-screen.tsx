"use client";

import type { PersistedTrainingSessionSummary } from "@musculator/contracts";
import { useState } from "react";
import { ConsistencyGrid, ConsistencyLegend, MeterBar, RadarChart } from "@/components/charts/body-charts";
import { Screen } from "@/components/shell/screen";
import { IconButton } from "@/components/ui/button";
import { IconCalendar, IconChart, IconFigure, IconRefresh } from "@/components/ui/icons";
import { Card, CardEyebrow, ListRow, ListSection, SectionTitle } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { useTraining } from "@/lib/store/training-store";
import {
  aggregateFocusMuscles,
  buildConsistencyHeatmap,
  capitalize,
  formatNumber,
  formatRelativeDay,
  formatTime,
  formatVolume,
  inferBiomechanicalAxes,
  isConditioningSession,
  type HeatmapDay,
} from "@/lib/training/metrics";
import { cn } from "@/lib/ui/cn";

export function ProgressScreen() {
  const { history, historyLoading, refreshHistory, storage } = useTraining();
  const [day, setDay] = useState<HeatmapDay | null>(null);
  const [session, setSession] = useState<PersistedTrainingSessionSummary | null>(null);

  const heatmap = buildConsistencyHeatmap(history);
  const activeDays = heatmap.filter((item) => item.sessions.length > 0).length;
  const axes = inferBiomechanicalAxes(history);
  const weakest = [...axes].sort((left, right) => left.value - right.value)[0];
  const focus = aggregateFocusMuscles(history);
  const maxFocus = Math.max(...focus.map((item) => item.volume), 1);
  const totalVolume = history.reduce((sum, item) => sum + item.totalLoadKg, 0);
  const hasHistory = history.length > 0;

  return (
    <Screen
      title="Progreso"
      actions={
        <IconButton label="Actualizar" onClick={() => void refreshHistory()} disabled={historyLoading}>
          <IconRefresh size={17} strokeWidth={2.2} className={cn(historyLoading && "animate-spin")} />
        </IconButton>
      }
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
            {storage === "supabase"
              ? "Terminá tu primer entrenamiento para ver constancia, equilibrio y músculos trabajados."
              : "Estás en vista previa. Configurá Supabase para guardar entrenamientos y ver tu evolución."}
          </p>
        </div>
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
            Radar biomecánico
          </CardEyebrow>
          <RadarChart axes={axes} />
          {hasHistory && weakest ? (
            <p className="text-center text-subhead text-label-2">
              Patrón menos trabajado: <span className="font-semibold text-label">{weakest.label}</span>
            </p>
          ) : null}
        </Card>
      </section>

      {focus.length > 0 ? (
        <ListSection header="Músculos más trabajados">
          {focus.map((muscle) => (
            <div key={muscle.slug} className="group-row flex">
              <div className="row-body ml-4 grid flex-1 gap-2 py-3 pr-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-body">{muscle.name}</span>
                  <span className="text-subhead text-label-2 tabular-nums">
                    {muscle.sets} series · {formatVolume(muscle.volume)}
                  </span>
                </div>
                <MeterBar value={muscle.volume / maxFocus} color="var(--blue)" />
              </div>
            </div>
          ))}
        </ListSection>
      ) : null}

      {hasHistory ? (
        <ListSection header="Historial">
          {history.map((item) => (
            <ListRow
              key={item.sessionId}
              onClick={() => setSession(item)}
              leading={<SessionDot title={item.title} />}
              title={item.title}
              subtitle={`${capitalize(formatRelativeDay(item.startedAt))} · ${item.totalSets} series · ${formatVolume(item.totalLoadKg)}`}
            />
          ))}
        </ListSection>
      ) : null}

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
  return (
    <Sheet open={Boolean(session)} onOpenChange={(open) => !open && onClose()} title={session?.title ?? "Entrenamiento"}>
      {session ? (
        <div className="grid gap-6 pt-2">
          <p className="text-center text-subhead text-label-2">
            {capitalize(new Date(session.startedAt).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }))} ·{" "}
            {formatTime(session.startedAt)}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Tile label="Series" value={`${session.totalSets}`} />
            <Tile label="Volumen" value={formatVolume(session.totalLoadKg)} />
            <Tile label="RPE medio" value={formatNumber(session.averageRpe)} />
            <Tile label="RPE máximo" value={`${session.peakRpe}`} />
          </div>
          {session.topMuscles.length > 0 ? (
            <ListSection header="Músculos principales">
              {session.topMuscles.map((muscle) => (
                <ListRow
                  key={muscle.muscleSlug}
                  title={muscle.muscleName}
                  value={`${muscle.totalSets} series · ${formatVolume(muscle.totalLoadKg)}`}
                />
              ))}
            </ListSection>
          ) : null}
        </div>
      ) : null}
    </Sheet>
  );
}
