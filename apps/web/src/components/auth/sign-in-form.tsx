"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { postJson } from "@/lib/ui/photo";

export function SignInForm() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await postJson("/api/login", { password });
      window.location.assign("/");
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <input type="text" name="username" autoComplete="username" defaultValue="musculator" hidden readOnly />
      <div className="overflow-hidden rounded-group bg-grouped-2 shadow-card">
        <label htmlFor="password" className="sr-only">
          Clave
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Clave"
          className="h-[52px] w-full bg-transparent px-4 text-body text-label outline-none placeholder:text-label-3"
          required
        />
      </div>
      <Button type="submit" size="lg" block disabled={busy || password.length === 0}>
        {busy ? "Entrando…" : "Entrar"}
      </Button>
      {error ? (
        <p role="alert" className="text-center text-footnote text-ios-red">
          {error}
        </p>
      ) : null}
    </form>
  );
}
