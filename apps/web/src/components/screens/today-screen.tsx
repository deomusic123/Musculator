"use client";

import { dayKey, mealTotals } from "@musculator/domain";
import { useMemo, useState, type ReactNode } from "react";
import { AnatomyMap } from "@/components/charts/anatomy-map";
import { ObjectBars } from "@/components/charts/object-bars";
import { ProgressRing } from "@/components/charts/rings";
import { Screen } from "@/components/shell/screen";
import { DayRows, StartWorkoutButton } from "@/components/sheets/start-workout";
import { ButtonLink } from "@/components/ui/button";
import { CountUp } from "@/components/ui/count-up";
import { IconChevronRight, IconPlus } from "@/components/ui/icons";
import { Card, ListRow, ListSection, SectionTitle } from "@/components/ui/list";
import { bigTitle, ObjectImage, Thumb } from "@/components/ui/object";
import { Sheet } from "@/components/ui/sheet";
import { useTraining } from "@/lib/store/training-store";
import { dailyTips, recoveryAsLoad } from "@/lib/training/insights";
import { capitalize, currentWeekStrip, describeSets, entryVolume, formatNumber, formatVolume, muscleLabel, readinessCopy } from "@/lib/training/metrics";
import { gearFor, glowFor } from "@/lib/ui/objects";
import { cn } from "@/lib/ui/cn";

export function TodayScreen() {
  const { session, totals, history, data, today, day, live, saveDay, readiness, targets, loaded, setProfileOpen } = useTraining();
  const [readinessOpen, setReadinessOpen] = useState(false);

  const strip = currentWeekStrip(history);
  const trainedDays = strip.filter((item) => item.trained).length;
  const eaten = mealTotals(data.meals.filter((item) => item.day === today));
  const copy = readinessCopy[readiness.status];
  const recovery = useMemo(() => recoveryAsLoad(data.workouts), [data.workouts]);
  const tips = today ? dailyTips(data, today, readiness, targets) : [];
  const gear = gearFor(session.entries[0]?.slug);
  const muscles = Array.from(new Set(session.entries.map((entry) => muscleLabel[entry.primaryMuscle].split(" ")[0]!))).slice(0, 3);
  const muscleText = capitalize(muscles.join(", ").replace(/, ([^,]*)$/, " y $1").toLowerCase().replace(/ y (?=i)/, " e "));
  const proteinLeft = targets ? Math.round(targets.protein - eaten.protein) : null;

  // La fecha depende del telefono: hasta conocerla no se escribe.
  const title = today ? capitalize(new Date(`${today}T12:00:00`).toLocaleDateString("es-AR", { weekday: "long", day: "numeric" }).replace(",", "")) : "Hoy";

  return (
    <Screen
      title={title}
      glow={glowFor(gear)}
      actions={
        <ButtonLink href="/coach" variant="gray" size="sm">
          Coach
        </ButtonLink>
      }
    >
      <section>
        <p className="text-callout text-label-2">{live ? "Estás entrenando" : "Tu próximo entreno"}</p>
        <p className={cn("big-number mt-1.5 -ml-0.5 line-clamp-2 pb-1 !leading-[1.02]", bigTitle(session.title))}>{session.title}</p>
        <p className="mt-1.5 text-body font-[560] tracking-[-0.012em]">
          {muscleText}.{" "}
          <span className="font-normal text-label-2">
            {totals.sets} {totals.sets === 1 ? "serie" : "series"}.
          </span>
        </p>
        <ObjectImage name={gear} className="mx-auto my-3 h-[min(34dvh,280px)] w-full" />
        <StartWorkoutButton label="Empezar" />
      </section>

      {loaded && !targets ? (
        <Card onClick={() => setProfileOpen(true)} className="flex items-center gap-3">
          <span className="min-w-0 flex-1">
            <span className="block text-headline font-semibold">Completá tu perfil</span>
            <span className="block text-subhead text-label-2">Con peso, altura y objetivo se calculan tus calorías y proteína.</span>
          </span>
          <IconChevronRight size={16} strokeWidth={2.4} className="text-label-3" />
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5">
        <Tile
          href="/nutrition"
          object="pollo"
          color="#7a4520"
          label="Proteína"
          value={proteinLeft === null ? `${Math.round(eaten.protein)} g` : proteinLeft > 0 ? `${proteinLeft} g` : "Lista"}
          note={proteinLeft === null ? "comiste hoy" : proteinLeft > 0 ? "te faltan" : `${Math.round(eaten.protein)} g hoy`}
          progress={targets ? eaten.protein / targets.protein : undefined}
        />
        <Tile
          onClick={() => saveDay({ waterMl: Math.min(15000, day.waterMl + 250) })}
          aria="Sumar un vaso de agua"
          object="botella"
          color="#1c4b9a"
          label="Agua"
          value={<CountUp value={day.waterMl / 1000} format={(value) => `${formatNumber(value, 2)} L`} />}
          progress={targets ? day.waterMl / targets.waterMl : undefined}
          note={
            <span className="flex items-center gap-1">
              <IconPlus size={13} strokeWidth={2.8} />
              un vaso
            </span>
          }
        />
        <Tile href="/progress" object="discos" color="#1c4b9a" label="Semana" value={`${trainedDays} de ${data.profile.daysPerWeek}`} note="entrenos" progress={trainedDays / data.profile.daysPerWeek} />
        <Tile
          onClick={() => setReadinessOpen(true)}
          object="cama"
          color="#34506e"
          label="Preparación"
          value={readiness.score === null ? "—" : `${readiness.score}`}
          note={readiness.score === null ? "cargá tu sueño" : copy.short.toLowerCase()}
          progress={readiness.score === null ? undefined : readiness.score / 100}
        />
      </div>

      <WeekBars />

      {tips.length > 0 ? (
        <section className="grid gap-2.5">
          <SectionTitle>Para tener en cuenta</SectionTitle>
          <Card className="grid gap-3">
            {tips.map((tip) => (
              <p key={tip} className="text-body tracking-[-0.012em]">
                {tip}
              </p>
            ))}
          </Card>
        </section>
      ) : null}

      <ListSection
        header="El entreno"
        action={
          <ButtonLink href="/train" variant="gray" size="sm">
            Editar
          </ButtonLink>
        }
      >
        {session.entries.map((entry, index) => (
          <ListRow key={`${entry.slug}-${index}`} href="/train" chevron={false} leading={<Thumb name={gearFor(entry.slug)} />} title={entry.name} subtitle={describeSets(entry.sets).replace(/ · RPE \d+$/, "")} />
        ))}
      </ListSection>

      <ListSection header="Tu día" footer="Se guarda solo.">
        <DayRows />
      </ListSection>

      <Sheet open={readinessOpen} onOpenChange={setReadinessOpen} title="Preparación" size="large">
        <div className="grid grid-cols-1 gap-7 pt-2">
          <div className="flex flex-col items-center gap-3 text-center">
            <ProgressRing value={(readiness.score ?? 0) / 100} color={copy.color} size={170} stroke={14}>
              <span className="big-number text-[56px]">{readiness.score ?? "—"}</span>
              <span className="mt-1.5 text-footnote text-label-2">de 100</span>
            </ProgressRing>
            <p className="text-title3 font-semibold tracking-[-0.03em]">{readiness.score === null ? "Todavía faltan datos" : copy.label}</p>
          </div>
          <ListSection header="De dónde sale" footer="Es una estimación: 60% la recuperación de los músculos del próximo entrenamiento y 40% tu sueño de anoche.">
            <ListRow leading={<Thumb name={gear} />} title="Músculos del plan" value={readiness.muscles === null ? "Sin entrenos" : `${readiness.muscles}%`} />
            <ListRow leading={<Thumb name="cama" />} title="Sueño" value={readiness.sleep === null ? "Sin cargar" : `${formatNumber(day.sleepHours ?? 0)} h`} />
          </ListSection>
          {recovery.length > 0 ? (
            <section className="grid gap-2.5">
              <SectionTitle>Recuperación por músculo</SectionTitle>
              <Card>
                <AnatomyMap muscles={recovery} />
              </Card>
            </section>
          ) : null}
        </div>
      </Sheet>
    </Screen>
  );
}

function Tile({ label, value, note, object, color, aria, progress, onClick, href }: { label: string; value: ReactNode; progress?: number | undefined; note: ReactNode; object: string; color: string; aria?: string; onClick?: () => void; href?: string }) {
  return (
    <Card {...(onClick ? { onClick } : {})} {...(href ? { href } : {})} className="relative h-[124px] overflow-hidden !rounded-[24px]">
      <span aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(90% 80% at 85% 95%, ${color}99, transparent 100%)` }} />
      <ObjectImage name={object} className="absolute -right-3 -bottom-2 h-[78px] w-[80px]" />
      <span className="absolute inset-x-4 top-3.5 block">
        {aria ? <span className="sr-only">{aria}</span> : null}
        <span className="block text-[14px] font-[560] text-[#dfe4e9]">{label}</span>
        <span className="big-number mt-1.5 block text-[28px] !leading-[1.05] !tracking-[-0.04em]">{value}</span>
        <span className="mt-0.5 block text-[14px] text-label-2">{note}</span>
      </span>
      {progress === undefined ? null : (
        <span aria-hidden className="absolute bottom-3.5 left-4 h-1 w-[76px] overflow-hidden rounded-full bg-fill-2">
          <span className={cn("block h-full rounded-full transition-[width] duration-500", progress >= 1 ? "bg-done" : "bg-white")} style={{ width: `${Math.min(Math.max(progress, 0), 1) * 100}%` }} />
        </span>
      )}
    </Card>
  );
}

/** Los kilos de cada dia de la semana, con el equipo que usaste arriba de la barra. */
function WeekBars() {
  const { history, data } = useTraining();
  const strip = currentWeekStrip(history);
  const days = strip.map((item) => {
    const records = data.workouts.filter((record) => dayKey(new Date(record.startedAt)) === item.key);
    const entries = records.flatMap((record) => record.entries);
    return { ...item, records: records.length, kg: entries.reduce((sum, entry) => sum + entryVolume(entry.sets, entry.slug), 0), gear: gearFor(entries[0]?.slug) };
  });
  const top = Math.max(...days.map((item) => item.kg), 1);
  const total = days.reduce((sum, item) => sum + item.kg, 0);

  return (
    <section className="grid gap-2.5">
      <SectionTitle action={total > 0 ? <span className="text-subhead text-label-2">{formatVolume(total)} levantados</span> : undefined}>Esta semana</SectionTitle>
      {total === 0 && days.every((item) => item.records === 0) ? <p className="px-1 text-body text-label-2">Todavía no entrenaste. Tu primer entreno aparece acá.</p> : null}
      <ObjectBars
        height={days.some((item) => item.records > 0) ? 128 : -20}
        bars={days.map((item) => ({
          key: item.key,
          label: item.letter,
          text: item.kg > 0 ? formatNumber(item.kg / 1000, 1) : "✓",
          size: item.kg / top,
          object: item.records > 0 ? item.gear : undefined,
          active: item.isToday && item.records > 0,
          empty: item.records === 0,
          spoken: item.records > 0 ? formatVolume(item.kg) : "sin entreno",
        }))}
      />
    </section>
  );
}
