import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { SESSION_COOKIE } from "../session";
import { SessionError } from "./account";
import { AiError } from "./ai/client";

/** Respuesta unica de errores: mensaje para la persona, detalle solo en el log. */
export function failure(error: unknown) {
  if (error instanceof SessionError) {
    const response = NextResponse.json({ error: "Tu sesión venció. Volvé a entrar." }, { status: 401 });
    // Sin borrarla, el ingreso la veria firmada y mandaria de vuelta a la app, sin fin.
    response.cookies.delete(SESSION_COOKIE);
    return response;
  }
  if (error instanceof AiError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof ZodError || error instanceof SyntaxError) return NextResponse.json({ error: "Los datos llegaron incompletos o mal formados." }, { status: 400 });
  console.error(error);

  return NextResponse.json({ error: "Algo falló en el servidor. Probá de nuevo." }, { status: 500 });
}
