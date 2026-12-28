"use client";

import { useId, useState } from "react";
import { formatNumber } from "@/lib/training/metrics";

export interface LinePoint {
  at: string;
  value: number;
}

const WIDTH = 320;
const HEIGHT = 150;
const PAD = { top: 26, right: 12, bottom: 22, left: 36 };

const shortDate = (at: string) => new Date(at).toLocaleDateString("es-AR", { day: "numeric", month: "short" });

/** Una sola serie en el tiempo. Tocar un punto muestra su valor y su fecha. */
export function LineChart({ points, unit, label, color = "var(--tint)" }: { points: LinePoint[]; unit: string; label: string; color?: string | undefined }) {
  const gradient = useId();
  const [picked, setPicked] = useState<number | null>(null);
  if (points.length < 2) return null;

  const values = points.map((point) => point.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const margin = Math.max((high - low) * 0.15, high * 0.01, 0.5);
  const [min, max] = [low - margin, high + margin];
  const times = points.map((point) => new Date(point.at).getTime());
  const span = Math.max(times.at(-1)! - times[0]!, 1);
  const x = (index: number) => PAD.left + ((times[index]! - times[0]!) / span) * (WIDTH - PAD.left - PAD.right);
  const y = (value: number) => PAD.top + ((max - value) / (max - min)) * (HEIGHT - PAD.top - PAD.bottom);
  const line = points.map((point, index) => `${index ? "L" : "M"}${x(index).toFixed(1)} ${y(point.value).toFixed(1)}`).join("");
  const active = picked !== null && picked < points.length ? picked : points.length - 1;
  const point = points[active]!;
  const labelX = Math.min(Math.max(x(active), PAD.left + 44), WIDTH - PAD.right - 44);

  const pick = (clientX: number, box: DOMRect) => {
    const target = ((clientX - box.left) / box.width) * WIDTH;
    setPicked(points.reduce((best, _, index) => (Math.abs(x(index) - target) < Math.abs(x(best) - target) ? index : best), 0));
  };

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`${label}: de ${formatNumber(values[0]!, 1)} a ${formatNumber(values.at(-1)!, 1)} ${unit}`}
      className="w-full touch-pan-y select-none"
      onPointerDown={(event) => pick(event.clientX, event.currentTarget.getBoundingClientRect())}
      onPointerMove={(event) => pick(event.clientX, event.currentTarget.getBoundingClientRect())}
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[low, high].map((value, index) => (
        <g key={index}>
          <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(value)} y2={y(value)} stroke="var(--separator)" strokeWidth="0.5" />
          {index === 0 && high === low ? null : (
            <text x={PAD.left - 6} y={y(value) + 3.5} textAnchor="end" fontSize="10" fill="var(--label-2)">
              {formatNumber(value, 1)}
            </text>
          )}
        </g>
      ))}
      <path d={`${line}L${x(points.length - 1)} ${HEIGHT - PAD.bottom}L${x(0)} ${HEIGHT - PAD.bottom}Z`} fill={`url(#${gradient})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {points.length <= 14 ? points.map((item, index) => <circle key={item.at} cx={x(index)} cy={y(item.value)} r="2" fill={color} />) : null}
      <line x1={x(active)} x2={x(active)} y1={PAD.top - 8} y2={HEIGHT - PAD.bottom} stroke="var(--label-3)" strokeWidth="0.75" />
      <circle cx={x(active)} cy={y(point.value)} r="4.5" fill={color} stroke="var(--bg-grouped-2)" strokeWidth="2" />
      <text x={labelX} y={12} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--label)">
        {formatNumber(point.value, 1)} {unit} · {shortDate(point.at)}
      </text>
      <text x={PAD.left} y={HEIGHT - 6} fontSize="10" fill="var(--label-2)">
        {shortDate(points[0]!.at)}
      </text>
      <text x={WIDTH - PAD.right} y={HEIGHT - 6} textAnchor="end" fontSize="10" fill="var(--label-2)">
        {shortDate(points.at(-1)!.at)}
      </text>
    </svg>
  );
}
