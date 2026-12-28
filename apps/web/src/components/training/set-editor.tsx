"use client";

import type { WorkoutDraftSet } from "@musculator/contracts";
import { useState } from "react";
import { IconMinus, IconPlus } from "@/components/ui/icons";
import { useTraining, type SetField } from "@/lib/store/training-store";
import { haptic } from "@/lib/ui/cn";

const show = (value: number) => (value ? String(value).replace(".", ",") : "");

function MetricColumn({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void }) {
  // Mientras se escribe manda el texto; al salir vuelve a mandar el dato.
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <span className="text-caption1 font-medium uppercase tracking-wide text-label-2">{label}</span>
      <input
        aria-label={label}
        inputMode="decimal"
        enterKeyHint="done"
        value={draft ?? show(value)}
        placeholder={label === "RPE" ? "—" : "0"}
        onFocus={(event) => {
          setDraft(show(value));
          event.currentTarget.select();
        }}
        onChange={(event) => {
          const text = event.target.value;
          if (!/^\d{0,3}([.,]\d{0,2})?$/.test(text)) return;
          setDraft(text);
          const next = Number(text.replace(",", "."));
          if (text !== "" && next >= min && next <= max) onChange(next);
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
        className="numeric h-9 w-full max-w-[92px] rounded-[10px] bg-transparent text-center text-title2 font-bold text-label outline-none focus:bg-fill-3 placeholder:text-label-3"
      />
      <div className="flex gap-1.5">
        {[
          { key: "minus", next: value - step, enabled: value > min, Icon: IconMinus, aria: `Restar ${label}` },
          { key: "plus", next: value + step, enabled: value < max, Icon: IconPlus, aria: `Sumar ${label}` },
        ].map(({ key, next, enabled, Icon, aria }) => (
          <button
            key={key}
            type="button"
            aria-label={aria}
            disabled={!enabled}
            onClick={() => {
              haptic(4);
              onChange(Math.min(Math.max(next, min), max));
            }}
            className="pressable flex h-11 w-12 items-center justify-center rounded-[10px] bg-fill-3 text-label disabled:opacity-30"
          >
            <Icon size={18} strokeWidth={2.4} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Editor de una serie: botones grandes para el pulgar, o tocar el numero y escribirlo. */
export function SetEditor({ entryIndex, setIndex, set, weightStep = 2.5 }: { entryIndex: number; setIndex: number; set: WorkoutDraftSet; weightStep?: number | undefined }) {
  const { setValue } = useTraining();
  const change = (field: SetField) => (value: number) => setValue(entryIndex, setIndex, field, value);
  const effort = <MetricColumn label="RPE" value={set.rpe ?? 0} min={1} max={10} step={1} onChange={change("rpe")} />;

  if (set.durationMinutes !== undefined) {
    return (
      <div className="grid grid-cols-2 gap-2">
        <MetricColumn label="Minutos" value={set.durationMinutes} min={0.5} max={240} step={set.durationMinutes < 5 ? 0.5 : 1} onChange={change("durationMinutes")} />
        {effort}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-2">
      <MetricColumn label="Kg" value={set.weightKg ?? 0} min={0} max={500} step={weightStep} onChange={change("weightKg")} />
      <MetricColumn label="Reps" value={set.reps ?? 0} min={1} max={100} step={1} onChange={change("reps")} />
      {effort}
    </div>
  );
}
