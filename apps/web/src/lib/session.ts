/* Sesion de una sola persona: cookie firmada. Corre en el middleware, por eso usa Web Crypto. */

export const SESSION_COOKIE = "musculator_sesion";
export const SESSION_DAYS = 180;

async function sign(value: string) {
  const secret = `${process.env.MUSCULATOR_SECRET ?? ""}:${process.env.MUSCULATOR_PASSWORD ?? ""}`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);

  return difference === 0;
}

export function accessConfigured() {
  return (process.env.MUSCULATOR_PASSWORD?.length ?? 0) >= 8 && (process.env.MUSCULATOR_SECRET?.length ?? 0) >= 16;
}

export async function passwordMatches(candidate: string) {
  // Se comparan firmas, no textos, para no filtrar el largo de la clave.
  return safeEqual(await sign(`clave:${candidate}`), await sign(`clave:${process.env.MUSCULATOR_PASSWORD ?? ""}`));
}

export async function createSession() {
  const expires = String(Date.now() + SESSION_DAYS * 86_400_000);

  return `${expires}.${await sign(expires)}`;
}

export async function validSession(token: string | undefined) {
  const [expires, signature] = token?.split(".") ?? [];
  if (!expires || !signature || !(Number(expires) > Date.now())) return false;

  return safeEqual(signature, await sign(expires));
}
