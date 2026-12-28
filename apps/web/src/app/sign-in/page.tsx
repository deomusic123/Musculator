import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth/sign-in-form";
import { IconChevronLeft } from "@/components/ui/icons";
import { getSessionState } from "@/lib/platform/supabase-server";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function SignInPage() {
  const session = await getSessionState();

  if (session.user) {
    redirect("/");
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-[440px] flex-col px-5 pt-[calc(env(safe-area-inset-top)+8px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <Link href="/" className="pressable -ml-2 flex h-11 w-fit items-center gap-0.5 text-body text-tint">
        <IconChevronLeft size={22} strokeWidth={2.4} />
        Volver
      </Link>

      <div className="flex flex-1 flex-col justify-center gap-8 py-8">
        <div className="flex flex-col items-center gap-4 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon.svg" alt="" width={84} height={84} className="rounded-[20px] shadow-card" />
          <div>
            <h1 className="text-title1 font-bold">Musculator</h1>
            <p className="mt-1 text-subhead text-label-2">
              Entrá con tu email para sincronizar atletas e historial entre dispositivos.
            </p>
          </div>
        </div>

        <Suspense fallback={<div className="h-[140px]" />}>
          <SignInForm enabled={session.configured} />
        </Suspense>
      </div>
    </main>
  );
}
