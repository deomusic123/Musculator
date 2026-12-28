import type { Metadata } from "next";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata: Metadata = { title: "Entrar" };

export default function SignInPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[440px] flex-col justify-center gap-8 px-5 pt-[calc(env(safe-area-inset-top)+24px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <div className="flex flex-col items-center gap-4 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon.svg" alt="" width={84} height={84} className="rounded-[20px] shadow-card" />
        <div>
          <h1 className="text-title1 font-bold">Musculator</h1>
          <p className="mt-1 text-subhead text-label-2">Poné tu clave una sola vez en este teléfono.</p>
        </div>
      </div>
      <SignInForm />
    </main>
  );
}
