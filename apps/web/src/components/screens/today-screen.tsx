"use client";

import { mealTotals } from "@musculator/domain";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AnatomyMap } from "@/components/charts/anatomy-map";
import { ActivityRings, ProgressRing } from "@/components/charts/rings";
import { Screen } from "@/components/shell/screen";
import { useMachinePhoto } from "@/components/sheets/machine-sheet";
import { useMealSheet } from "@/components/sheets/meal-sheet";
import { DayRows, StartWorkoutButton } from "@/components/sheets/start-workout";
import { ButtonLink } from "@/components/ui/button";
import { IconCamera, IconChat, IconChevronRight, IconDrop, IconDumbbell, IconPerson, IconSparkles } from "@/components/ui/icons";
import { Card, ListRow, ListSection, SectionTitle } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { useTraining } from "@/lib/store/training-store";
import { dailyTips, recoveryAsLoad } from "@/lib/training/insights";
import { capitalize, currentWeekStrip, describeSets, formatNumber, formatRelativeDay, formatVolume, readinessCopy } from "@/lib/training/metrics";
import { cn } from "@/lib/ui/cn";

export function TodayScreen() {
  const { session, totals, history, data, today, day, saveDay, readiness, targets, loaded, setProfileOpen } = useTraining();
  const [readinessOpen, setReadinessOpen] = useState(false);
  const [eyebrow, setEyebrow] = useState<string | undefined>(undefined);
  const machine = useMachinePhoto();
  const meal = useMealSheet(today);

  useEffect(() => {
    setEyebrow(capitalize(new Date().toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })));
  }, [today]);

  const strip = currentWeekStrip(history);
  const trainedDays = strip.filter((item) => item.trained).length;
  const eaten = mealTotals(data.meals.filter((item) => item.day === today));
  const copy = readinessCopy[readiness.status];
  const recovery = useMemo(() => recoveryAsLoad(data.workouts), [data.workouts]);
  const tips = today ? dailyTips(data, today, readiness, targets) : [];
  const goal = data.profile.daysPerWeek;

  return (
    <Screen title="Hoy" eyebrow={eyebrow}>
      {loaded && !targets ? (
        <Card onClick={() => setProfileOpen(true)} className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-tint-soft text-tint">
            <IconPerson size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-headline font-semibold">Completá tu perfil</span>
            <span className="block text-subhead text-label-2">Con peso, altura y objetivo se calculan tus calorías y proteína.</span>
          </span>
          <IconChevronRight size={16} strokeWidth={2.4} className="text-label-3" />
        </Card>
      ) : null}

      <Card onClick={() => setReadinessOpen(true)} className="flex items-center gap-5">
        <ActivityRings
          size={128}
          stroke={15}
          rings={[
            { value: (readiness.score ?? 0) / 100, color: "var(--ring-readiness)" },
            { value: trainedDays / goal, color: "var(--ring-volume)" },
            { value: targets ? eaten.kcal / targets.kcal : 0, color: "var(--ring-energy)" },
          ]}
        />
        <dl className="grid min-w-0 flex-1 gap-2.5">
          <RingStat label="Preparación" color="var(--ring-readiness)" value={readiness.score === null ? "—" : `${readiness.score}`} unit={readiness.score === null ? " cargá tu sueño" : "/100"} />
          <RingStat label="Entrenos" color="var(--ring-volume)" value={`${trainedDays}`} unit={`/${goal} esta semana`} />
          <RingStat label="Comida" color="var(--ring-energy)" value={formatNumber(eaten.kcal, 0)} unit={targets ? `/${formatNumber(targets.kcal, 0)} kcal` : " kcal"} />
        </dl>
      </Card>

      <div className="grid grid-cols-4 gap-2.5">
        <Quick label="Comida" color="var(--ring-energy)" icon={<IconCamera size={23} />} onClick={meal.openPhoto} />
        <Quick label="Máquina" color="var(--tint)" icon={<IconDumbbell size={23} />} onClick={machine.open} />
        <Quick label={day.waterMl ? `${formatNumber(day.waterMl / 1000, 2)} L` : "Agua"} aria="Sumar un vaso de agua" color="var(--cyan)" icon={<IconDrop size={23} />} onClick={() => saveDay({ waterMl: Math.min(15000, day.waterMl + 250) })} />
        <Quick label="Coach" color="var(--purple)" icon={<IconChat size={23} />} href="/coach" />
      </div>

      {tips.length > 0 ? (
        <section className="grid gap-3 rounded-card bg-grouped-2 p-4 shadow-card">
          <p className="flex items-center gap-1.5 text-subhead font-semibold text-ios-purple">
            <IconSparkles size={16} strokeWidth={2} />
            Para tener en cuenta
          </p>
          {tips.map((tip) => (
            <p key={tip} className="text-body">
              {tip}
            </p>
          ))}
        </section>
      ) : null}

      <section className="grid gap-2">
        <SectionTitle
          action={
            <ButtonLink href="/train" variant="plain" size="sm" className="px-0">
              Editar
            </ButtonLink>
          }
        >
          Próximo entrenamiento
        </SectionTitle>
        <div className="overflow-hidden rounded-card bg-grouped-2 shadow-card">
          <div className="p-4 pb-3">
            <p className="text-title2 font-bold">{session.title}</p>
            <p className="mt-0.5 text-subhead text-label-2">
              {totals.exercises} ejercicios · {totals.sets} series{totals.volume > 0 ? ` · ${formatVolume(totals.volume)}` : ""}
            </p>
          </div>
          <ul className="mx-4 grid">
            {session.entries.slice(0, 4).map((entry, index) => (
              <li key={`${entry.slug}-${index}`} className="hairline-t flex items-center gap-3 py-2.5">
                <span className="numeric flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-fill-3 text-caption1 font-bold text-label-2">{index + 1}</span>
                <span className="min-w-0 flex-1 truncate text-body">{entry.name}</span>
                <span className="shrink-0 text-footnote text-label-2 tabular-nums">{describeSets(entry.sets).replace(/ · RPE \d+$/, "")}</span>
              </li>
            ))}
            {session.entries.length > 4 ? <li className="hairline-t py-2.5 text-footnote text-label-2">+{session.entries.length - 4} ejercicios más</li> : null}
          </ul>
          <div className="p-4 pt-2">
            <StartWorkoutButton />
          </div>
        </div>
      </section>

      <section className="grid gap-2">
        <SectionTitle>Esta semana</SectionTitle>
        <Card href="/progress" className="grid grid-cols-7 gap-1 text-center">
          {strip.map((item) => (
            <div key={item.key} className="flex flex-col items-center gap-1.5">
              <span className={cn("text-caption2 font-semibold", item.isToday ? "text-tint" : "text-label-2")}>{item.letter}</span>
              <span
                className={cn(
                  "numeric flex h-9 w-9 items-center justify-center rounded-full text-subhead font-semibold",
                  item.trained ? "bg-tint text-tint-contrast" : item.isToday ? "text-tint ring-2 ring-tint ring-inset" : item.isFuture ? "text-label-3" : "bg-fill-4 text-label-2",
                )}
              >
                {item.day}
              </span>
            </div>
          ))}
        </Card>
      </section>

      <ListSection header="Tu día" footer="Se guarda solo.">
        <DayRows />
      </ListSection>

      {history.length > 0 ? (
        <ListSection header="Recientes">
          {history.slice(0, 3).map((item) => (
            <ListRow key={item.sessionId} href="/progress" title={item.title} subtitle={`${capitalize(formatRelativeDay(item.startedAt))} · ${item.totalSets} series · ${formatVolume(item.totalLoadKg)}`} />
          ))}
        </ListSection>
      ) : null}

      <Sheet open={readinessOpen} onOpenChange={setReadinessOpen} title="Preparación" size="large">
        <div className="grid gap-6 pt-2">
          <div className="flex flex-col items-center gap-3 text-center">
            <ProgressRing value={(readiness.score ?? 0) / 100} color={copy.color} size={150} stroke={16}>
              <span className="numeric text-large-title font-bold leading-none">{readiness.score ?? "—"}</span>
              <span className="mt-1 text-caption1 text-label-2">de 100</span>
            </ProgressRing>
            <p className="text-title3 font-bold">{readiness.score === null ? "Todavía faltan datos" : copy.label}</p>
          </div>
          <ListSection header="De dónde sale" footer="Es una estimación: 60% la recuperación de los músculos del próximo entrenamiento y 40% tu sueño de anoche.">
            <ListRow title="Músculos del plan" value={readiness.muscles === null ? "Sin entrenos" : `${readiness.muscles}%`} />
            <ListRow title="Sueño" value={readiness.sleep === null ? "Sin cargar" : `${formatNumber(day.sleepHours ?? 0)} h`} />
          </ListSection>
          {recovery.length > 0 ? (
            <section className="grid gap-2">
              <SectionTitle>Recuperación por músculo</SectionTitle>
              <Card>
                <AnatomyMap muscles={recovery} />
              </Card>
            </section>
          ) : null}
        </div>
      </Sheet>
      {machine.element}
      {meal.element}
    </Screen>
  );
}

function Quick({ label, aria, icon, color, onClick, href }: { label: string; aria?: string; icon: ReactNode; color: string; onClick?: () => void; href?: string }) {
  return (
    <Card {...(onClick ? { onClick } : {})} {...(href ? { href } : {})} className="!px-1 !py-3 !text-center">
      <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full" style={{ color, background: `color-mix(in srgb, ${color} 16%, transparent)` }}>
        {icon}
      </span>
      {aria ? <span className="sr-only">{aria}</span> : null}
      <span className="mt-1.5 block truncate text-caption1 font-medium text-label">{label}</span>
    </Card>
  );
}

function RingStat({ label, color, value, unit }: { label: string; color: string; value: string; unit: string }) {
  return (
    <div>
      <dt className="text-subhead font-semibold text-label">{label}</dt>
      <dd className="numeric text-title3 font-bold leading-tight" style={{ color }}>
        {value}
        <span className="text-footnote font-semibold">{unit}</span>
      </dd>
    </div>
  );
}
