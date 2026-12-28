"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconChart, IconChat, IconDumbbell, IconLeaf, IconPlay, IconToday } from "@/components/ui/icons";
import { useNow, useTraining } from "@/lib/store/training-store";
import { formatDuration } from "@/lib/training/metrics";
import { cn } from "@/lib/ui/cn";

export const tabs = [
  { href: "/", label: "Hoy", Icon: IconToday },
  { href: "/train", label: "Entrenar", Icon: IconDumbbell },
  { href: "/coach", label: "Coach", Icon: IconChat },
  { href: "/progress", label: "Progreso", Icon: IconChart },
  { href: "/nutrition", label: "Nutrición", Icon: IconLeaf },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Translucent iOS tab bar, plus the "workout in progress" accessory above it. */
export function TabBar() {
  const pathname = usePathname();
  const { live, totals, completed } = useTraining();
  const now = useNow(Boolean(live));
  const done = completed.flat().filter(Boolean).length;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40">
      <AnimatePresence>
        {live ? (
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: "spring", damping: 30, stiffness: 360 }}
            className="mx-auto max-w-[680px] px-2 pb-2"
          >
            <Link
              href="/live"
              className="pressable material-thick flex items-center gap-3 rounded-[16px] py-2 pr-2 pl-3 shadow-float"
            >
              <span className="relative flex h-9 w-9 items-center justify-center rounded-[10px] bg-tint text-tint-contrast">
                <IconPlay size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-subhead font-semibold text-label">Entrenamiento en curso</span>
                <span className="block text-footnote text-label-2 tabular-nums">
                  {formatDuration((now - live.startedAt) / 1000)} · {done}/{totals.sets} series
                </span>
              </span>
              <span className="rounded-full bg-tint-soft px-3 py-1.5 text-subhead font-semibold text-tint">Abrir</span>
            </Link>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <nav aria-label="Secciones" className="material hairline-t pb-safe">
        <ul className="mx-auto grid h-[50px] max-w-[680px] grid-cols-5">
          {tabs.map(({ href, label, Icon }) => {
            const active = isActive(pathname, href);

            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-[3px] pt-1 transition-colors",
                    active ? "text-tint" : "text-ios-gray",
                  )}
                >
                  <Icon size={25} strokeWidth={active ? 2.1 : 1.8} />
                  <span className="text-[10px] font-medium leading-none tracking-[0.01em]">{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
