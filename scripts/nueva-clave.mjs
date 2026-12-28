/*
 * Pone una clave nueva a una cuenta y cierra sus sesiones. No hay correo de recuperacion:
 * si alguien se olvida la clave, se corre esto en el servidor y se le pasa la que imprime.
 *   MUSCULATOR_DATA_DIR=/srv/musculator/datos node scripts/nueva-clave.mjs correo@ejemplo.com
 */
import { randomBytes, scryptSync } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const email = process.argv[2]?.trim().toLowerCase();
const file = path.join(process.env.MUSCULATOR_DATA_DIR ?? path.join(import.meta.dirname, "..", "datos"), "musculator.db");
if (!email || !fs.existsSync(file)) {
  console.error(email ? `No encuentro ${file}. Revisá MUSCULATOR_DATA_DIR.` : "Falta el correo de la cuenta.");
  process.exit(1);
}

// Mismo formato que apps/web/src/lib/server/password.ts
const [N, r, p] = [32768, 8, 3];
const password = randomBytes(9).toString("base64url");
const salt = randomBytes(16);
const key = scryptSync(password, salt, 32, { N, r, p, maxmem: 256 * N * r });
const stored = ["scrypt", N, r, p, salt.toString("base64url"), key.toString("base64url")].join("$");

const db = new DatabaseSync(file);
db.exec("PRAGMA busy_timeout = 4000;");
const { changes } = db.prepare("UPDATE users SET password = ?, epoch = epoch + 1 WHERE email = ?").run(stored, email);
console.log(changes ? `Clave nueva para ${email}: ${password}` : "No hay ninguna cuenta con ese correo.");
process.exitCode = changes ? 0 : 1;
