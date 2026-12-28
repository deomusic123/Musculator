/* Sesion: cookie firmada con la cuenta adentro. Corre en el middleware, por eso usa Web Crypto. */

export const SESSION_COOKIE = "musculator_sesion";
export const SESSION_DAYS = 180;

export interface Session {
  userId: string;
  epoch: number;
}

/** Publicada exige un secreto propio; en desarrollo alcanza con uno fijo. */
function secret() {
  const value = process.env.MUSCULATOR_SECRET ?? "";
  if (value.length >= 16) return value;

  return process.env.NODE_ENV === "production" ? null : "solo-para-desarrollo";
}

export function accessConfigured() {
  return secret() !== null;
}

async function sign(value: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret() ?? ""), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);

  return difference === 0;
}

export async function createSession({ userId, epoch }: Session, now = Date.now()) {
  const body = `${userId}.${epoch}.${now + SESSION_DAYS * 86_400_000}`;

  return `${body}.${await sign(body)}`;
}

/** Comprueba firma y vencimiento. Que la cuenta siga existiendo lo mira el servidor en cada pedido. */
export async function readSession(token: string | undefined, now = Date.now()): Promise<Session | null> {
  const [userId, epoch, expires, signature, ...rest] = token?.split(".") ?? [];
  if (!accessConfigured() || !userId || !epoch || !expires || !signature || rest.length > 0 || !(Number(expires) > now)) return null;

  return safeEqual(signature, await sign(`${userId}.${epoch}.${expires}`)) ? { userId, epoch: Number(epoch) } : null;
}
