"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProgressRing } from "@/components/charts/rings";
import { Button } from "@/components/ui/button";
import { InlineStepper } from "@/components/ui/controls";
import { IconDrop, IconFlame, IconMoon, IconPlay } from "@/components/ui/icons";
import { ListRow, ListSection, RowIcon } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { useTraining } from "@/lib/store/training-store";
import { clamp, formatNumber, formatVolume, readinessCopy } from "@/lib/training/metrics";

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
  const { session, totals, analysis, startWorkout } = useTraining();
  const readiness = readinessCopy[analysis.readiness.status];

  const begin = () => {
    startWorkout();
    onOpenChange(false);
    router.push("/live");
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Check-in"
      footer={
        <Button size="lg" block icon={<IconPlay size={18} />} onClick={begin}>
          Empezar
        </Button>
      }
    >
      <div className="grid gap-6 pt-2">
        <div className="flex items-center gap-4 rounded-card bg-grouped-2 p-4 shadow-card">
          <ProgressRing value={analysis.readiness.score / 100} color={readiness.color} size={84} stroke={10}>
            <span className="numeric text-title2 font-bold">{analysis.readiness.score}</span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="text-caption1 font-semibold uppercase tracking-wide" style={{ color: readiness.color }}>
              {readiness.label}
            </p>
            <p className="mt-1 truncate text-title3 font-bold">{session.title}</p>
            <p className="text-subhead text-label-2">
              {totals.exercises} ejercicios · {totals.sets} series · {formatVolume(totals.volume)}
            </p>
          </div>
        </div>

        <ListSection
          header="¿Cómo llegás hoy?"
          footer="Ajusta el readiness y la recomendación de intensidad de la sesión."
        >
          <RecoveryRows />
        </ListSection>
      </div>
    </Sheet>
  );
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

/** Sleep / carbs / hydration steppers; rows for a ListSection. Shared by the check-in and Nutrition. */
export function RecoveryRows() {
  const { session, setRecovery } = useTraining();
  const recovery = session.recoveryInputs;

  return (
    <>
      <ListRow
        leading={
          <RowIcon color="var(--indigo)">
            <IconMoon size={17} strokeWidth={2} />
          </RowIcon>
        }
        title="Sueño"
        subtitle={`${formatNumber(recovery.sleepHours)} h`}
        trailing={
          <InlineStepper
            label="sueño"
            canDecrement={recovery.sleepHours > 0}
            canIncrement={recovery.sleepHours < 12}
            onDecrement={() => setRecovery({ sleepHours: clamp(recovery.sleepHours - 0.5, 0, 12) })}
            onIncrement={() => setRecovery({ sleepHours: clamp(recovery.sleepHours + 0.5, 0, 12) })}
          />
        }
      />
      <ListRow
        leading={
          <RowIcon color="var(--orange)">
            <IconFlame size={17} strokeWidth={2} />
          </RowIcon>
        }
        title="Carbohidratos"
        subtitle={`${Math.round(recovery.carbsTargetRatio * 100)}% del objetivo`}
        trailing={
          <InlineStepper
            label="carbohidratos"
            canDecrement={recovery.carbsTargetRatio > 0}
            canIncrement={recovery.carbsTargetRatio < 1.5}
            onDecrement={() => setRecovery({ carbsTargetRatio: round2(clamp(recovery.carbsTargetRatio - 0.05, 0, 1.5)) })}
            onIncrement={() => setRecovery({ carbsTargetRatio: round2(clamp(recovery.carbsTargetRatio + 0.05, 0, 1.5)) })}
          />
        }
      />
      <ListRow
        leading={
          <RowIcon color="var(--cyan)">
            <IconDrop size={17} strokeWidth={2} />
          </RowIcon>
        }
        title="Hidratación"
        subtitle={`${Math.round(recovery.hydrationTargetRatio * 100)}% del objetivo`}
        trailing={
          <InlineStepper
            label="hidratación"
            canDecrement={recovery.hydrationTargetRatio > 0}
            canIncrement={recovery.hydrationTargetRatio < 1.5}
            onDecrement={() =>
              setRecovery({ hydrationTargetRatio: round2(clamp(recovery.hydrationTargetRatio - 0.05, 0, 1.5)) })
            }
            onIncrement={() =>
              setRecovery({ hydrationTargetRatio: round2(clamp(recovery.hydrationTargetRatio + 0.05, 0, 1.5)) })
            }
          />
        }
      />
    </>
  );
}
