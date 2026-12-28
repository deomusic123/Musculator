"use client";

import { findExercise } from "@musculator/domain";
import { useEffect, useRef, useState } from "react";
import { IconPlay } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { Steps } from "@/components/ui/steps";
import { muscleLabel } from "@/lib/training/metrics";
import { tutorials, type Tutorial } from "@/lib/training/tutorials";
import { cn } from "@/lib/ui/cn";

const FRAMES = 25;
const COLUMNS = 5;
const SIZE = 480;
const HOLD = 0.45;

const sheetOf = (slug: string) => `/como/${slug}.webp?v=2`;

/** Baja las figuras de antemano, para que en el gimnasio se vean aunque no haya señal. */
export function preloadHowTo(slugs: string[]) {
  for (const slug of slugs) new Image().src = sheetOf(slug);
}

/** Ida, vuelta y lo que dice cada tarjeta. Un ciclo continuo tiene una sola fase. */
interface Phase {
  title: string;
  text: string;
  seconds: number;
}

function phasesOf(tutorial: Tutorial): Phase[] {
  if (tutorial.kind === "pace") return [{ title: "Ritmo", text: tutorial.pace, seconds: tutorial.tempo.reduce<number>((sum, value) => sum + value, 0) }];
  const positive = { title: "Positiva", text: tutorial.positive, seconds: tutorial.tempo[0] };
  const negative = { title: "Negativa", text: tutorial.negative, seconds: tutorial.tempo[1] };

  return tutorial.first === "positive" ? [positive, negative] : [negative, positive];
}

const smooth = (value: number) => value * value * (3 - 2 * value);

/** Dónde está el movimiento a los `seconds`: tarjeta activa, avance de esa tarjeta y cuadro. */
function moment(tutorial: Tutorial, seconds: number) {
  if (tutorial.kind === "pace" && tutorial.tempo.length === 1) {
    const progress = (seconds / tutorial.tempo[0]) % 1;

    return { phase: 0, progress, frame: progress * FRAMES };
  }

  const lift = tutorial.kind === "lift";
  const hold = lift ? HOLD : 0;
  const [go, back] = lift ? phasesOf(tutorial).map((phase) => phase.seconds) : tutorial.tempo;
  const time = seconds % (go! + back! + hold * 2);
  const going = time < go! + hold;
  const progress = Math.min(going ? time / go! : (time - go! - hold) / back!, 1);

  return {
    phase: lift && !going ? 1 : 0,
    progress: lift ? progress : time / (go! + back!),
    frame: (going ? smooth(progress) : 1 - smooth(progress)) * (FRAMES - 1),
  };
}

/** La figura haciendo el ejercicio al ritmo real, con la fase que corresponde a cada momento. */
function Demo({ slug, tutorial }: { slug: string; tutorial: Tutorial }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [phase, setPhase] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const sheet = useRef<HTMLImageElement | null>(null);
  const elapsed = useRef(0);

  useEffect(() => {
    let active = true;
    const image = new Image();
    image.src = sheetOf(slug);
    image
      .decode()
      .then(() => {
        if (!active) return;
        sheet.current = image;
        setState("ready");
      })
      .catch(() => active && setState("error"));

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (state !== "ready" || !context) return;
    let request = 0;
    let before = 0;

    const draw = (now: number) => {
      // Al volver de otra app no salta: cada cuadro avanza como mucho una décima.
      if (playing && before) elapsed.current += Math.min((now - before) / 1000, 0.1);
      before = now;
      const current = moment(tutorial, elapsed.current);
      const index = Math.floor(current.frame) % FRAMES;
      // En pausa queda un cuadro exacto, sin mezcla.
      const part = current.frame % 1;
      const mix = playing ? part : Math.round(part);

      context.clearRect(0, 0, SIZE, SIZE);
      context.globalCompositeOperation = "lighter";
      for (const [frame, alpha] of [[index, 1 - mix], [(index + 1) % FRAMES, mix]] as const) {
        context.globalAlpha = alpha;
        context.drawImage(sheet.current!, (frame % COLUMNS) * SIZE, Math.floor(frame / COLUMNS) * SIZE, SIZE, SIZE, 0, 0, SIZE, SIZE);
      }
      setPhase(current.phase);
      bars.current.forEach((bar, place) => {
        if (bar) bar.style.transform = `scaleX(${place === current.phase ? current.progress : 0})`;
      });
      if (playing) request = requestAnimationFrame(draw);
    };
    request = requestAnimationFrame(draw);

    return () => cancelAnimationFrame(request);
  }, [playing, state, tutorial]);

  const phases = phasesOf(tutorial);

  return (
    <section className="grid gap-4">
      <button type="button" aria-label={playing ? "Pausar" : "Reproducir"} disabled={state !== "ready"} onClick={() => setPlaying((value) => !value)} className="relative isolate mx-auto aspect-square w-full max-w-[400px]">
        <span aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(50%_46%_at_50%_52%,#55708a66,transparent)]" />
        <canvas ref={canvas} width={SIZE} height={SIZE} className={cn("edge-fade h-full w-full transition-opacity duration-300", state === "ready" ? "opacity-100" : "opacity-0")} />
        {state === "error" ? <span className="absolute inset-0 grid place-content-center px-10 text-subhead text-label-2">El ejemplo no se pudo cargar. Se ve cuando vuelva la señal.</span> : null}
        {state === "ready" && !playing ? (
          <span className="white-tile absolute top-1/2 left-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full">
            <IconPlay size={26} />
          </span>
        ) : null}
      </button>

      <div className={cn("grid gap-2", phases.length > 1 && "grid-cols-2")}>
        {phases.map(({ title, text, seconds }, place) => (
          <div key={title} className={cn("rounded-[22px] p-4 transition-colors duration-200", phase === place ? "white-tile" : "bg-grouped-2 shadow-card")}>
            <p className="flex items-baseline justify-between text-subhead font-semibold">
              {title}
              {phases.length > 1 ? <span className="tabular-nums opacity-60">{seconds} s</span> : null}
            </p>
            <p className={cn("mt-1 text-subhead leading-[21px] opacity-75", phases.length > 1 && "min-h-[42px]")}>{text}</p>
            <span aria-hidden className="mt-3 block h-1.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,currentColor_16%,transparent)]">
              <span ref={(node) => void (bars.current[place] = node)} className="block h-full origin-left rounded-full bg-current" style={{ transform: "scaleX(0)" }} />
            </span>
          </div>
        ))}
      </div>
      <p className="px-1 text-callout text-label-2">{tutorial.why}</p>
    </section>
  );
}

/** Todo lo que hace falta saber para hacer bien un ejercicio. */
export function HowTo({ slug }: { slug: string }) {
  const tutorial = tutorials[slug];
  const exercise = findExercise(slug);
  if (!tutorial || !exercise) return null;

  return (
    <div className="grid grid-cols-1 gap-7">
      <Demo key={slug} slug={slug} tutorial={tutorial} />
      <Steps title="Paso a paso" items={tutorial.steps} numbered />
      <Steps title="Errores típicos" items={tutorial.mistakes} />
      <section className="grid gap-2.5">
        <h2 className="px-1 section-title">Qué trabaja</h2>
        <ul className="flex flex-wrap gap-2">
          {[exercise.primaryMuscle, ...exercise.secondaryMuscles].map((muscle, index) => (
            <li key={muscle} className="flex h-10 items-center gap-2 rounded-full bg-grouped-2 px-4 text-subhead shadow-card">
              <span className={cn("h-2.5 w-2.5 rounded-full", index === 0 ? "bg-[#ff4a35]" : "bg-[#b9674f]")} />
              {muscleLabel[muscle]}
              {index === 0 ? <span className="text-label-2">principal</span> : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function HowToSheet({ slug, onClose }: { slug: string | null; onClose: () => void }) {
  return (
    <Sheet open={Boolean(slug)} onOpenChange={(open) => !open && onClose()} title={findExercise(slug ?? "")?.name ?? "Cómo se hace"} size="large">
      {slug ? <HowTo slug={slug} /> : null}
    </Sheet>
  );
}
