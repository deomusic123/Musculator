import "server-only";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { gunzipSync } from "node:zlib";
import {
  appStateSchema,
  emptyProfile,
  profileSchema,
  remindersSchema,
  type AppState,
  type DayLog,
  type Machine,
  type Meal,
  type Profile,
  type Reminders,
  type Routine,
  type WorkoutRecord,
} from "@musculator/contracts";

/*
 * Un solo archivo para todas las cuentas. Los entrenos y comidas se guardan como
 * JSON validado: siempre se leen enteros, no hace falta partirlos en tablas.
 * Toda funcion que toca datos personales pide la cuenta: no hay forma de leer sin decir de quien.
 */

const dataDir = process.env.MUSCULATOR_DATA_DIR ?? path.join(process.cwd(), "..", "..", "datos");
const foodsFile = process.env.MUSCULATOR_FOODS_FILE ?? path.join(process.cwd(), "data", "alimentos.tsv.gz");

const store = globalThis as unknown as { musculatorDb?: DatabaseSync };

/** Bases de cuando la app era de una sola persona: esos datos quedan sin dueño ('') hasta la primera cuenta. */
function separateAccounts(db: DatabaseSync) {
  const columns = (table: string) => (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((column) => column.name);
  const docs = columns("docs");
  if (docs.length === 0 || docs.includes("user")) return;
  db.exec(`
    BEGIN;
    ALTER TABLE docs RENAME TO docs_v1;
    DROP INDEX IF EXISTS docs_at;
    CREATE TABLE docs (user TEXT NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL, at TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (user, kind, id));
    INSERT INTO docs SELECT '', kind, id, at, body FROM docs_v1;
    DROP TABLE docs_v1;
    ALTER TABLE chat ADD COLUMN user TEXT NOT NULL DEFAULT '';
    COMMIT;
  `);
}

function open() {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, "musculator.db"));
  db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 4000;");
  separateAccounts(db);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, epoch INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS docs (user TEXT NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL, at TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (user, kind, id));
    CREATE INDEX IF NOT EXISTS docs_user_at ON docs (user, kind, at);
    CREATE TABLE IF NOT EXISTS chat (id INTEGER PRIMARY KEY, user TEXT NOT NULL, at TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS devices (endpoint TEXT PRIMARY KEY, user TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, zone TEXT NOT NULL, at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS devices_user ON devices (user);
    CREATE TABLE IF NOT EXISTS reminder_state (user TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS ai_usage (id INTEGER PRIMARY KEY, at TEXT NOT NULL, kind TEXT NOT NULL, model TEXT NOT NULL, input INTEGER NOT NULL, output INTEGER NOT NULL, usd REAL NOT NULL);
    CREATE TABLE IF NOT EXISTS foods (id INTEGER PRIMARY KEY, name TEXT NOT NULL, kcal REAL, protein REAL, carbs REAL, fat REAL, fiber REAL);
  `);

  if ((db.prepare("SELECT count(*) AS n FROM foods").get() as { n: number }).n === 0) {
    db.exec("CREATE VIRTUAL TABLE IF NOT EXISTS foods_fts USING fts5(name, content='foods', content_rowid='id', tokenize='porter unicode61');");
    const insert = db.prepare("INSERT INTO foods VALUES (?, ?, ?, ?, ?, ?, ?)");
    db.exec("BEGIN");
    for (const line of gunzipSync(fs.readFileSync(foodsFile)).toString("utf8").split("\n")) {
      const [id, name, ...numbers] = line.split("\t");
      insert.run(Number(id), name!, ...numbers.map(Number));
    }
    db.exec("INSERT INTO foods_fts(foods_fts) VALUES('rebuild'); COMMIT");
  }

  return db;
}

export function db() {
  return (store.musculatorDb ??= open());
}

/* --------------------------------------------------------------- Cuentas */

export interface User {
  id: string;
  email: string;
  password: string;
  /** Sube al cambiar la clave: las sesiones anteriores dejan de valer. */
  epoch: number;
}

export function findUser(by: "id" | "email", value: string) {
  return db().prepare(`SELECT id, email, password, epoch FROM users WHERE ${by} = ?`).get(value) as User | undefined;
}

/** Null si el correo ya tiene cuenta. La primera cuenta se queda con los datos de la version de una sola persona. */
export function createUser(email: string, password: string): User | null {
  const user: User = { id: randomUUID(), email, password, epoch: 1 };
  const base = db();
  base.exec("BEGIN IMMEDIATE");
  try {
    const first = (base.prepare("SELECT count(*) AS n FROM users").get() as { n: number }).n === 0;
    const added = base.prepare("INSERT INTO users (id, email, password, epoch, created_at) VALUES (?, ?, ?, 1, ?) ON CONFLICT (email) DO NOTHING").run(user.id, email, password, new Date().toISOString()).changes > 0;
    if (added && first) {
      base.prepare("UPDATE docs SET user = ? WHERE user = ''").run(user.id);
      base.prepare("UPDATE chat SET user = ? WHERE user = ''").run(user.id);
    }
    base.exec("COMMIT");
    return added ? user : null;
  } catch (error) {
    base.exec("ROLLBACK");
    throw error;
  }
}

/* ------------------------------------------------------------ Documentos */

type Kind = "workout" | "meal" | "day" | "machine" | "routine" | "profile" | "reminders";

function list<T>(user: string, kind: Kind) {
  return (db().prepare("SELECT body FROM docs WHERE user = ? AND kind = ? ORDER BY at DESC").all(user, kind) as { body: string }[]).map((row) => JSON.parse(row.body) as T);
}

function put(user: string, kind: Kind, id: string, at: string, body: unknown) {
  db()
    .prepare("INSERT INTO docs (user, kind, id, at, body) VALUES (?, ?, ?, ?, ?) ON CONFLICT (user, kind, id) DO UPDATE SET at = excluded.at, body = excluded.body")
    .run(user, kind, id, at, JSON.stringify(body));
}

export function remove(user: string, kind: "workout" | "meal" | "machine" | "routine", id: string) {
  return db().prepare("DELETE FROM docs WHERE user = ? AND kind = ? AND id = ?").run(user, kind, id).changes > 0;
}

export const saveWorkout = (user: string, value: WorkoutRecord) => put(user, "workout", value.id, value.startedAt, value);
export const saveMeal = (user: string, value: Meal) => put(user, "meal", value.id, value.eatenAt, value);
export const saveDay = (user: string, value: DayLog) => put(user, "day", value.day, value.day, value);
export const saveMachine = (user: string, value: Machine) => put(user, "machine", value.id, value.createdAt, value);
export const saveRoutine = (user: string, value: Routine) => put(user, "routine", value.id, value.createdAt, value);
export const saveProfile = (user: string, value: Profile) => put(user, "profile", "yo", "0", value);

export const saveReminders = (user: string, value: Reminders) => put(user, "reminders", "yo", "0", value);

export function getReminders(user: string): { profile: Profile; reminders: Reminders | null } {
  const stored = remindersSchema.safeParse(list<unknown>(user, "reminders")[0]);

  return { profile: getProfile(user), reminders: stored.success ? stored.data : null };
}

/** Lo que miran los avisos: solo los ultimos dias, porque se lee cada minuto. */
export function getRecent(user: string, days: number) {
  const from = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const since = <T>(kind: Kind) => (db().prepare("SELECT body FROM docs WHERE user = ? AND kind = ? AND at >= ? ORDER BY at DESC").all(user, kind, from) as { body: string }[]).map((row) => JSON.parse(row.body) as T);

  return { ...getReminders(user), workouts: since<WorkoutRecord>("workout"), meals: since<Meal>("meal"), days: since<DayLog>("day") };
}

export function getSetting<T>(key: string): T | null {
  const row = db().prepare("SELECT body FROM settings WHERE key = ?").get(key) as { body: string } | undefined;

  return row ? (JSON.parse(row.body) as T) : null;
}

export function setSetting(key: string, value: unknown) {
  db().prepare("INSERT INTO settings (key, body) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET body = excluded.body").run(key, JSON.stringify(value));
}

export function getProfile(user: string): Profile {
  const stored = profileSchema.safeParse({ ...emptyProfile, ...list<Partial<Profile>>(user, "profile")[0] });

  return stored.success ? stored.data : emptyProfile;
}

export function getData(user: string) {
  return {
    profile: getProfile(user),
    workouts: list<WorkoutRecord>(user, "workout"),
    meals: list<Meal>(user, "meal"),
    days: list<DayLog>(user, "day"),
    machines: list<Machine>(user, "machine"),
    routines: list<Routine>(user, "routine"),
  };
}

export function getState(user: User): AppState {
  return appStateSchema.parse({
    account: { email: user.email },
    ...getData(user.id),
    reminders: getReminders(user.id).reminders,
    ai: { enabled: Boolean(process.env.ANTHROPIC_API_KEY), spentUsd: monthSpend(), limitUsd: monthLimit() },
  });
}

/* -------------------------------------------------------------- Alimentos */

export interface Food {
  id: number;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export function getFood(id: number) {
  return db().prepare("SELECT * FROM foods WHERE id = ?").get(id) as Food | undefined;
}

/** Busca primero con todas las palabras; si no alcanza, completa con cualquiera. */
export function searchFoods(query: string, limit = 8): Food[] {
  const words = (query.toLowerCase().match(/[a-z0-9]{2,}/g) ?? []).slice(0, 8);
  if (words.length === 0) return [];
  const statement = db().prepare(
    "SELECT f.* FROM foods_fts JOIN foods f ON f.id = foods_fts.rowid WHERE foods_fts MATCH ? ORDER BY bm25(foods_fts) + length(f.name) * 0.02 LIMIT ?",
  );
  const found = new Map<number, Food>();
  for (const joiner of [" AND ", " OR "]) {
    if (found.size >= limit) break;
    (statement.all(words.map((word) => `"${word}"`).join(joiner), limit) as unknown as Food[]).forEach((food) => {
      if (found.size < limit) found.set(food.id, food);
    });
  }

  return Array.from(found.values());
}

/* ------------------------------------------------------------- Chat y uso */

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export function chatHistory(user: string, limit = 40) {
  return (db().prepare("SELECT role, content FROM chat WHERE user = ? ORDER BY id DESC LIMIT ?").all(user, limit) as unknown as ChatMessage[]).reverse();
}

export function addChat(user: string, role: ChatMessage["role"], content: string) {
  db().prepare("INSERT INTO chat (user, at, role, content) VALUES (?, ?, ?, ?)").run(user, new Date().toISOString(), role, content);
}

export function clearChat(user: string) {
  db().prepare("DELETE FROM chat WHERE user = ?").run(user);
}

export function monthLimit() {
  const value = Number(process.env.MUSCULATOR_AI_LIMIT_USD ?? "10");

  return Number.isFinite(value) && value >= 0 ? value : 10;
}

export function monthSpend() {
  const month = new Date().toISOString().slice(0, 7);

  return (db().prepare("SELECT coalesce(sum(usd), 0) AS usd FROM ai_usage WHERE at >= ?").get(month) as { usd: number }).usd;
}

export function recordUsage(kind: string, model: string, input: number, output: number, usd: number) {
  db().prepare("INSERT INTO ai_usage (at, kind, model, input, output, usd) VALUES (?, ?, ?, ?, ?, ?)").run(new Date().toISOString(), kind, model, input, output, usd);
}
