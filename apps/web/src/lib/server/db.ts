import "server-only";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { gunzipSync } from "node:zlib";
import {
  appStateSchema,
  emptyProfile,
  profileSchema,
  type AppState,
  type DayLog,
  type Machine,
  type Meal,
  type Profile,
  type Routine,
  type WorkoutRecord,
} from "@musculator/contracts";

/*
 * Una sola persona, un solo archivo. Los entrenos y comidas se guardan como
 * JSON validado: siempre se leen enteros, no hace falta partirlos en tablas.
 */

const dataDir = process.env.MUSCULATOR_DATA_DIR ?? path.join(process.cwd(), "..", "..", "datos");
const foodsFile = process.env.MUSCULATOR_FOODS_FILE ?? path.join(process.cwd(), "data", "alimentos.tsv.gz");

const store = globalThis as unknown as { musculatorDb?: DatabaseSync };

function open() {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, "musculator.db"));
  db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 4000;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS docs (kind TEXT NOT NULL, id TEXT NOT NULL, at TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (kind, id));
    CREATE INDEX IF NOT EXISTS docs_at ON docs (kind, at);
    CREATE TABLE IF NOT EXISTS chat (id INTEGER PRIMARY KEY, at TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL);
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

/* ------------------------------------------------------------ Documentos */

type Kind = "workout" | "meal" | "day" | "machine" | "routine" | "profile";

function list<T>(kind: Kind) {
  return (db().prepare("SELECT body FROM docs WHERE kind = ? ORDER BY at DESC").all(kind) as { body: string }[]).map((row) => JSON.parse(row.body) as T);
}

function put(kind: Kind, id: string, at: string, body: unknown) {
  db()
    .prepare("INSERT INTO docs (kind, id, at, body) VALUES (?, ?, ?, ?) ON CONFLICT (kind, id) DO UPDATE SET at = excluded.at, body = excluded.body")
    .run(kind, id, at, JSON.stringify(body));
}

export function remove(kind: "workout" | "meal" | "machine" | "routine", id: string) {
  return db().prepare("DELETE FROM docs WHERE kind = ? AND id = ?").run(kind, id).changes > 0;
}

export const saveWorkout = (value: WorkoutRecord) => put("workout", value.id, value.startedAt, value);
export const saveMeal = (value: Meal) => put("meal", value.id, value.eatenAt, value);
export const saveDay = (value: DayLog) => put("day", value.day, value.day, value);
export const saveMachine = (value: Machine) => put("machine", value.id, value.createdAt, value);
export const saveRoutine = (value: Routine) => put("routine", value.id, value.createdAt, value);
export const saveProfile = (value: Profile) => put("profile", "yo", "0", value);

export function getProfile(): Profile {
  const stored = profileSchema.safeParse({ ...emptyProfile, ...list<Partial<Profile>>("profile")[0] });

  return stored.success ? stored.data : emptyProfile;
}

export function getData() {
  return {
    profile: getProfile(),
    workouts: list<WorkoutRecord>("workout"),
    meals: list<Meal>("meal"),
    days: list<DayLog>("day"),
    machines: list<Machine>("machine"),
    routines: list<Routine>("routine"),
  };
}

export function getState(): AppState {
  return appStateSchema.parse({
    ...getData(),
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

export function chatHistory(limit = 40) {
  return (db().prepare("SELECT role, content FROM chat ORDER BY id DESC LIMIT ?").all(limit) as unknown as ChatMessage[]).reverse();
}

export function addChat(role: ChatMessage["role"], content: string) {
  db().prepare("INSERT INTO chat (at, role, content) VALUES (?, ?, ?)").run(new Date().toISOString(), role, content);
}

export function clearChat() {
  db().exec("DELETE FROM chat");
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
