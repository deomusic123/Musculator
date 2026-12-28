"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useMachinePhoto } from "@/components/sheets/machine-sheet";
import { useMealSheet } from "@/components/sheets/meal-sheet";
import { IconCamera, IconPlay } from "@/components/ui/icons";
import { Card } from "@/components/ui/list";
import { ObjectImage } from "@/components/ui/object";
import { Sheet } from "@/components/ui/sheet";
import { useNow, useTraining } from "@/lib/store/training-store";
import { formatDuration } from "@/lib/training/metrics";
import { cn } from "@/lib/ui/cn";

const tabs = [
  { href: "/", label: "Hoy" },
  { href: "/train", label: "Entrenar" },
  { href: "/nutrition", label: "Comida" },
  { href: "/progress", label: "Progreso" },
] as const;

/** Cuatro secciones y una sola camara, para maquinas y comidas. */
export function TabBar() {
  const pathname = usePathname();
  const { live, totals, completed, today } = useTraining();
  const now = useNow(Boolean(live));
  const done = completed.flat().filter(Boolean).length;
  const [cameraOpen, setCameraOpen] = useState(false);
  const machine = useMachinePhoto();
  const meal = useMealSheet(today);

  // El coach es una pantalla entera, con su propio cuadro para escribir.
  if (pathname === "/coach") return null;

  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[calc(env(safe-area-inset-bottom)+130px)] bg-gradient-to-b from-transparent to-bg to-80%" />
      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[680px] px-5 pb-[max(env(safe-area-inset-bottom),14px)]">
        <AnimatePresence>
          {live ? (
            <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }} transition={{ type: "spring", damping: 30, stiffness: 360 }} className="pb-2.5">
              <Link href="/live" className="pressable material-thick flex items-center gap-3 rounded-full py-2 pr-2.5 pl-2.5 shadow-card">
                <span className="done-tile flex h-11 w-11 items-center justify-center rounded-full">
                  <IconPlay size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-subhead font-semibold">Entrenamiento en curso</span>
                  <span className="block text-footnote text-label-2 tabular-nums">
                    {formatDuration((now - live.startedAt) / 1000)} · {done}/{totals.sets} series
                  </span>
                </span>
                <span className="white-tile rounded-full px-4 py-2 text-subhead font-semibold">Abrir</span>
              </Link>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div className="flex gap-2.5">
          <nav aria-label="Secciones" className="material-thick min-w-0 flex-1 rounded-full p-1.5 shadow-card">
            <ul className="flex h-[54px]">
              {tabs.map(({ href, label }) => {
                const active = pathname === href;

                return (
                  <li key={href} className={href === "/" ? "flex-[0.8]" : "flex-1"}>
                    <Link href={href} aria-current={active ? "page" : undefined} className={cn("relative flex h-full items-center justify-center rounded-full text-[14px] font-[560] tracking-[-0.02em]", active ? "text-label" : "text-[#c3cad2]")}>
                      {active ? <motion.span layoutId="tab" transition={{ type: "spring", damping: 32, stiffness: 420 }} className="absolute inset-0 rounded-full bg-fill-2" /> : null}
                      <span className="relative">{label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <button type="button" aria-label="Sacar una foto" onClick={() => setCameraOpen(true)} className="pressable white-button flex h-[66px] w-[66px] shrink-0 items-center justify-center rounded-full">
            <IconCamera size={28} />
          </button>
        </div>
      </div>

      <Sheet open={cameraOpen} onOpenChange={setCameraOpen} title="¿A qué le sacás la foto?">
        <div className="grid grid-cols-2 gap-2.5 pt-1 pb-2">
          {(
            [
              { label: "Mi comida", note: "Calorías y proteína", object: "plato", color: "#7a4520", open: meal.openPhoto },
              { label: "Una máquina", note: "Qué es y cómo se usa", object: "pressmaq", color: "#1d6a4a", open: machine.open },
            ] as const
          ).map((item) => (
            <Card
              key={item.label}
              onClick={() => {
                // Primero la camara: iOS solo la abre dentro del mismo toque.
                item.open();
                setCameraOpen(false);
              }}
              className="relative h-[230px] overflow-hidden"
            >
              <span aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(90% 70% at 50% 85%, ${item.color}aa, transparent 100%)` }} />
              <ObjectImage name={item.object} className="absolute inset-x-3 bottom-4 h-[132px] w-[calc(100%-24px)]" />
              <span className="absolute inset-x-4 top-4">
                <span className="block text-headline font-semibold tracking-[-0.025em]">{item.label}</span>
                <span className="mt-0.5 block text-[14px] leading-[18px] text-label-2">{item.note}</span>
              </span>
            </Card>
          ))}
        </div>
      </Sheet>
      {meal.element}
      {machine.element}
    </>
  );
}
