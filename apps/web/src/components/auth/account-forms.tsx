"use client";

import { useId, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { postJson } from "@/lib/ui/photo";

const USER_KEY = "musculator:user";

/** Si en este telefono habia otra cuenta, su copia y sus cambios sin enviar no pasan a esta. */
function enter(user: string, to: string) {
  try {
    if (window.localStorage.getItem(USER_KEY) !== user) {
      Object.keys(window.localStorage)
        .filter((key) => key.startsWith("musculator:"))
        .forEach((key) => window.localStorage.removeItem(key));
    }
    window.localStorage.setItem(USER_KEY, user);
  } catch {
    // Sin almacenamiento tampoco hay copia de nadie.
  }
  window.location.assign(to);
}

function useAccount(url: string, to: string) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError(null);
    try {
      enter((await postJson<{ user: string }>(url, values)).user, to);
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  return { submit, error, busy };
}

export function SignInForm() {
  const { submit, error, busy } = useAccount("/api/login", "/");

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3">
      <EmailField />
      <PasswordField autoComplete="current-password" />
      <Submit busy={busy} error={error} label="Entrar" busyLabel="Entrando…" />
    </form>
  );
}

export function SignUpForm({ askInvite, invite }: { askInvite: boolean; invite: string }) {
  const { submit, error, busy } = useAccount("/api/register", "/bienvenida");

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3">
      <Field label="Tu nombre" name="name" autoComplete="given-name" maxLength={60} required />
      <EmailField />
      <PasswordField autoComplete="new-password" minLength={8} label="Clave, 8 caracteres o más" />
      {askInvite ? <Field label="Código de invitación" name="invite" defaultValue={invite} autoCapitalize="none" autoCorrect="off" autoComplete="off" required /> : null}
      <Submit busy={busy} error={error} label="Crear mi cuenta" busyLabel="Creando…" />
      <p className="text-center text-footnote text-label-2">Al crearla aceptás que la app guarde tus datos de entrenamiento y salud para armar tu plan.</p>
    </form>
  );
}

function Field({ label, trailing, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; trailing?: ReactNode }) {
  const id = useId();

  return (
    <div className="flex min-w-0 items-center rounded-full bg-grouped-2 shadow-card focus-within:ring-2 focus-within:ring-tint">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input id={id} placeholder={label} className="h-[56px] min-w-0 flex-1 rounded-full bg-transparent px-6 text-body text-label outline-none placeholder:text-label-2" {...props} />
      {trailing}
    </div>
  );
}

function EmailField() {
  return <Field label="Correo" name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" autoCorrect="off" maxLength={254} required />;
}

function PasswordField({ label = "Clave", ...props }: InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  const [shown, setShown] = useState(false);

  return (
    <Field
      label={label}
      name="password"
      type={shown ? "text" : "password"}
      autoCapitalize="none"
      autoCorrect="off"
      maxLength={200}
      required
      trailing={
        <button type="button" onClick={() => setShown((value) => !value)} aria-pressed={shown} className="h-[56px] shrink-0 rounded-full pr-6 pl-2 text-subhead font-semibold text-label-2">
          {shown ? "Ocultar" : "Ver"}
        </button>
      }
      {...props}
    />
  );
}

function Submit({ busy, error, label, busyLabel }: { busy: boolean; error: string | null; label: string; busyLabel: string }) {
  return (
    <>
      {error ? (
        <p role="alert" className="text-center text-subhead text-ios-red">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" block disabled={busy}>
        {busy ? busyLabel : label}
      </Button>
    </>
  );
}
