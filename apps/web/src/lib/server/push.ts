import "server-only";
import type { Notice } from "@musculator/domain";
import { generateVAPIDKeys, sendNotification, type PushTarget } from "web-push";
import { db, getSetting, setSetting } from "./db";

/* Envio a los telefonos. Cada uno se anota con su permiso y queda atado a una sola cuenta. */

export interface Device extends PushTarget {
  zone: string;
}

const PROVIDERS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

/** Solo a los servicios de avisos reales: si no, el servidor podria usarse para pegarle a cualquier direccion. */
export function validEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && url.port === "" && PROVIDERS.test(url.hostname);
  } catch {
    return false;
  }
}

function keys() {
  const stored = getSetting<{ publicKey: string; privateKey: string }>("vapid");
  if (stored) return stored;
  const fresh = generateVAPIDKeys();
  setSetting("vapid", fresh);

  return fresh;
}

export const publicKey = () => keys().publicKey;

const MAX_DEVICES = 5;

export function addDevice(user: string, { endpoint, keys: { p256dh, auth }, zone }: Device) {
  db()
    .prepare(
      "INSERT INTO devices (endpoint, user, p256dh, auth, zone, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (endpoint) DO UPDATE SET user = excluded.user, p256dh = excluded.p256dh, auth = excluded.auth, zone = excluded.zone, at = excluded.at",
    )
    .run(endpoint, user, p256dh, auth, zone, new Date().toISOString());
  db().prepare("DELETE FROM devices WHERE user = ? AND endpoint NOT IN (SELECT endpoint FROM devices WHERE user = ? ORDER BY at DESC LIMIT ?)").run(user, user, MAX_DEVICES);
}

export function removeDevice(user: string, endpoint: string) {
  db().prepare("DELETE FROM devices WHERE user = ? AND endpoint = ?").run(user, endpoint);
}

/** Del usado mas recientemente al mas viejo: la zona horaria que vale es la del primero. */
export function devicesOf(user: string): Device[] {
  return (db().prepare("SELECT endpoint, p256dh, auth, zone FROM devices WHERE user = ? ORDER BY at DESC").all(user) as { endpoint: string; p256dh: string; auth: string; zone: string }[]).map(
    ({ endpoint, p256dh, auth, zone }) => ({ endpoint, keys: { p256dh, auth }, zone }),
  );
}

/** Devuelve a cuantos telefonos llego. `ttl`: segundos que sirve si el telefono esta apagado. */
export async function push(user: string, notice: Notice, { ttl, only }: { ttl: number; only?: string | undefined }) {
  const vapidDetails = { subject: getSetting<string>("origin") ?? "https://example.com", ...keys() };
  const targets = devicesOf(user).filter((device) => !only || device.endpoint === only);
  const results = await Promise.all(
    targets.map(async (device) => {
      try {
        await sendNotification({ endpoint: device.endpoint, keys: device.keys }, JSON.stringify(notice), { vapidDetails, TTL: ttl, urgency: "high", topic: notice.kind, timeout: 10_000 });
        return true;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        // El telefono saco el permiso o borro la app.
        if (status === 404 || status === 410) removeDevice(user, device.endpoint);
        else console.error("aviso", notice.kind, status ?? (error as Error).message);
        return false;
      }
    }),
  );

  return results.filter(Boolean).length;
}
