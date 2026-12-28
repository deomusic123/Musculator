"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useTraining } from "@/lib/store/training-store";
import { formatKg, formatNumber } from "@/lib/training/metrics";
import { planLive, syncDevice } from "@/lib/ui/notifications";

/** Con la app a la vista ya suena el fin del descanso: el aviso se cancela un poco antes. */
const HEAD_START = 4_000;
const FORGOTTEN = 45 * 60_000;

/** Une el entreno en curso con los avisos. No dibuja nada. */
export function ReminderBridge() {
  const { live, session, completed, loaded } = useTraining();
  const router = useRouter();
  const pathname = usePathname();
  const onLive = useRef(false);
  onLive.current = pathname === "/live";

  useEffect(() => {
    if (loaded) void syncDevice().catch(() => undefined);
  }, [loaded]);

  // Tocar un aviso con la app abierta lleva a su pantalla.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const url = (event.data as { open?: unknown } | null)?.open;
      if (typeof url === "string" && /^\/[a-z]*$/.test(url)) router.push(url);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);

    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [router]);

  const entryIndex = session.entries.findIndex((entry, index) => entry.sets.some((_, set) => !completed[index]?.[set]));
  const entry = session.entries[entryIndex];
  const set = entry?.sets.find((_, index) => !completed[entryIndex]?.[index]);
  const amount = set?.durationMinutes ? `${formatNumber(set.durationMinutes)} min` : set?.weightKg ? `${formatKg(set.weightKg)} kg por ${set.reps ?? 0}` : `${set?.reps ?? 0} repeticiones`;
  const next = entry ? `Sigue ${entry.name}: ${amount}.` : "Ya hiciste todas las series.";

  const restEndsAt = live?.restEndsAt ?? null;
  const planned = useRef(false);
  const nextRef = useRef(next);
  nextRef.current = next;

  useEffect(() => {
    if (!restEndsAt || restEndsAt <= Date.now()) {
      if (planned.current) planLive("descanso", null);
      planned.current = false;
      return;
    }
    const plan = () => {
      planned.current = true;
      planLive("descanso", restEndsAt - Date.now(), nextRef.current);
    };
    const inSight = () => document.visibilityState === "visible" && onLive.current;
    // Se programa apenas empieza, con señal y la app abierta; no se confia en el momento de bloquear.
    const start = window.setTimeout(plan, 500);
    const stop = window.setTimeout(
      () => {
        if (inSight()) planLive("descanso", null);
      },
      Math.max(restEndsAt - Date.now() - HEAD_START, 0),
    );
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && restEndsAt - Date.now() > 500) plan();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearTimeout(start);
      window.clearTimeout(stop);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [restEndsAt]);

  // Cada serie corre el plazo. Al terminar o descartar, se cancela.
  const startedAt = live?.startedAt ?? null;
  const doneSets = completed.flat().filter(Boolean).length;
  const open = useRef(false);
  useEffect(() => {
    if (startedAt) {
      open.current = true;
      planLive("olvido", FORGOTTEN);
    } else if (open.current) {
      open.current = false;
      planLive("olvido", null);
    }
  }, [startedAt, doneSets]);

  return null;
}
