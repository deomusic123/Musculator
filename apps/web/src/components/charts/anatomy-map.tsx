"use client";

import type { MuscleLoadSummary } from "@musculator/contracts";
import { AnimatePresence, motion } from "framer-motion";
import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { MeterBar } from "@/components/charts/body-charts";
import { formatNumber, formatVolume, muscleLabel, muscleToneCopy } from "@/lib/training/metrics";
import { cn, haptic } from "@/lib/ui/cn";

/*
 * Anatomical muscle map, front and back.
 *
 * Every shape is drawn for the left half of a 200×432 figure and mirrored, so
 * both sides are always symmetric. Muscles the domain tracks carry a `slug`
 * and light up with their load; the rest (forearms, obliques' neighbours,
 * tibialis…) stay neutral so the body still reads as a complete figure.
 * Thin separators in the card colour carve the muscles apart.
 */

type Slug = MuscleLoadSummary["muscle"];

interface MuscleShape {
  id: string;
  slug?: Slug;
  d: string;
}

const SILHOUETTE =
  "M100 6C88 6 80 14 80 28C80 40 83 50 88 56C90 58 91 62 91 66L91 70C84 74 72 76 60 78C47 80 39 90 37 104" +
  "C35 118 34 134 33 150C32 162 29 174 27 188C24 206 22 224 22 240C21 248 18 256 18 266C18 276 22 282 26 280" +
  "C30 278 31 270 31 262C32 254 33 248 35 242C38 224 43 204 46 188C48 176 50 164 51 150C52 140 53 130 55 122" +
  "C57 140 60 160 64 178C66 186 67 192 66 198C64 206 62 214 62 224C60 244 60 272 63 300C64 310 65 318 65 326" +
  "C64 340 61 354 63 370C65 386 68 398 70 408C68 414 66 420 70 424C76 427 86 427 88 423C89 418 88 412 87 406" +
  "C87 390 90 370 90 350C90 336 89 326 90 318C92 296 95 270 97 250C98 244 99 240 100 238Z";

const FRONT: MuscleShape[] = [
  { id: "neck", d: "M92 60C93 66 95 72 97 78L99 78L99 62Z" },
  { id: "trap-front", slug: "trapecio", d: "M91 68C85 72 74 76 63 78C68 80 74 80 80 79C86 78 90 76 92 74Z" },
  { id: "delt-lateral", slug: "deltoides-lateral", d: "M58 79C47 81 40 90 38 104C38 108 40 112 44 114C44 104 48 92 56 84Z" },
  { id: "delt-anterior", slug: "deltoides-anterior", d: "M62 80C54 84 49 92 46 104C45 110 45 114 47 116C51 112 54 104 58 96C61 90 65 85 68 82Z" },
  { id: "pec", slug: "pectoral", d: "M99 82L72 81C64 86 58 96 56 108C56 116 60 124 66 128C74 132 86 133 99 130Z" },
  { id: "serratus", d: "M58 118C57 126 58 134 60 140L66 136C64 130 63 124 63 118Z" },
  { id: "triceps-front", slug: "triceps", d: "M38 110C35 124 34 140 34 154C35 158 37 160 38 158C38 142 40 126 44 114Z" },
  { id: "biceps", slug: "biceps", d: "M47 116C41 124 38 140 39 156C41 166 46 168 49 162C51 148 51 132 50 118Z" },
  { id: "forearm-outer", slug: "antebrazo", d: "M33 164C29 178 25 198 24 218C25 228 27 234 30 234C30 214 33 194 39 172Z" },
  { id: "forearm-inner", slug: "antebrazo", d: "M41 172C37 192 33 212 32 234C34 238 37 236 39 230C41 212 44 194 46 180Z" },
  { id: "obliques", slug: "core", d: "M62 134C61 150 62 166 66 182C70 190 78 198 86 206L86 140C80 136 70 134 62 134Z" },
  { id: "abs-1", slug: "core", d: "M91.5 134h7v14h-7a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3Z" },
  { id: "abs-2", slug: "core", d: "M91.5 150h7v15h-7a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3Z" },
  { id: "abs-3", slug: "core", d: "M91.5 167h7v15h-7a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3Z" },
  { id: "abs-4", slug: "core", d: "M88.5 184L98.5 184L98.5 222C94 222 90 214 88.5 204Z" },
  { id: "hip-flexor", d: "M66 200C63 210 63 220 64 228C68 226 72 226 74 226C77 218 82 212 86 208C80 204 72 201 66 200Z" },
  { id: "adductor", slug: "aductores", d: "M85 234C89 248 91 258 93 266C95 260 96 252 97 244C94 240 90 236 85 234Z" },
  { id: "vastus-lateralis", slug: "cuadriceps", d: "M64 228C61 250 61 278 64 300C67 308 71 310 73 304C71 282 71 254 72 232Z" },
  { id: "rectus-femoris", slug: "cuadriceps", d: "M74 226C72 250 74 280 78 302C81 306 85 305 86 298C88 274 87 250 83 230C80 226 77 225 74 226Z" },
  { id: "vastus-medialis", slug: "cuadriceps", d: "M88 268C86 284 86 298 90 308C94 309 95 300 94 288C93 280 91 273 88 268Z" },
  { id: "calf-outer", slug: "pantorrilla", d: "M66 332C63 346 63 360 66 374L70 368C70 354 70 342 70 334Z" },
  { id: "tibialis", d: "M72 334C72 354 74 374 77 396L81 396C81 374 81 354 80 334Z" },
  { id: "calf-inner", slug: "pantorrilla", d: "M84 332C88 342 90 352 89 362C88 370 86 374 84 374C83 360 83 346 84 332Z" },
];

const BACK: MuscleShape[] = [
  { id: "erector", slug: "lumbar", d: "M93 138C92 160 91 182 91 206L99 208L99 140Z" },
  { id: "lats", slug: "dorsal", d: "M56 116C57 136 61 156 68 174C74 184 82 190 90 192C90 176 91 156 93 140C90 126 86 114 82 112C74 118 64 120 56 116Z" },
  { id: "infraspinatus", d: "M66 86C60 92 56 100 55 110C58 116 66 118 74 116C80 112 85 108 87 104C80 96 73 90 66 86Z" },
  { id: "trapezius", slug: "trapecio", d: "M99 60C95 62 92 66 91 70C84 74 72 76 60 78C70 84 80 92 88 104C92 116 96 136 99 154Z" },
  { id: "delt-rear", slug: "deltoides-posterior", d: "M60 79C48 81 40 90 38 104C38 110 41 114 45 115C48 112 50 106 52 100C55 92 60 86 66 83Z" },
  { id: "triceps", slug: "triceps", d: "M38 110C35 126 34 144 35 158C38 166 45 167 49 162C51 148 51 132 50 118C46 118 42 116 38 110Z" },
  { id: "forearm-back-outer", slug: "antebrazo", d: "M33 164C29 180 25 200 24 222C26 232 30 236 33 234C35 214 39 194 44 176Z" },
  { id: "forearm-back-inner", slug: "antebrazo", d: "M45 180C41 200 36 220 34 236C37 238 39 234 40 230C42 214 45 198 47 184Z" },
  { id: "lumbar-side", d: "M64 180C66 188 66 194 66 198C72 196 80 196 88 198L90 194C80 190 72 186 64 180Z" },
  { id: "glute-med", slug: "gluteo", d: "M66 196C63 202 62 210 63 216C68 210 76 206 86 204C82 198 74 194 66 196Z" },
  { id: "glute-max", slug: "gluteo", d: "M64 214C61 228 62 242 68 250C76 258 88 258 99 254L99 210C90 206 76 206 64 214Z" },
  { id: "hamstring-outer", slug: "femoral", d: "M64 256C62 276 63 296 68 314L76 314C74 294 74 274 77 258Z" },
  { id: "hamstring-inner", slug: "femoral", d: "M79 258C79 278 80 298 82 314L90 314C92 296 93 276 95 258Z" },
  { id: "soleus", slug: "pantorrilla", d: "M68 378C70 390 73 398 77 402L84 402C86 396 88 388 89 372C86 380 80 384 75 382C72 381 70 380 68 378Z" },
  { id: "gastro-outer", slug: "pantorrilla", d: "M66 326C61 340 61 358 66 374C70 380 76 378 78 372C78 356 78 340 78 328Z" },
  { id: "gastro-inner", slug: "pantorrilla", d: "M80 328C80 344 80 358 82 372C85 378 89 374 90 366C91 352 91 338 88 326Z" },
];

const MIRROR = "matrix(-1 0 0 1 200 0)";

const toneColor = {
  high: "var(--red)",
  moderate: "var(--orange)",
  low: "var(--green)",
} as const;

function intensityOf(muscle: MuscleLoadSummary) {
  return Math.min(Math.max(muscle.fatigueIndex / 80, 0.3), 1);
}

interface FigureProps {
  shapes: MuscleShape[];
  label: string;
  bySlug: Map<Slug, MuscleLoadSummary>;
  selected: Slug | null;
  onSelect: (slug: Slug) => void;
}

function Figure({ shapes, label, bySlug, selected, onSelect }: FigureProps) {
  const uid = useId().replace(/:/g, "");
  const glowId = `glow-${uid}`;
  const skinId = `skin-${uid}`;

  const halves = (render: (shape: MuscleShape, mirrored: boolean) => React.ReactNode) => (
    <>
      <g>{shapes.map((shape) => render(shape, false))}</g>
      <g transform={MIRROR}>{shapes.map((shape) => render(shape, true))}</g>
    </>
  );

  return (
    <figure className="flex min-w-0 flex-col items-center gap-2">
      <svg viewBox="0 0 200 436" className="h-auto w-full max-w-[190px] overflow-visible" role="group" aria-label={`Mapa muscular, vista ${label.toLowerCase()}`}>
        <defs>
          <filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
          <linearGradient id={skinId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--fill-3)" />
            <stop offset="100%" stopColor="var(--fill-4)" />
          </linearGradient>
        </defs>

        {/* Floor shadow */}
        <ellipse cx="100" cy="428" rx="46" ry="5" fill="var(--fill-3)" />

        {/* Skin */}
        <path d={SILHOUETTE} fill={`url(#${skinId})`} />
        <path d={SILHOUETTE} fill={`url(#${skinId})`} transform={MIRROR} />

        {/* Heat halo behind loaded muscles */}
        <g filter={`url(#${glowId})`} opacity={0.75} aria-hidden>
          {halves((shape, mirrored) => {
            if (!shape.slug) return null;
            const muscle = bySlug.get(shape.slug);
            if (!muscle || muscle.tone === "low") return null;

            return <path key={`${shape.id}-glow-${mirrored}`} d={shape.d} fill={toneColor[muscle.tone]} opacity={intensityOf(muscle)} />;
          })}
        </g>

        {/* Muscles */}
        {halves((shape, mirrored) => {
          const muscle = shape.slug ? bySlug.get(shape.slug) : undefined;
          const interactive = Boolean(muscle && shape.slug);
          const isSelected = Boolean(shape.slug && shape.slug === selected);
          const dimmed = selected !== null && !isSelected;

          const activate = () => {
            if (shape.slug && muscle) {
              haptic(6);
              onSelect(shape.slug);
            }
          };

          return (
            <path
              key={`${shape.id}-${mirrored}`}
              d={shape.d}
              fill={muscle ? toneColor[muscle.tone] : "var(--fill-2)"}
              fillOpacity={muscle ? (0.35 + 0.65 * intensityOf(muscle)) * (dimmed ? 0.55 : 1) : 1}
              stroke="var(--bg-grouped-2)"
              strokeWidth={1.2}
              strokeLinejoin="round"
              className={cn("transition-[fill,fill-opacity] duration-500", interactive && "cursor-pointer outline-none")}
              {...(interactive && !mirrored
                ? {
                    role: "button",
                    tabIndex: 0,
                    "aria-label": `${muscleLabel[shape.slug!]}: ${muscleToneCopy[muscle!.tone].label}`,
                    "aria-pressed": isSelected,
                    onKeyDown: (event: KeyboardEvent) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        activate();
                      }
                    },
                  }
                : { "aria-hidden": true })}
              onClick={interactive ? activate : undefined}
            />
          );
        })}

        {/* Selection outline on top */}
        {selected
          ? halves((shape, mirrored) =>
              shape.slug === selected ? (
                <path
                  key={`${shape.id}-sel-${mirrored}`}
                  d={shape.d}
                  fill="none"
                  stroke="var(--label)"
                  strokeOpacity={0.75}
                  strokeWidth={1.1}
                  strokeLinejoin="round"
                  pointerEvents="none"
                />
              ) : null,
            )
          : null}
      </svg>
      <figcaption className="text-caption1 font-semibold uppercase tracking-wide text-label-2">
        {label}
      </figcaption>
    </figure>
  );
}

/** Front + back muscle map with tap-to-inspect details. */
export function AnatomyMap({ muscles }: { muscles: MuscleLoadSummary[] }) {
  const bySlug = useMemo(() => new Map(muscles.map((muscle) => [muscle.muscle, muscle])), [muscles]);
  const strongest = useMemo(() => [...muscles].sort((left, right) => right.fatigueIndex - left.fatigueIndex)[0]?.muscle ?? null, [muscles]);
  const [picked, setPicked] = useState<Slug | null>(null);
  const selected = picked && bySlug.has(picked) ? picked : strongest;
  const detail = selected ? bySlug.get(selected) : undefined;

  const toggle = (slug: Slug) => setPicked((current) => (current === slug ? null : slug));

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-1">
        <Figure shapes={FRONT} label="Frente" bySlug={bySlug} selected={selected} onSelect={toggle} />
        <Figure shapes={BACK} label="Espalda" bySlug={bySlug} selected={selected} onSelect={toggle} />
      </div>

      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5">
        {(["high", "moderate", "low"] as const).map((tone) => (
          <span key={tone} className="flex items-center gap-1.5 text-caption1 text-label-2">
            <span className="h-2 w-2 rounded-full" style={{ background: toneColor[tone] }} />
            {muscleToneCopy[tone].label}
          </span>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {detail ? (
          <motion.div
            key={detail.muscle}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="grid gap-3 rounded-[16px] bg-fill-4 p-3.5"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: toneColor[detail.tone] }} />
                <div className="min-w-0">
                  <p className="truncate text-headline font-semibold">{muscleLabel[detail.muscle]}</p>
                  <p className="text-footnote text-label-2">
                    {muscleToneCopy[detail.tone].label} · {detail.category}
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="numeric text-title3 font-bold leading-none">{detail.recoveryTimeHours} h</p>
                <p className="mt-0.5 text-caption2 text-label-2">recuperación</p>
              </div>
            </div>
            <MeterBar value={Math.min(detail.fatigueIndex / 80, 1)} color={toneColor[detail.tone]} />
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: "Series", value: `${detail.totalSets}` },
                { label: "RPE medio", value: formatNumber(detail.averageRpe) },
                { label: "Volumen", value: formatVolume(detail.totalLoadKg) },
              ].map((item) => (
                <div key={item.label}>
                  <p className="numeric text-headline font-bold">{item.value}</p>
                  <p className="text-caption2 text-label-2">{item.label}</p>
                </div>
              ))}
            </div>
          </motion.div>
        ) : (
          <p className="text-center text-footnote text-label-2">Agregá ejercicios para ver qué músculos trabaja el plan.</p>
        )}
      </AnimatePresence>
      <p className="-mt-1 text-center text-caption1 text-label-3">Tocá un músculo para ver su detalle</p>
    </div>
  );
}
