"use client";

import type { BiomechanicalAxis, HeatmapDay } from "@/lib/training/metrics";
import { cn } from "@/lib/ui/cn";

/* ------------------------------------------------------------------ Radar */

function radarPoints(values: number[], radius: number, center: number) {
  return values
    .map((value, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / values.length;
      const scaled = (radius * value) / 100;
      return `${center + Math.cos(angle) * scaled},${center + Math.sin(angle) * scaled}`;
    })
    .join(" ");
}

export function RadarChart({ axes }: { axes: BiomechanicalAxis[] }) {
  const size = 260;
  const center = size / 2;
  const radius = 84;

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto block h-auto w-full max-w-[300px] overflow-visible" role="img" aria-label="Radar biomecánico">
      {[25, 50, 75, 100].map((step) => (
        <polygon
          key={step}
          points={radarPoints(axes.map(() => step), radius, center)}
          fill="none"
          stroke="var(--separator)"
          strokeWidth={step === 100 ? 1.2 : 0.8}
        />
      ))}
      {axes.map((axis, index) => {
        const angle = -Math.PI / 2 + (index * Math.PI * 2) / axes.length;
        const labelRadius = radius + 26;
        const x = center + Math.cos(angle) * labelRadius;
        const y = center + Math.sin(angle) * labelRadius;

        return (
          <g key={axis.key}>
            <line
              x1={center}
              y1={center}
              x2={center + Math.cos(angle) * radius}
              y2={center + Math.sin(angle) * radius}
              stroke="var(--separator)"
              strokeWidth={0.8}
            />
            <text
              x={x}
              y={y}
              textAnchor={Math.abs(Math.cos(angle)) < 0.2 ? "middle" : Math.cos(angle) > 0 ? "start" : "end"}
              dominantBaseline="middle"
              className="fill-[var(--label-2)] text-[10.5px] font-medium"
            >
              {axis.shortLabel}
            </text>
          </g>
        );
      })}
      <polygon
        points={radarPoints(axes.map((axis) => Math.max(axis.value, 4)), radius, center)}
        fill="var(--tint-soft)"
        stroke="var(--tint)"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {axes.map((axis, index) => {
        const angle = -Math.PI / 2 + (index * Math.PI * 2) / axes.length;
        const scaled = (radius * Math.max(axis.value, 4)) / 100;

        return (
          <circle
            key={`${axis.key}-dot`}
            cx={center + Math.cos(angle) * scaled}
            cy={center + Math.sin(angle) * scaled}
            r={3.5}
            fill="var(--tint)"
            stroke="var(--bg-grouped-2)"
            strokeWidth={1.5}
          />
        );
      })}
    </svg>
  );
}

/* ------------------------------------------------------------ Consistency */

const heatColor = {
  strength: "var(--green)",
  conditioning: "var(--orange)",
  mixed: "var(--cyan)",
} as const;

export function ConsistencyGrid({
  days,
  onSelectDay,
}: {
  days: HeatmapDay[];
  onSelectDay?: ((day: HeatmapDay) => void) | undefined;
}) {
  const weeks: HeatmapDay[][] = [];

  for (let index = 0; index < days.length; index += 7) {
    weeks.push(days.slice(index, index + 7));
  }

  return (
    <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
      {weeks.map((week, weekIndex) => (
        <div key={weekIndex} className="grid gap-[3px]">
          {week.map((day) => {
            const color = day.mode === "none" ? undefined : heatColor[day.mode];
            const opacity = day.intensity === 0 ? 1 : day.intensity === 1 ? 0.4 : day.intensity === 2 ? 0.7 : 1;

            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => onSelectDay?.(day)}
                aria-label={`${day.dateKey}: ${day.sessions.length} sesiones`}
                className={cn("aspect-square w-full rounded-[3px] transition-transform active:scale-90", !color && "bg-fill-3")}
                style={color ? { background: color, opacity } : undefined}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function ConsistencyLegend() {
  const items = [
    { color: heatColor.strength, label: "Fuerza" },
    { color: heatColor.conditioning, label: "Acondicionamiento" },
    { color: heatColor.mixed, label: "Mixto" },
  ];

  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1.5 text-caption1 text-label-2">
          <span className="h-2 w-2 rounded-[2px]" style={{ background: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------- Bars */

export function MeterBar({ value, color = "var(--tint)" }: { value: number; color?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-fill-3">
      <div
        className="h-full rounded-full transition-[width] duration-700 ease-[var(--ease-ios)]"
        style={{ width: `${Math.min(Math.max(value, 0.03), 1) * 100}%`, background: color }}
      />
    </div>
  );
}
