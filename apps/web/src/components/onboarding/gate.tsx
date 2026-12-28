"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useTraining } from "@/lib/store/training-store";

/** La primera vez, antes de la app van las preguntas. Con un entreno en curso no interrumpe. */
export function OnboardingGate({ children }: { children: ReactNode }) {
  const { loaded, data, live } = useTraining();
  const router = useRouter();
  const pathname = usePathname();
  const ask = loaded && !data.profile.onboardedAt && !live && pathname !== "/bienvenida";

  useEffect(() => {
    if (ask) router.replace("/bienvenida");
  }, [ask, router]);

  return ask ? null : children;
}
