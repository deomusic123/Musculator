import type { Metadata } from "next";
import { Door } from "@/components/auth/door";
import { SignInForm } from "@/components/auth/account-forms";

export const metadata: Metadata = { title: "Entrar" };

export default function SignInPage() {
  return (
    <Door object="discos" title="Musculator" text="Entrá con tu cuenta. En este teléfono queda abierta." other={{ text: "¿Primera vez?", link: "Crear mi cuenta", href: "/sign-up" }}>
      <SignInForm />
    </Door>
  );
}
