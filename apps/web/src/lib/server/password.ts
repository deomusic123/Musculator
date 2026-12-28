import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/* Las claves se guardan con scrypt y sal propia. scripts/nueva-clave.mjs escribe este mismo formato. */

const COST = { N: 32_768, r: 8, p: 3 };
const LENGTH = 32;

function derive(password: string, salt: Buffer, { N, r, p }: typeof COST) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, LENGTH, { N, r, p, maxmem: 256 * N * r }, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);

  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

/** Sin cuenta hace el mismo trabajo igual: el tiempo de respuesta no delata que correos existen. */
export async function checkPassword(password: string, stored: string | undefined) {
  const [, N, r, p, salt, key] = (stored ?? "").split("$");
  if (!N || !r || !p || !salt || !key) {
    await derive(password, randomBytes(16), COST);
    return false;
  }
  const expected = Buffer.from(key, "base64url");

  return timingSafeEqual(await derive(password, Buffer.from(salt, "base64url"), { N: Number(N), r: Number(r), p: Number(p) }), expected);
}
