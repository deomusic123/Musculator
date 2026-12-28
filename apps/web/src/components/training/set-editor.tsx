"use client";

import type { WorkoutDraftSet } from "@musculator/contracts";
import { useState } from "react";
import { IconMinus, IconPlus } from "@/components/ui/icons";
import { useTraining, type SetField } from "@/lib/store/training-store";
import { cn, haptic } from "@/lib/ui/cn";

const show = (value: number) => (value ? String(value).replace(".", ",") : "");

function MetricPill({ label, value, min, max, step, first, onChange, wide }: { label: string; value: number; min: number; max: number; step: number; first?: number | undefined; onChange: (value: number) => void; wide?: boolean | undefined }) {
  // Mientras se escribe manda el texto; al salir vuelve a mandar el dato.
  const [draft, setDraft] = useState<string | null>(null);
  const button = (name: string, next: number, enabled: boolean, Icon: typeof IconMinus) => (
    <button
      type="button"
      aria-label={`${name} ${label}`}
      disabled={!enabled}
      onClick={() => {
        haptic(4);
        onChange(Math.min(Math.max(next, min), max));
      }}
      className="pressable flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-full bg-fill-3 shadow-card disabled:opacity-30"
    >
      <Icon size={20} strokeWidth={2.2} />
    </button>
  );

  return (
    <div className={cn("flex min-w-0 items-center justify-between rounded-full bg-grouped-2 p-1.5 shadow-card", wide && "col-span-2")}>
      {button("Restar", value - step, value > min, IconMinus)}
      <label className="grid min-w-0 flex-1 justify-items-center">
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
          className={cn("numeric h-7 w-full rounded-lg bg-transparent text-center font-semibold tracking-[-0.045em] outline-none placeholder:text-label-3 focus:bg-fill-3", !wide && (draft ?? show(value)).length > 4 ? "text-[18px]" : "text-title2")}
        />
        <span className="text-caption1 text-label-2">{label === "RPE" ? "Esfuerzo (RPE), de 1 a 10" : label}</span>
      </label>
      {button("Sumar", value === 0 && first ? first : value + step, value < max, IconPlus)}
    </div>
  );
}

/** Editor de una serie: botones grandes para el pulgar, o tocar el numero y escribirlo. */
export function SetEditor({ entryIndex, setIndex, set, weightStep = 2.5, firstWeight, assisted }: { entryIndex: number; setIndex: number; set: WorkoutDraftSet; weightStep?: number | undefined; /** Con barra, el primer toque ya cuenta la barra. */ firstWeight?: number | undefined; /** Los kilos son ayuda de la maquina. */ assisted?: boolean | undefined }) {
  const { setValue } = useTraining();
  const change = (field: SetField) => (value: number) => setValue(entryIndex, setIndex, field, value);

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {set.durationMinutes !== undefined ? (
        <MetricPill wide label="Minutos" value={set.durationMinutes} min={0.5} max={240} step={set.durationMinutes < 5 ? 0.5 : 1} onChange={change("durationMinutes")} />
      ) : (
        <>
          <MetricPill label={assisted ? "Kg de ayuda" : "Kg"} value={set.weightKg ?? 0} min={0} max={500} step={weightStep} first={firstWeight} onChange={change("weightKg")} />
          <MetricPill label="Reps" value={set.reps ?? 0} min={1} max={100} step={1} onChange={change("reps")} />
        </>
      )}
      <MetricPill wide label="RPE" value={set.rpe ?? 0} min={1} max={10} step={1} onChange={change("rpe")} />
    </div>
  );
}
