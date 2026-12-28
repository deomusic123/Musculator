import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPassword, hashPassword } from "./server/password";
import { createSession, readSession, SESSION_DAYS } from "./session";

process.env.MUSCULATOR_SECRET = "un-secreto-largo-de-prueba";
const session = { userId: "3f0e9a52-0000-4000-8000-000000000001", epoch: 2 };

test("sesion: ida y vuelta", async () => {
  assert.deepEqual(await readSession(await createSession(session)), session);
});

test("sesion: no vale tocada, vencida ni firmada con otro secreto", async () => {
  const token = await createSession(session);
  assert.equal(await readSession(token.replace("000000000001", "000000000002")), null);
  assert.equal(await readSession(token.replace(".2.", ".3.")), null);
  assert.equal(await readSession(token, Date.now() + (SESSION_DAYS + 1) * 86_400_000), null);
  process.env.MUSCULATOR_SECRET = "otro-secreto-largo-de-prueba";
  assert.equal(await readSession(token), null);
  process.env.MUSCULATOR_SECRET = "un-secreto-largo-de-prueba";
  for (const bad of [undefined, "", "a.b", "a.1.9999999999999."]) assert.equal(await readSession(bad), null);
});

test("clave: se guarda con sal y solo entra la correcta", async () => {
  const [one, two] = await Promise.all([hashPassword("clave larga ñ"), hashPassword("clave larga ñ")]);
  assert.notEqual(one, two);
  assert.equal(await checkPassword("clave larga ñ", one), true);
  assert.equal(await checkPassword("clave larga n", one), false);
  assert.equal(await checkPassword("clave larga ñ", undefined), false);
});
