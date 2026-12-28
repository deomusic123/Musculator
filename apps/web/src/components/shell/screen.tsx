"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTraining } from "@/lib/store/training-store";
import { initials } from "@/lib/training/metrics";
import { cn } from "@/lib/ui/cn";
import { IconPerson } from "@/components/ui/icons";

interface ScreenProps {
  title: string;
  eyebrow?: string | undefined;
  /** Extra controls in the top-right, before the profile button. */
  actions?: ReactNode | undefined;
  /** Content pinned under the large title (e.g. a segmented control). */
  accessory?: ReactNode | undefined;
  children: ReactNode;
}

/**
 * iOS navigation layout: a large title that scrolls away, replaced by a compact
 * blurred bar with the inline title once the page scrolls.
 */
export function Screen({ title, eyebrow, actions, accessory, children }: ScreenProps) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const onScroll = () => setCollapsed(window.scrollY > 44);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header
        className={cn(
          "pt-safe fixed inset-x-0 top-0 z-30 transition-[background-color,box-shadow,backdrop-filter] duration-200",
          collapsed ? "material hairline-b" : "bg-transparent",
        )}
      >
        <div className="mx-auto grid h-11 max-w-[680px] grid-cols-[1fr_auto_1fr] items-center px-4">
          <span />
          <span
            className={cn(
              "text-headline font-semibold transition-opacity duration-200",
              collapsed ? "opacity-100" : "opacity-0",
            )}
            aria-hidden={!collapsed}
          >
            {title}
          </span>
          <div className="flex items-center justify-end gap-2">
            {actions}
            <ProfileButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[680px] px-4 pt-[calc(env(safe-area-inset-top)+44px)] pb-[calc(env(safe-area-inset-bottom)+140px)]">
        <div className="pt-1 pb-3">
          {eyebrow ? (
            <p className="text-footnote font-semibold uppercase tracking-[0.02em] text-label-2">{eyebrow}</p>
          ) : null}
          <h1 className="text-large-title font-bold text-label">{title}</h1>
        </div>
        {accessory ? <div className="pb-4">{accessory}</div> : null}
        <div className="grid gap-6">{children}</div>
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
      className="pressable relative flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#5ee2a8] to-[#0a8f5a] text-[13px] font-semibold text-white shadow-card"
    >
      {letters || <IconPerson size={18} strokeWidth={2} />}
      {pending > 0 ? <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-ios-orange ring-2 ring-grouped" /> : null}
    </button>
  );
}
