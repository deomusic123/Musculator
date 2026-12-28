"use client";

import { motion } from "framer-motion";

interface Ring {
  value: number;
  color: string;
}

interface ActivityRingsProps {
  rings: Ring[];
  size?: number | undefined;
  stroke?: number | undefined;
  gap?: number | undefined;
}

/** Concentric progress rings in the style of Apple Fitness. Values are 0–1. */
export function ActivityRings({ rings, size = 132, stroke = 16, gap = 3 }: ActivityRingsProps) {
  const center = size / 2;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90" aria-hidden>
      {rings.map((ring, index) => {
        const radius = center - stroke / 2 - index * (stroke + gap);
        const circumference = 2 * Math.PI * radius;
        const progress = Math.min(Math.max(ring.value, 0), 1);

        return (
          <g key={index}>
            <circle cx={center} cy={center} r={radius} fill="none" stroke={ring.color} strokeOpacity={0.2} strokeWidth={stroke} />
            <motion.circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={ring.color}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: circumference * (1 - Math.max(progress, 0.005)) }}
              transition={{ type: "spring", damping: 30, stiffness: 60, delay: 0.1 + index * 0.08 }}
            />
          </g>
        );
      })}
    </svg>
  );
}

/** Single ring with a centered label, used for readiness and energy. */
export function ProgressRing({
  value,
  color,
  size = 120,
  stroke = 12,
  children,
}: {
  value: number;
  color: string;
  size?: number | undefined;
  stroke?: number | undefined;
  children?: React.ReactNode | undefined;
}) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <ActivityRings rings={[{ value, color }]} size={size} stroke={stroke} />
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
