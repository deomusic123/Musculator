"use client";

import type { WorkoutDraftSet } from "@musculator/contracts";
import { IconMinus, IconPlus } from "@/components/ui/icons";
import { useTraining } from "@/lib/store/training-store";
import { formatNumber } from "@/lib/training/metrics";
import { haptic } from "@/lib/ui/cn";

interface MetricColumnProps {
  label: string;
  value: string;
  unit?: string | undefined;
  onDecrement: () => void;
  onIncrement: () => void;
  canDecrement: boolean;
  canIncrement: boolean;
}

function MetricColumn({ label, value, unit, onDecrement, onIncrement, canDecrement, canIncrement }: MetricColumnProps) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <span className="text-caption1 font-medium uppercase tracking-wide text-label-2">{label}</span>
      <span className="numeric text-title2 font-bold leading-none text-label">
        {value}
        {unit ? <span className="ml-0.5 text-footnote font-semibold text-label-2">{unit}</span> : null}
      </span>
      <div className="flex gap-1.5">
        {[
          { key: "minus", onClick: onDecrement, enabled: canDecrement, Icon: IconMinus, aria: `Restar ${label}` },
          { key: "plus", onClick: onIncrement, enabled: canIncrement, Icon: IconPlus, aria: `Sumar ${label}` },
        ].map(({ key, onClick, enabled, Icon, aria }) => (
          <button
            key={key}
            type="button"
            aria-label={aria}
            disabled={!enabled}
            onClick={() => {
              haptic(4);
              onClick();
            }}
            className="pressable flex h-10 w-11 items-center justify-center rounded-[10px] bg-fill-3 text-label disabled:opacity-30"
          >
            <Icon size={18} strokeWidth={2.4} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Weight / reps / RPE editor for one set, with thumb-sized controls. */
export function SetEditor({
  entryIndex,
  setIndex,
  set,
  weightStep = 2.5,
}: {
  entryIndex: number;
  setIndex: number;
  set: WorkoutDraftSet;
  weightStep?: number | undefined;
}) {
  const { updateSet } = useTraining();
  const weight = set.weightKg ?? 0;
  const reps = set.reps ?? 0;
  const rpe = set.rpe ?? 0;

  return (
    <div className="grid grid-cols-3 gap-2">
      <MetricColumn
        label="Peso"
        value={formatNumber(weight)}
        unit="kg"
        canDecrement={weight > 0}
        canIncrement={weight < 500}
        onDecrement={() => updateSet(entryIndex, setIndex, "weightKg", -weightStep)}
        onIncrement={() => updateSet(entryIndex, setIndex, "weightKg", weightStep)}
      />
      <MetricColumn
        label="Reps"
        value={String(reps)}
        canDecrement={reps > 1}
        canIncrement={reps < 50}
        onDecrement={() => updateSet(entryIndex, setIndex, "reps", -1)}
        onIncrement={() => updateSet(entryIndex, setIndex, "reps", 1)}
      />
      <MetricColumn
        label="RPE"
        value={rpe ? String(rpe) : "—"}
        canDecrement={rpe > 1}
        canIncrement={rpe < 10}
        onDecrement={() => updateSet(entryIndex, setIndex, "rpe", -1)}
        onIncrement={() => updateSet(entryIndex, setIndex, "rpe", 1)}
      />
    </div>
  );
}
