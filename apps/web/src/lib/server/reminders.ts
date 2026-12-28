import "server-only";
import { dueNotice, emptyReminderState, suggestedReminders, trackWater, type LocalClock, type Notice, type ReminderState } from "@musculator/domain";
import { db, getRecent, getReminders } from "./db";
import { devicesOf, push } from "./push";

/* El reloj de los avisos. Uno por minuto para los de siempre, y temporizadores para el entreno en curso. */

const MINUTE = 60_000;

export type LiveKind = "descanso" | "olvido";

/* En globalThis: las rutas y el arranque se compilan aparte y tienen que ver lo mismo. */
const shared = globalThis as unknown as { musculatorTimers?: Map<string, NodeJS.Timeout>; musculatorClock?: NodeJS.Timeout };
const timers = (shared.musculatorTimers ??= new Map());

const key = (user: string, kind: LiveKind) => `${user}:${kind}`;

export function cancelLive(user: string, kind: LiveKind) {
  clearTimeout(timers.get(key(user, kind)));
  timers.delete(key(user, kind));
}

export function scheduleLive(user: string, kind: LiveKind, inMs: number, body: string) {
  cancelLive(user, kind);
  const timer = setTimeout(() => {
    timers.delete(key(user, kind));
    const { profile, reminders } = getReminders(user);
    if (!(reminders ?? suggestedReminders(profile))[kind].on) return;
    const notice: Notice =
      kind === "descanso"
        ? { kind, title: "Terminó el descanso", body: body || "Va la próxima serie.", url: "/live" }
        : { kind, title: "Tu entreno sigue abierto", body: "Hace un rato que no marcás series. Si terminaste, guardalo.", url: "/live" };
    // Un "terminó el descanso" que llega tarde no sirve.
    void push(user, notice, { ttl: kind === "descanso" ? 45 : 3600 });
  }, inMs);
  timer.unref();
  timers.set(key(user, kind), timer);
}

const formats = new Map<string, Intl.DateTimeFormat>();

function partsIn(zone: string, at: number) {
  let format = formats.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-CA", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    formats.set(zone, format);
  }
  const part = Object.fromEntries(format.formatToParts(at).map(({ type, value }) => [type, value]));

  return { day: `${part.year}-${part.month}-${part.day}`, minutes: Number(part.hour) * 60 + Number(part.minute) };
}

export function clockIn(zone: string, now = Date.now()): LocalClock {
  const { day, minutes } = partsIn(zone, now);

  return { now, day, minutes, weekday: new Date(`${day}T12:00:00Z`).getUTCDay(), dayOf: (at) => partsIn(zone, Date.parse(at)).day };
}

function readState(user: string): ReminderState {
  const row = db().prepare("SELECT body FROM reminder_state WHERE user = ?").get(user) as { body: string } | undefined;

  return row ? { ...emptyReminderState, ...(JSON.parse(row.body) as ReminderState) } : emptyReminderState;
}

function writeState(user: string, state: ReminderState) {
  db().prepare("INSERT INTO reminder_state (user, body) VALUES (?, ?) ON CONFLICT (user) DO UPDATE SET body = excluded.body").run(user, JSON.stringify(state));
}

async function review(user: string) {
  const zone = devicesOf(user)[0]?.zone;
  if (!zone) return;
  const clock = clockIn(zone);
  const data = getRecent(user, 60);
  const before = readState(user);
  const seen = trackWater(before, data.days, clock);
  // Entrenando no se interrumpe con otra cosa.
  const due = timers.has(key(user, "olvido")) ? null : dueNotice({ ...data, reminders: data.reminders ?? suggestedReminders(data.profile) }, seen, clock);
  const after = due?.state ?? seen;
  // Se anota antes de mandar: si algo falla se pierde un aviso, no se repite cada minuto.
  if (after !== before) writeState(user, after);
  if (due) await push(user, due.notice, { ttl: 45 * 60 });
}

export async function reviewAll() {
  const users = db().prepare("SELECT DISTINCT user FROM devices").all() as { user: string }[];
  for (const { user } of users) await review(user).catch((error: unknown) => console.error("avisos", error));
}

export function startReminders() {
  if (shared.musculatorClock) return;
  let busy = false;
  const every = Number(process.env.MUSCULATOR_REMINDERS_MS) || MINUTE;
  shared.musculatorClock = setInterval(() => {
    if (busy) return;
    busy = true;
    void reviewAll()
      .catch((error: unknown) => console.error("avisos", error))
      .finally(() => {
        busy = false;
      });
  }, every);
  shared.musculatorClock.unref();
}
