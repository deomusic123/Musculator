"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProgressRing } from "@/components/charts/rings";
import { Button } from "@/components/ui/button";
import { FieldRow, InlineStepper } from "@/components/ui/controls";
import { IconMoon, IconPlay, IconScale } from "@/components/ui/icons";
import { ListRow, ListSection, RowIcon } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { useTraining } from "@/lib/store/training-store";
import { clamp, formatNumber, formatVolume, muscleLabel, readinessCopy } from "@/lib/training/metrics";
import { unlockSound } from "@/lib/ui/sound";

/**
 * The one entry point to a live workout. If a workout is already running it
 * simply resumes it; otherwise it shows a quick recovery check-in first.
 */
export function StartWorkoutButton({ label = "Empezar entrenamiento", block = true }: { label?: string | undefined; block?: boolean | undefined }) {
  const router = useRouter();
  const { live } = useTraining();
  const [open, setOpen] = useState(false);

  if (live) {
    return (
      <Button size="lg" block={block} icon={<IconPlay size={18} />} onClick={() => router.push("/live")}>
        Continuar entrenamiento
      </Button>
    );
  }

  return (
    <>
      <Button size="lg" block={block} icon={<IconPlay size={18} />} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <CheckInSheet open={open} onOpenChange={setOpen} />
    </>
  );
}

function CheckInSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const { session, totals, readiness, startWorkout } = useTraining();
  const copy = readinessCopy[readiness.status];

  const begin = () => {
    unlockSound();
    startWorkout();
    onOpenChange(false);
    router.push("/live");
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Antes de empezar"
      footer={
        <Button size="lg" block icon={<IconPlay size={18} />} onClick={begin}>
          Empezar
        </Button>
      }
    >
      <div className="grid gap-6 pt-2">
        <div className="flex items-center gap-4 rounded-card bg-grouped-2 p-4 shadow-card">
          <ProgressRing value={(readiness.score ?? 0) / 100} color={copy.color} size={84} stroke={10}>
            <span className="numeric text-title2 font-bold">{readiness.score ?? "—"}</span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="text-caption1 font-semibold uppercase tracking-wide" style={{ color: readiness.score === null ? "var(--label-2)" : copy.color }}>
              {readiness.score === null ? "Cargá tu sueño" : copy.label}
            </p>
            <p className="mt-1 truncate text-title3 font-bold">{session.title}</p>
            <p className="text-subhead text-label-2">
              {totals.exercises} ejercicios · {totals.sets} series{totals.volume > 0 ? ` · ${formatVolume(totals.volume)}` : ""}
            </p>
          </div>
        </div>

        {readiness.limiting ? (
          <p className="rounded-group bg-[color-mix(in_srgb,var(--orange)_14%,transparent)] p-4 text-subhead">
            <span className="font-semibold">{muscleLabel[readiness.limiting.muscle]}</span> está al {readiness.limiting.recovered}% de recuperación estimada. Bajá una o dos series ahí.
          </p>
        ) : null}

        <ListSection header="¿Cómo llegás hoy?" footer="Con esto y tus entrenos anteriores se calcula tu preparación. Las molestias aparecen en el informe para tu entrenador.">
          <DayRows />
        </ListSection>
      </div>
    </Sheet>
  );
}

/** Sueño, peso y molestias del dia. Se usan antes de entrenar y en Hoy. */
export function DayRows() {
  const { day, weightKg, saveDay } = useTraining();
  const sleep = day.sleepHours;
  const weight = day.weightKg ?? weightKg;

  return (
    <>
      <ListRow
        leading={
          <RowIcon color="var(--indigo)">
            <IconMoon size={17} strokeWidth={2} />
          </RowIcon>
        }
        title="Dormí"
        subtitle={sleep === null ? "Sin cargar" : `${formatNumber(sleep)} h`}
        trailing={
          <InlineStepper
            label="sueño"
            canDecrement={sleep === null || sleep > 0}
            canIncrement={sleep === null || sleep < 14}
            onDecrement={() => saveDay({ sleepHours: sleep === null ? 7 : clamp(sleep - 0.5, 0, 14) })}
            onIncrement={() => saveDay({ sleepHours: sleep === null ? 7.5 : clamp(sleep + 0.5, 0, 14) })}
          />
        }
      />
      <ListRow
        leading={
          <RowIcon color="var(--blue)">
            <IconScale size={17} strokeWidth={2} />
          </RowIcon>
        }
        title="Peso"
        subtitle={day.weightKg !== null ? `${formatNumber(day.weightKg, 1)} kg hoy` : weight ? `Último: ${formatNumber(weight, 1)} kg` : "Sin cargar"}
        trailing={
          <span className="flex items-center gap-2">
            <InlineStepper
              label="peso"
              onDecrement={() => saveDay({ weightKg: weight === null ? 75 : clamp(Math.round((weight - 0.1) * 10) / 10, 30, 300) })}
              onIncrement={() => saveDay({ weightKg: weight === null ? 75 : clamp(Math.round((weight + 0.1) * 10) / 10, 30, 300) })}
            />
          </span>
        }
      />
      <FieldRow
        key={day.day}
        label="Molestias"
        placeholder="Ninguna"
        maxLength={300}
        defaultValue={day.pain ?? ""}
        onBlur={(event) => {
          const pain = event.target.value.trim() || null;
          if (pain !== day.pain) saveDay({ pain });
        }}
      />
    </>
  );
}
