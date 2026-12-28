"use client";

import { useRef, type ReactNode } from "react";

/** Abre la camara o la fototeca del telefono. iOS ofrece las dos opciones. */
export function usePhotoPicker(onPick: (file: File) => void) {
  const input = useRef<HTMLInputElement>(null);
  const element: ReactNode = (
    <input
      ref={input}
      type="file"
      accept="image/*"
      className="hidden"
      onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) onPick(file);
      }}
    />
  );

  return { open: () => input.current?.click(), element };
}

/** Lo que se ve mientras la IA mira una foto. */
export function Analyzing({ preview, text }: { preview: string; text: string }) {
  return (
    <div className="grid justify-items-center gap-4 pt-2 pb-8" role="status">
      <div className="relative w-full overflow-hidden rounded-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={preview} alt="" className="max-h-[46dvh] w-full object-cover" />
        <span className="scan-line" aria-hidden />
      </div>
      <p className="text-headline font-semibold">{text}</p>
      <p className="text-footnote text-label-2">No cierres esta pantalla.</p>
    </div>
  );
}
