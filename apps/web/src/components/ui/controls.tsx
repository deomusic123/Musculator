"use client";

import { motion } from "framer-motion";
import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn, haptic } from "@/lib/ui/cn";
import { IconMinus, IconPlus, IconSearch } from "./icons";

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string | undefined;
}

/** UISegmentedControl with the sliding white thumb. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  const id = useId();

  return (
    <div
      role="tablist"
      className={cn("grid h-8 rounded-[9px] bg-fill-3 p-[2px]", className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const active = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              if (!active) {
                haptic(4);
                onChange(option.value);
              }
            }}
            className="relative flex items-center justify-center rounded-[7px] text-footnote font-medium text-label"
          >
            {active ? (
              <motion.span
                layoutId={`segment-${id}`}
                transition={{ type: "spring", damping: 30, stiffness: 420 }}
                className="absolute inset-0 rounded-[7px] bg-[var(--segment-thumb)] shadow-[0_3px_8px_rgba(0,0,0,0.12),0_3px_1px_rgba(0,0,0,0.04)]"
              />
            ) : null}
            <span className={cn("relative z-10", active && "font-semibold")}>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface StepperProps {
  label?: string | undefined;
  value: ReactNode;
  onDecrement: () => void;
  onIncrement: () => void;
  canDecrement?: boolean | undefined;
  canIncrement?: boolean | undefined;
  size?: "md" | "lg" | undefined;
}

/** Large thumb-friendly stepper: − value + */
export function Stepper({
  label,
  value,
  onDecrement,
  onIncrement,
  canDecrement = true,
  canIncrement = true,
  size = "md",
}: StepperProps) {
  const buttonSize = size === "lg" ? "h-12 w-12" : "h-10 w-10";

  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5">
      {label ? <span className="text-caption1 font-medium uppercase tracking-wide text-label-2">{label}</span> : null}
      <div className="flex w-full items-center justify-between gap-1 rounded-full bg-fill-3 p-1">
        <button
          type="button"
          aria-label={`Restar ${label ?? ""}`.trim()}
          disabled={!canDecrement}
          onClick={() => {
            haptic(4);
            onDecrement();
          }}
          className={cn(
            "pressable flex shrink-0 items-center justify-center rounded-full bg-grouped-2 text-label shadow-card disabled:opacity-30",
            buttonSize,
          )}
        >
          <IconMinus size={18} strokeWidth={2.4} />
        </button>
        <span
          className={cn(
            "numeric min-w-0 truncate px-1 text-center font-semibold text-label",
            size === "lg" ? "text-title2" : "text-headline",
          )}
        >
          {value}
        </span>
        <button
          type="button"
          aria-label={`Sumar ${label ?? ""}`.trim()}
          disabled={!canIncrement}
          onClick={() => {
            haptic(4);
            onIncrement();
          }}
          className={cn(
            "pressable flex shrink-0 items-center justify-center rounded-full bg-grouped-2 text-label shadow-card disabled:opacity-30",
            buttonSize,
          )}
        >
          <IconPlus size={18} strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}

/** Compact inline stepper for list rows (iOS UIStepper). */
export function InlineStepper({
  onDecrement,
  onIncrement,
  canDecrement = true,
  canIncrement = true,
  label,
}: {
  onDecrement: () => void;
  onIncrement: () => void;
  canDecrement?: boolean | undefined;
  canIncrement?: boolean | undefined;
  label: string;
}) {
  return (
    <span className="inline-flex h-8 shrink-0 items-center overflow-hidden rounded-[8px] bg-fill-3">
      <button
        type="button"
        aria-label={`Restar ${label}`}
        disabled={!canDecrement}
        onClick={onDecrement}
        className="row-press flex h-full w-[46px] items-center justify-center text-label disabled:text-label-3"
      >
        <IconMinus size={16} strokeWidth={2.4} />
      </button>
      <span className="h-[18px] w-px bg-separator" />
      <button
        type="button"
        aria-label={`Sumar ${label}`}
        disabled={!canIncrement}
        onClick={onIncrement}
        className="row-press flex h-full w-[46px] items-center justify-center text-label disabled:text-label-3"
      >
        <IconPlus size={16} strokeWidth={2.4} />
      </button>
    </span>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder = "Buscar",
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string | undefined;
  autoFocus?: boolean | undefined;
}) {
  return (
    <label className="flex h-9 items-center gap-1.5 rounded-[10px] bg-fill-3 px-2 text-label-2">
      <IconSearch size={17} strokeWidth={2.2} />
      <input
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent text-body text-label outline-none placeholder:text-label-2"
      />
    </label>
  );
}

/** Text input laid out as a grouped-list row: label on the left, field filling the rest. */
export function FieldRow({
  label,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId();

  return (
    <div className="group-row flex items-stretch">
      <div className="row-body ml-4 flex min-h-11 flex-1 items-center gap-3 pr-4">
        <label htmlFor={id} className="w-[30%] shrink-0 text-body text-label">
          {label}
        </label>
        <input
          id={id}
          className={cn(
            "h-11 min-w-0 flex-1 bg-transparent text-body text-label outline-none placeholder:text-label-3",
            className,
          )}
          {...props}
        />
      </div>
    </div>
  );
}

export function TextAreaRow({
  label,
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const id = useId();

  return (
    <div className="group-row flex items-stretch">
      <div className="row-body ml-4 flex flex-1 flex-col gap-1 py-2.5 pr-4">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <textarea
          id={id}
          placeholder={label}
          className={cn(
            "min-h-[88px] w-full resize-none bg-transparent text-body text-label outline-none placeholder:text-label-3",
            className,
          )}
          {...props}
        />
      </div>
    </div>
  );
}

/** iOS UISwitch. */
export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200",
        checked ? "bg-ios-green" : "bg-fill",
      )}
    >
      <motion.span
        layout
        transition={{ type: "spring", damping: 28, stiffness: 500 }}
        className={cn(
          "absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15),0_3px_1px_rgba(0,0,0,0.06)]",
          checked ? "right-[2px]" : "left-[2px]",
        )}
      />
    </button>
  );
}
