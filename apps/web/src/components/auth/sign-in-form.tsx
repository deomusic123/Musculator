"use client";

import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { createBrowserSupabaseClient } from "@/lib/platform/supabase-browser";

interface SignInFormProps {
  enabled: boolean;
}

export function SignInForm({ enabled }: SignInFormProps) {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const nextParam = searchParams.get("next");
  const nextPath = nextParam && nextParam.startsWith("/") ? nextParam : "/";

  const handleSubmit = (formData: FormData) => {
    const submittedEmail = String(formData.get("email") ?? "").trim();

    setError(null);

    startTransition(async () => {
      const supabase = createBrowserSupabaseClient();

      if (!supabase) {
        setError("Falta configurar Supabase en apps/web/.env.local.");
        return;
      }

      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", nextPath);

      const { error: authError } = await supabase.auth.signInWithOtp({
        email: submittedEmail,
        options: { emailRedirectTo: callbackUrl.toString() },
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      setEmail("");
      setSentTo(submittedEmail);
    });
  };

  if (sentTo) {
    return (
      <div className="rounded-card bg-grouped-2 p-5 text-center shadow-card">
        <p className="text-headline font-semibold">Revisá tu correo</p>
        <p className="mt-1 text-subhead text-label-2">
          Te enviamos un enlace a <span className="font-semibold text-label">{sentTo}</span>. Abrilo en este dispositivo para entrar.
        </p>
        <button type="button" onClick={() => setSentTo(null)} className="pressable mt-4 text-body text-tint">
          Usar otro email
        </button>
      </div>
    );
  }

  return (
    <form action={handleSubmit} className="grid gap-4">
      <div className="overflow-hidden rounded-group bg-grouped-2 shadow-card">
        <label htmlFor="email" className="sr-only">
          Email
        </label>
        <input
          id="email"
          type="email"
          name="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="tu@email.com"
          className="h-[52px] w-full bg-transparent px-4 text-body text-label outline-none placeholder:text-label-3 disabled:opacity-50"
          disabled={!enabled || isPending}
          required
        />
      </div>

      <Button type="submit" size="lg" block disabled={!enabled || isPending || email.trim().length < 5}>
        {isPending ? "Enviando…" : "Continuar con email"}
      </Button>

      {!enabled ? (
        <p className="text-center text-footnote text-label-2">
          El inicio de sesión se habilita cuando configurás las variables públicas de Supabase.
        </p>
      ) : null}

      {error ? <p className="text-center text-footnote text-ios-red">{error}</p> : null}
    </form>
  );
}
