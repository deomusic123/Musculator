/* eslint-disable @next/next/no-img-element -- miniaturas propias, ya livianas */
import { cn } from "@/lib/ui/cn";

export interface ObjectBar {
  key: string;
  label: string;
  /** Lo que se escribe en la barra. */
  text: string;
  /** 0 a 1. */
  size: number;
  object?: string | undefined;
  active?: boolean | undefined;
  spoken?: string | undefined;
  empty?: boolean | undefined;
}

/** Barras gruesas con el valor escrito adentro. La que importa es blanca y lleva su objeto encima. */
export function ObjectBars({ bars, onPick, height = 128 }: { bars: ObjectBar[]; onPick?: ((key: string) => void) | undefined; height?: number | undefined }) {
  return (
    <div className="grid items-end gap-2" style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))`, height: height + 74 }}>
      {bars.map((bar, index) => {
        const body = (
          <>
            {bar.object ? <img src={`/gear/${bar.object}-t.webp`} alt="" className="relative z-10 -mb-1.5 h-[48px] w-[48px] object-contain drop-shadow-[0_5px_5px_rgba(0,0,0,0.6)]" /> : null}
            <span
              className={cn(
                "bar-in flex w-full justify-center rounded-[15px] font-semibold tracking-[-0.03em] tabular-nums",
                bar.text.length > 4 ? "text-[13px]" : "text-[14.5px]",
                bar.empty ? "bg-fill-4" : bar.active ? "white-tile shadow-[0_0_30px_#ffffff30]" : "bg-[linear-gradient(#ffffff42,#ffffff17)] shadow-card",
              )}
              style={{ height: bar.empty ? 10 : 34 + bar.size * (height - 34), paddingTop: bar.empty ? 0 : 8, animationDelay: `${index * 35}ms` }}
            >
              {bar.empty ? null : bar.text}
            </span>
            <span className={cn("mt-2 text-footnote whitespace-nowrap", bar.active ? "font-semibold text-label" : "text-label-2")}>{bar.label}</span>
          </>
        );

        return onPick ? (
          <button key={bar.key} type="button" aria-label={bar.spoken ?? `${bar.label}: ${bar.text}`} onClick={() => onPick(bar.key)} className="grid h-full content-end justify-items-center">
            {body}
          </button>
        ) : (
          <div key={bar.key} className="grid justify-items-center">
            {body}
            {bar.spoken ? <span className="sr-only">{bar.spoken}</span> : null}
          </div>
        );
      })}
    </div>
  );
}
