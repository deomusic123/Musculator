const copy = {
  alta: { label: "Seguridad alta", color: "var(--green)" },
  media: { label: "Seguridad media", color: "var(--orange)" },
  baja: { label: "Seguridad baja", color: "var(--red)" },
} as const;

export type Confidence = keyof typeof copy;

/** Que tan segura esta la IA de lo que vio. Siempre visible, nunca escondido. */
export function ConfidenceBadge({ value }: { value: Confidence }) {
  const { label, color } = copy[value];

  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-caption1 font-semibold text-label" style={{ background: `color-mix(in srgb, ${color} 20%, transparent)` }}>
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}
