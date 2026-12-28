"use client";

import { AnimatePresence, motion } from "framer-motion";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { IconCheck, IconClose } from "./icons";

type ToastTone = "success" | "error" | "info";

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  toast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/** Dynamic-Island style banner that drops from the top and auto-dismisses. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<ToastState | null>(null);
  const timer = useRef<number | null>(null);

  const toast = useCallback((message: string, tone: ToastTone = "success") => {
    if (timer.current) {
      window.clearTimeout(timer.current);
    }

    setCurrent({ id: Date.now(), message, tone });
    timer.current = window.setTimeout(() => setCurrent(null), tone === "error" ? 4200 : 2600);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-0 z-[80] flex justify-center px-4 pt-[calc(env(safe-area-inset-top)+10px)]"
      >
        <AnimatePresence>
          {current ? (
            <motion.button
              key={current.id}
              type="button"
              onClick={() => setCurrent(null)}
              initial={{ y: -80, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -80, opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", damping: 26, stiffness: 340 }}
              className="pointer-events-auto flex max-w-[420px] items-center gap-2.5 rounded-full bg-[#2b323a]/95 py-2.5 pr-5 pl-3 text-left text-subhead font-medium text-white shadow-float backdrop-blur-xl"
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                style={{
                  background:
                    current.tone === "error" ? "#d9483b" : current.tone === "info" ? "#5b9bf0" : "#1f8a5c",
                }}
              >
                {current.tone === "error" ? (
                  <IconClose size={13} strokeWidth={3} />
                ) : (
                  <IconCheck size={14} strokeWidth={3} />
                )}
              </span>
              <span className="min-w-0">{current.message}</span>
            </motion.button>
          ) : null}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast debe usarse dentro de ToastProvider.");
  }

  return context.toast;
}
