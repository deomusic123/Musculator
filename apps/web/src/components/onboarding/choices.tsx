"use client";

import type { ReactNode } from "react";
import { IconCheck } from "@/components/ui/icons";
import { cn, haptic } from "@/lib/ui/cn";

interface Option<T> {
  value: T;
  label: string;
  note?: string | undefined;
}

/** Una sola respuesta: filas grandes, la elegida queda blanca. */
export function OneOf<T extends string>({ label, options, value, onChange }: { label: string; options: Option<T>[]; value: T | null; onChange: (value: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-2">
      {options.map((option) => {
        const active = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              haptic(4);
              onChange(option.value);
            }}
            className={cn("pressable flex min-h-[60px] items-center gap-3 rounded-[22px] px-5 py-2.5 text-left shadow-card", active ? "white-tile" : "bg-grouped-2")}
          >
            <span className="min-w-0 flex-1">
              <span className="block text-body font-[560] tracking-[-0.015em]">{option.label}</span>
              {option.note ? <span className={cn("block text-subhead", active ? "opacity-70" : "text-label-2")}>{option.note}</span> : null}
            </span>
            {active ? <IconCheck size={20} strokeWidth={2.6} className="shrink-0" /> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Varias respuestas. `none` es la opcion que las vacia a todas. */
export function ManyOf<T extends string>({
  label,
  labels,
  values,
  onChange,
  max,
  none,
  noneActive,
}: {
  label: string;
  labels: Partial<Record<T, string>>;
  values: T[];
  onChange: (values: T[]) => void;
  max?: number | undefined;
  none?: string | undefined;
  noneActive?: boolean | undefined;
}) {
  const full = max !== undefined && values.length >= max;

  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {none ? (
        <Chip active={Boolean(noneActive) && values.length === 0} onClick={() => onChange([])}>
          {none}
        </Chip>
      ) : null}
      {(Object.entries(labels) as [T, string][]).map(([value, text]) => {
        const active = values.includes(value);

        return (
          <Chip key={value} active={active} disabled={full && !active} onClick={() => onChange(active ? values.filter((item) => item !== value) : [...values, value])}>
            {text}
          </Chip>
        );
      })}
    </div>
  );
}

function Chip({ active, disabled, onClick, children }: { active: boolean; disabled?: boolean | undefined; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={() => {
        haptic(4);
        onClick();
      }}
      className={cn("pressable min-h-[48px] rounded-full px-[18px] text-callout font-[560] shadow-card disabled:opacity-40", active ? "white-tile" : "bg-grouped-2")}
    >
      {children}
    </button>
  );
}

/** Numeros en una linea, para elegir dias o minutos de un toque. */
export function NumberRow({ label, options, value, onChange }: { label: string; options: number[]; value: number | null; onChange: (value: number) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={option === value}
          onClick={() => {
            haptic(4);
            onChange(option);
          }}
          className={cn("pressable numeric h-[58px] rounded-[18px] text-title3 font-semibold shadow-card", option === value ? "white-tile" : "bg-grouped-2")}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

/** Subtitulo de un grupo cuando la pantalla pregunta dos cosas que van juntas. */
export function Group({ title, note, children }: { title: string; note?: string | undefined; children: ReactNode }) {
  return (
    <section className="grid gap-3">
      <div>
        <h2 className="section-title">{title}</h2>
        {note ? <p className="text-subhead text-label-2">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}
