import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AiError } from "./ai/client";

/** Respuesta unica de errores: mensaje para la persona, detalle solo en el log. */
export function failure(error: unknown) {
  if (error instanceof AiError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof ZodError || error instanceof SyntaxError) return NextResponse.json({ error: "Los datos llegaron incompletos o mal formados." }, { status: 400 });
  console.error(error);

  return NextResponse.json({ error: "Algo falló en el servidor. Probá de nuevo." }, { status: 500 });
}
