import { postJson } from "./photo";

/* El permiso de este telefono. Lo que se avisa se elige por cuenta; a donde llega, por telefono. */

/** `instalar`: iPhone abierto en Safari. Apple solo permite avisos con la app en la pantalla de inicio. */
export type DeviceStatus = "cargando" | "activo" | "apagado" | "bloqueado" | "instalar" | "sin-soporte";

const FLAG = "musculator:avisos";

/** Para no hablarle al servidor de cada descanso si aca no hay avisos. */
export const deviceActive = () => {
  try {
    return window.localStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
};

function mark(active: boolean) {
  try {
    if (active) window.localStorage.setItem(FLAG, "1");
    else window.localStorage.removeItem(FLAG);
  } catch {
    // Sin almacenamiento, la proxima vez se vuelve a preguntar al navegador.
  }
}

const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isInstalled = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function subscription() {
  const registration = await navigator.serviceWorker.getRegistration();

  return (await registration?.pushManager.getSubscription()) ?? null;
}

const register = (current: PushSubscription) => {
  const { endpoint, keys } = current.toJSON();

  return postJson("/api/avisos", { endpoint, keys, zone: Intl.DateTimeFormat().resolvedOptions().timeZone });
};

export async function deviceStatus(): Promise<DeviceStatus> {
  if (isApple() && !isInstalled()) return "instalar";
  if (!supported()) return "sin-soporte";
  if (Notification.permission === "denied") return "bloqueado";

  return Notification.permission === "granted" && (await subscription()) && deviceActive() ? "activo" : "apagado";
}

/** Al abrir la app: confirma este telefono a nombre de la cuenta y con la zona horaria de hoy. */
export async function syncDevice() {
  if (!supported() || Notification.permission !== "granted") return;
  const current = await subscription();
  // Quedo de otra cuenta que uso este telefono: se corta, para no recibir lo suyo.
  if (current && !deviceActive()) await current.unsubscribe();
  else if (current) await register(current);
  else mark(false);
}

const toBytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));

/** Tiene que salir de un toque: el navegador no deja pedir permiso solo. */
export async function enableDevice(): Promise<DeviceStatus> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "bloqueado" : "apagado";
  const registration = await Promise.race([navigator.serviceWorker.ready, new Promise<null>((resolve) => setTimeout(() => resolve(null), 10_000))]);
  if (!registration) throw new Error("La app todavía se está preparando. Cerrala, abrila y probá de nuevo.");
  const response = await fetch("/api/avisos");
  if (!response.ok) throw new Error("No se pudo activar. Probá de nuevo.");
  const { key } = (await response.json()) as { key: string };
  const options = { userVisibleOnly: true, applicationServerKey: toBytes(key) };
  let current: PushSubscription;
  try {
    current = await registration.pushManager.subscribe(options);
  } catch {
    // Quedo una suscripcion hecha con otra clave del servidor.
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    current = await registration.pushManager.subscribe(options);
  }
  await register(current);
  mark(true);

  return "activo";
}

export async function forgetDevice() {
  try {
    mark(false);
    if (!supported()) return;
    const current = await subscription();
    if (!current) return;
    await fetch("/api/avisos", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: current.endpoint }) });
    await current.unsubscribe();
  } catch {
    // Sin señal: al quedar sin suscripcion, el servidor la borra en el primer intento.
  }
}

export async function testDevice() {
  const current = await subscription();
  if (!current) throw new Error("Este teléfono perdió el permiso. Apagá y volvé a prender los avisos.");
  await postJson("/api/avisos/probar", { endpoint: current.endpoint });
}

/* ---- Entreno en curso. De a uno y en orden: una cancelacion no puede llegar antes que su programacion. */

let line: Promise<unknown> = Promise.resolve();

export function planLive(kind: "descanso" | "olvido", inMs: number | null, body = "") {
  if (!deviceActive()) return;
  const at = inMs === null ? null : Date.now() + inMs;
  line = line.then(() =>
    fetch("/api/avisos/programar", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, inMs: at === null ? null : Math.max(Math.round(at - Date.now()), 0), body: body.slice(0, 140) }),
    }).catch(() => undefined),
  );
}
