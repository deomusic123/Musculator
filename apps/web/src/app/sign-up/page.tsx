import type { Metadata } from "next";
import { Door } from "@/components/auth/door";
import { SignUpForm } from "@/components/auth/account-forms";
import { inviteMode } from "@/lib/server/account";

export const metadata: Metadata = { title: "Crear cuenta" };
export const dynamic = "force-dynamic";

/** El entrenador puede pasar el link con el codigo puesto: /sign-up?codigo=... */
export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ codigo?: string | string[] }> }) {
  const mode = inviteMode();
  const { codigo } = await searchParams;
  const closed = mode === "cerrado";

  return (
    <Door
      object="mancuernas"
      title="Creá tu cuenta"
      text={closed ? "El registro está cerrado por ahora. Pedile el acceso a tu entrenador." : "Después van unas preguntas cortas para conocerte y armar tu plan."}
      other={{ text: "¿Ya tenés cuenta?", link: "Entrar", href: "/sign-in" }}
    >
      {closed ? null : <SignUpForm askInvite={mode === "codigo"} invite={typeof codigo === "string" ? codigo.slice(0, 80) : ""} />}
    </Door>
  );
}
