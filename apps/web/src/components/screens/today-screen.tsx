"use client";

import { useEffect, useState } from "react";
import { ActivityRings, ProgressRing } from "@/components/charts/rings";
import { Screen } from "@/components/shell/screen";
import { StartWorkoutButton } from "@/components/sheets/start-workout";
import { ButtonLink } from "@/components/ui/button";
import { IconCalendar, IconChevronRight, IconPerson, IconSparkles } from "@/components/ui/icons";
import { Card, CardEyebrow, ListRow, ListSection, SectionTitle } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { useTraining } from "@/lib/store/training-store";
import {
  capitalize,
  currentWeekStrip,
  describeSets,
  energyEstimate,
  formatNumber,
  formatRelativeDay,
  formatVolume,
  readinessCopy,
  weeklyStats,
} from "@/lib/training/metrics";
import { cn } from "@/lib/ui/cn";

const WEEKLY_SESSION_GOAL = 4;

function useTodayLabel() {
  const [label, setLabel] = useState<string | undefined>(undefined);

  useEffect(() => {
    setLabel(
      capitalize(new Date().toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })),
    );
  }, []);

  return label;
}

export function TodayScreen() {
  const { session, analysis, totals, history, selectedClient, setAthletesOpen, storage, clientsLoaded } = useTraining();
  const [readinessOpen, setReadinessOpen] = useState(false);
  const [tipsOpen, setTipsOpen] = useState(false);
  const today = useTodayLabel();

  const energy = energyEstimate(session, analysis, selectedClient);
  const week = weeklyStats(history);
  const strip = currentWeekStrip(history);
  const readiness = readinessCopy[analysis.readiness.status];
  const [tip, ...moreTips] = analysis.recommendations;

  return (
    <Screen title="Hoy" eyebrow={today}>
      {clientsLoaded && storage === "supabase" && !selectedClient ? (
        <Card onClick={() => setAthletesOpen(true)} className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-tint-soft text-tint">
            <IconPerson size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-headline font-semibold">Creá tu primer atleta</span>
            <span className="block text-subhead text-label-2">Para guardar entrenamientos e historial.</span>
          </span>
          <IconChevronRight size={16} strokeWidth={2.4} className="text-label-3" />
        </Card>
      ) : null}

      {/* Daily rings */}
      <section className="grid gap-2">
        <SectionTitle>Resumen</SectionTitle>
        <Card onClick={() => setReadinessOpen(true)} className="flex items-center gap-5">
          <ActivityRings
            size={128}
            stroke={15}
            rings={[
              { value: analysis.readiness.score / 100, color: "var(--ring-readiness)" },
              { value: week.count / WEEKLY_SESSION_GOAL, color: "var(--ring-volume)" },
              { value: energy.progress, color: "var(--ring-energy)" },
            ]}
          />
          <dl className="grid min-w-0 flex-1 gap-2.5">
            <RingStat label="Readiness" color="var(--ring-readiness)" value={`${analysis.readiness.score}`} unit="/100" />
            <RingStat label="Entrenos" color="var(--ring-volume)" value={`${week.count}`} unit={`/${WEEKLY_SESSION_GOAL} sem`} />
            <RingStat
              label="Energía"
              color="var(--ring-energy)"
              value={`${formatNumber(energy.projected / 1000, 1)}k`}
              unit={` / ${formatNumber(energy.target / 1000, 1)}k kcal`}
            />
          </dl>
        </Card>
      </section>

      {/* Today's workout */}
      <section className="grid gap-2">
        <SectionTitle action={<ButtonLink href="/train" variant="plain" size="sm" className="px-0">Editar</ButtonLink>}>
          Entrenamiento de hoy
        </SectionTitle>
        <div className="overflow-hidden rounded-card bg-grouped-2 shadow-card">
          <div className="p-4 pb-3">
            <p className="text-caption1 font-semibold uppercase tracking-wide" style={{ color: readiness.color }}>
              {readiness.label}
            </p>
            <p className="mt-1 text-title2 font-bold">{session.title}</p>
            <p className="mt-0.5 text-subhead text-label-2">
              {totals.exercises} ejercicios · {totals.sets} series · {formatVolume(totals.volume)}
            </p>
          </div>
          <ul className="mx-4 grid">
            {session.entries.slice(0, 4).map((entry, index) => (
              <li key={`${entry.slug}-${index}`} className="hairline-t flex items-center gap-3 py-2.5">
                <span className="numeric flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-fill-3 text-caption1 font-bold text-label-2">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-body">{entry.name}</span>
                <span className="shrink-0 text-footnote text-label-2 tabular-nums">{describeSets(entry.sets)}</span>
              </li>
            ))}
            {session.entries.length > 4 ? (
              <li className="hairline-t py-2.5 text-footnote text-label-2">+{session.entries.length - 4} ejercicios más</li>
            ) : null}
          </ul>
          <div className="p-4 pt-2">
            <StartWorkoutButton />
          </div>
        </div>
      </section>

      {/* Coach tip */}
      {tip ? (
        <Card onClick={() => setTipsOpen(true)} className="grid gap-2">
          <CardEyebrow
            color="var(--purple)"
            icon={<IconSparkles size={16} strokeWidth={2} />}
            trailing={moreTips.length > 0 ? `+${moreTips.length}` : undefined}
          >
            Sugerencia
          </CardEyebrow>
          <p className="text-body text-label">{tip}</p>
        </Card>
      ) : null}

      {/* This week */}
      <section className="grid gap-2">
        <SectionTitle>Esta semana</SectionTitle>
        <Card href="/progress" className="grid gap-4">
          <CardEyebrow color="var(--tint)" icon={<IconCalendar size={16} strokeWidth={2} />}>
            Constancia
          </CardEyebrow>
          <div className="grid grid-cols-7 gap-1 text-center">
            {strip.map((day) => (
              <div key={day.key} className="flex flex-col items-center gap-1.5">
                <span className={cn("text-caption2 font-semibold", day.isToday ? "text-tint" : "text-label-2")}>
                  {day.letter}
                </span>
                <span
                  className={cn(
                    "numeric flex h-9 w-9 items-center justify-center rounded-full text-subhead font-semibold",
                    day.trained
                      ? "bg-tint text-tint-contrast"
                      : day.isToday
                        ? "text-tint ring-2 ring-tint ring-inset"
                        : day.isFuture
                          ? "text-label-3"
                          : "bg-fill-4 text-label-2",
                  )}
                >
                  {day.day}
                </span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <MiniStat label="Entrenos" value={`${week.count}`} />
            <MiniStat label="Series" value={`${week.sets}`} />
            <MiniStat label="Volumen" value={formatVolume(week.volume)} />
          </div>
        </Card>
      </section>

      <ListSection
        header="Recientes"
        action={history.length > 0 ? <ButtonLink href="/progress" variant="plain" size="sm" className="h-auto px-0 text-footnote">Ver todo</ButtonLink> : undefined}
        footer={
          history.length === 0
            ? storage === "supabase"
              ? "Todavía no hay entrenamientos guardados para este atleta."
              : "Vista previa: los entrenamientos no se guardan hasta configurar Supabase."
            : undefined
        }
      >
        {history.length > 0 ? (
          history.slice(0, 3).map((item) => (
            <ListRow
              key={item.sessionId}
              href="/progress"
              title={item.title}
              subtitle={`${capitalize(formatRelativeDay(item.startedAt))} · ${item.totalSets} series · ${formatVolume(item.totalLoadKg)}`}
            />
          ))
        ) : (
          <ListRow title="Sin entrenamientos aún" disabled />
        )}
      </ListSection>

      <ReadinessSheet open={readinessOpen} onOpenChange={setReadinessOpen} />

      <Sheet open={tipsOpen} onOpenChange={setTipsOpen} title="Sugerencias">
        <div className="grid gap-3 pt-2">
          {analysis.recommendations.map((recommendation) => (
            <div key={recommendation} className="flex gap-3 rounded-group bg-grouped-2 p-4 shadow-card">
              <IconSparkles size={20} className="mt-0.5 shrink-0 text-ios-purple" />
              <p className="text-body">{recommendation}</p>
            </div>
          ))}
        </div>
      </Sheet>
    </Screen>
  );
}

function RingStat({ label, color, value, unit }: { label: string; color: string; value: string; unit: string }) {
  return (
    <div>
      <dt className="text-subhead font-semibold text-label">{label}</dt>
      <dd className="numeric text-title3 font-bold leading-tight" style={{ color }}>
        {value}
        <span className="text-subhead font-semibold">{unit}</span>
      </dd>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[12px] bg-fill-4 px-3 py-2">
      <p className="text-caption1 text-label-2">{label}</p>
      <p className="numeric text-headline font-bold">{value}</p>
    </div>
  );
}

export function ReadinessSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { analysis } = useTraining();
  const readiness = readinessCopy[analysis.readiness.status];
  const { centralPenalty, localPenalty, recoveryBonus, score } = analysis.readiness;

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Readiness">
      <div className="grid gap-6 pt-2">
        <div className="flex flex-col items-center gap-3 text-center">
          <ProgressRing value={score / 100} color={readiness.color} size={150} stroke={16}>
            <span className="numeric text-large-title font-bold leading-none">{score}</span>
            <span className="mt-1 text-caption1 text-label-2">de 100</span>
          </ProgressRing>
          <div>
            <p className="text-title3 font-bold" style={{ color: readiness.color }}>
              {readiness.label}
            </p>
            <p className="mt-1 px-6 text-subhead text-label-2">
              Estimación del sistema nervioso y muscular según el plan de hoy y tu recuperación.
            </p>
          </div>
        </div>

        <ListSection header="Desglose" footer="Las penalidades bajan el score; el sueño, carbohidratos e hidratación lo suben.">
          <ListRow title="Fatiga central" value={`−${formatNumber(centralPenalty)}`} />
          <ListRow title="Fatiga local" value={`−${formatNumber(localPenalty)}`} />
          <ListRow title="Bonus de recuperación" value={`+${formatNumber(recoveryBonus)}`} />
        </ListSection>

        {analysis.readiness.status === "red" ? (
          <div className="rounded-group bg-[color-mix(in_srgb,var(--red)_12%,transparent)] p-4">
            <p className="text-headline font-semibold text-ios-red">Priorizá recuperación</p>
            <p className="mt-1 text-subhead text-label">
              La carga neural y local se superponen. Bajá series al fallo y moderá la intensidad hoy.
            </p>
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}
