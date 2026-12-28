import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type * as z4 from "zod/v4";
import { monthLimit, monthSpend, recordUsage } from "../db";

export class AiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export const AI_MODEL = process.env.MUSCULATOR_AI_MODEL ?? "claude-opus-5-6";

/** Si el modelo principal rechaza un pedido, la API lo reintenta sola con otro. */
export const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } satisfies Pick<
  Anthropic.Beta.MessageCreateParamsNonStreaming,
  "betas" | "fallbacks"
>;

/** USD por millon de tokens (entrada, salida). Un modelo desconocido se cuenta caro, no gratis. */
const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-6": [4, 20],
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-6": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
};

export type Effort = "low" | "medium" | "high";
export type UserContent = string | Anthropic.Beta.BetaContentBlockParam[];

export function aiClient() {
  if (!process.env.ANTHROPIC_API_KEY) throw new AiError("La IA todavía no está activada: falta la clave en el servidor.", 503);
  if (monthSpend() >= monthLimit()) throw new AiError(`Llegaste al tope de IA de este mes (USD ${monthLimit()}).`, 402);

  return new Anthropic({ timeout: 150_000, maxRetries: 1 });
}

export function track(kind: string, message: Anthropic.Beta.BetaMessage) {
  const { usage } = message;
  const [input, output] = PRICES[message.model] ?? [8, 40];
  const written = usage.cache_creation_input_tokens ?? 0;
  const read = usage.cache_read_input_tokens ?? 0;
  const usd = (usage.input_tokens * input + written * input * 1.25 + read * input * 0.1 + usage.output_tokens * output) / 1_000_000;
  recordUsage(kind, message.model, usage.input_tokens + written + read, usage.output_tokens, usd);
}

export function translate(error: unknown): unknown {
  if (error instanceof AiError) return error;
  if (error instanceof Anthropic.AuthenticationError) return new AiError("La clave de IA no es válida. Revisala en el servidor.", 503);
  if (error instanceof Anthropic.RateLimitError) return new AiError("La IA está ocupada. Probá en un minuto.", 429);
  if (error instanceof Anthropic.APIConnectionError) return new AiError("No se pudo conectar con la IA. Probá de nuevo.", 502);
  if (error instanceof Anthropic.APIError) {
    console.error("IA", error.status, error.message);
    return new AiError(/credit balance/i.test(error.message) ? "La cuenta de IA se quedó sin saldo." : "La IA no pudo responder. Probá de nuevo.", 502);
  }

  return error;
}

/** Pide una respuesta con forma fija y la valida. Un segundo intento si no respeta la forma. */
export async function askStructured<Schema extends z4.ZodType>(options: {
  kind: string;
  system: string;
  content: UserContent;
  schema: Schema;
  effort: Effort;
}): Promise<z4.infer<Schema>> {
  const client = aiClient();

  try {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const message = await client.beta.messages.create({
        ...FALLBACK,
        model: AI_MODEL,
        max_tokens: 16_000,
        system: options.system,
        output_config: { effort: options.effort, format: betaZodOutputFormat(options.schema) },
        messages: [{ role: "user", content: options.content }],
      });
      track(options.kind, message);
      if (message.stop_reason === "refusal") throw new AiError("La IA no puede responder sobre esa foto o texto.", 422);
      if (message.stop_reason !== "end_turn") continue;
      const text = message.content.filter((block) => block.type === "text").at(-1)?.text ?? "";
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        continue;
      }
      const parsed = options.schema.safeParse(raw);
      if (parsed.success) return parsed.data;
    }
  } catch (error) {
    throw translate(error);
  }

  throw new AiError("La IA devolvió una respuesta incompleta. Probá de nuevo.", 502);
}

const MAX_IMAGE = 5_000_000;

/** Acepta solo una imagen JPEG, PNG o WebP en base64, mirando los bytes y no lo que dice el pedido. */
export function imageBlock(value: unknown): Anthropic.Beta.BetaImageBlockParam {
  if (typeof value !== "string" || value.length < 100) throw new AiError("Falta la foto.", 400);
  if (value.length > MAX_IMAGE) throw new AiError("La foto es demasiado grande.", 413);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new AiError("La foto llegó dañada.", 400);
  const type = value.startsWith("/9j/") ? "image/jpeg" : value.startsWith("iVBORw0KGgo") ? "image/png" : value.startsWith("UklGR") ? "image/webp" : null;
  if (!type) throw new AiError("Ese formato de foto no se puede leer.", 415);

  return { type: "image", source: { type: "base64", media_type: type, data: value } };
}
