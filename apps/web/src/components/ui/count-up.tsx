"use client";

import { useEffect, useRef, useState } from "react";

/** Numero que corre hasta su valor nuevo. Al abrir la pantalla aparece directo, sin hacer esperar. */
export function CountUp({ value, format }: { value: number; format: (value: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    const began = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const progress = Math.min((now - began) / 480, 1);
      setShown(progress === 1 ? value : start + (value - start) * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(step);
    });

    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{format(shown)}</>;
}
