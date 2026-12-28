import type { Metadata } from "next";
import { SignInForm } from "@/components/auth/sign-in-form";
import { Glow, ObjectImage } from "@/components/ui/object";

export const metadata: Metadata = { title: "Entrar" };

export default function SignInPage() {
  return (
    <main className="relative isolate mx-auto flex min-h-dvh max-w-[440px] flex-col justify-end gap-7 px-5 pt-[calc(env(safe-area-inset-top)+24px)] pb-[calc(env(safe-area-inset-bottom)+28px)]">
      <Glow color="#1b4a96" y={300} />
      <ObjectImage name="discos" className="mx-auto w-full max-w-[340px]" />
      <div>
        <h1 className="big-number text-[52px]">Musculator</h1>
        <p className="mt-3 text-body text-label-2">Poné tu clave una sola vez en este teléfono.</p>
      </div>
      <SignInForm />
    </main>
  );
}
