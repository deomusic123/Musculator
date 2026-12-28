"use client";

import { useEffect, useState, type ReactNode } from "react";
import { IconPerson } from "@/components/ui/icons";
import { Glow } from "@/components/ui/object";
import { useTraining } from "@/lib/store/training-store";
import { initials } from "@/lib/training/metrics";
import { cn } from "@/lib/ui/cn";

interface ScreenProps {
  title: string;
  /** Botones a la derecha, antes del perfil. */
  actions?: ReactNode | undefined;
  /** Boton a la izquierda del titulo, por ejemplo volver. */
  leading?: ReactNode | undefined;
  /** Control fijo debajo del titulo. */
  accessory?: ReactNode | undefined;
  /** Color de la luz detras del objeto principal. */
  glow?: string | undefined;
  profile?: boolean | undefined;
  children: ReactNode;
}

/** Titulo chico arriba, luz del color del objeto y contenido. La barra se vuelve vidrio al desplazar. */
export function Screen({ title, actions, leading, accessory, glow, profile = true, children }: ScreenProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header className={cn("pt-safe fixed inset-x-0 top-0 z-30 transition-[background-color] duration-200", scrolled && "material")}>
        <div className="mx-auto flex h-[60px] max-w-[680px] items-center gap-3 px-5">
          {leading}
          <h1 className="min-w-0 flex-1 truncate text-title3 font-semibold tracking-[-0.03em]">{title}</h1>
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            {profile ? <ProfileButton /> : null}
          </div>
        </div>
      </header>

      <main className="relative isolate mx-auto max-w-[680px] px-5 pt-[calc(env(safe-area-inset-top)+68px)] pb-[calc(env(safe-area-inset-bottom)+150px)]">
        {glow ? <Glow color={glow} /> : null}
        {accessory ? <div className="pb-5">{accessory}</div> : null}
        <div className="grid grid-cols-1 gap-7">{children}</div>
      </main>
    </>
  );
}

function ProfileButton() {
  const { data, pending, setProfileOpen } = useTraining();
  const letters = initials(data.profile.name || undefined);

  return (
    <button
      type="button"
      onClick={() => setProfileOpen(true)}
      aria-label={pending > 0 ? `Perfil. ${pending} cambios sin enviar` : "Perfil"}
      className="pressable relative flex h-[42px] w-[42px] items-center justify-center rounded-full bg-fill-3 text-subhead font-semibold shadow-card"
    >
      {letters || <IconPerson size={20} strokeWidth={2} />}
      {pending > 0 ? <span className="absolute top-0 right-0 h-2.5 w-2.5 rounded-full bg-ios-orange ring-2 ring-solid" /> : null}
    </button>
  );
}
