"use client";

import type { MealSlot, ReminderKind, Reminders } from "@musculator/contracts";
import { maxPerDay, toMinutes } from "@musculator/domain";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Screen } from "@/components/shell/screen";
import { Button, IconButton } from "@/components/ui/button";
import { Switch } from "@/components/ui/controls";
import { IconChevronLeft } from "@/components/ui/icons";
import { Card, SectionTitle } from "@/components/ui/list";
import { ObjectImage, Thumb } from "@/components/ui/object";
import { useToast } from "@/components/ui/toast";
import { useTraining } from "@/lib/store/training-store";
import { cn, haptic } from "@/lib/ui/cn";
import { deviceStatus, enableDevice, forgetDevice, testDevice, type DeviceStatus } from "@/lib/ui/notifications";

const slotLabel: Record<MealSlot, string> = { desayuno: "Desayuno", almuerzo: "Almuerzo", merienda: "Merienda", cena: "Cena" };
/** De lunes a domingo. */
const week = [1, 2, 3, 4, 5, 6, 0].map((day) => ({ day, letter: "DLMMJVS"[day]!, name: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"][day]! }));

export function RemindersScreen() {
  const router = useRouter();
  const { reminders, saveReminders } = useTraining();
  const { entreno, agua, comidas, suplemento, peso } = reminders;

  const patch = <K extends ReminderKind>(kind: K, change: Partial<Reminders[K]>) => saveReminders({ ...reminders, [kind]: { ...reminders[kind], ...change } });
  const row = (kind: ReminderKind) => ({ on: reminders[kind].on, onToggle: (on: boolean) => patch(kind, { on }) });
  const total = maxPerDay(reminders);

  return (
    <Screen
      title="Notificaciones"
      glow="#1c4b9a"
      profile={false}
      leading={
        <IconButton label="Volver" onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}>
          <IconChevronLeft size={20} strokeWidth={2.4} />
        </IconButton>
      }
    >
      <DeviceCard total={total} />

      <Section title="Durante el entreno">
        <Reminder object="reloj" title="Fin del descanso" note="Con el teléfono bloqueado o en otra app" {...row("descanso")} />
        <Reminder object="discos" title="Entreno sin cerrar" note="Si pasan 45 minutos sin marcar series" {...row("olvido")} />
      </Section>

      <Section title="Entrenar">
        <Reminder object="mancuernas" title="Día de entreno" note="No llega si ya entrenaste o cumpliste la semana" {...row("entreno")}>
          <TimeRow label="Hora" value={entreno.time} onChange={(time) => patch("entreno", { time })} />
          <div role="group" aria-label="Días de entreno" className="grid grid-cols-7 gap-1.5">
            {week.map(({ day, letter, name }) => (
              <Pick key={day} label={name} active={entreno.days.includes(day)} onClick={() => patch("entreno", { days: entreno.days.includes(day) ? entreno.days.filter((item) => item !== day) : [...entreno.days, day] })}>
                {letter}
              </Pick>
            ))}
          </div>
        </Reminder>
        <Reminder object="trofeo" title="Resumen de la semana" note="Los domingos" {...row("semana")}>
          <TimeRow label="Hora" value={reminders.semana.time} onChange={(time) => patch("semana", { time })} />
        </Reminder>
        <Reminder object="balanza" title="Pesarte" note="Una vez por semana, si no cargaste tu peso" {...row("peso")}>
          <TimeRow label="Hora" value={peso.time} onChange={(time) => patch("peso", { time })} />
          <div role="group" aria-label="Día para pesarte" className="grid grid-cols-7 gap-1.5">
            {week.map(({ day, letter, name }) => (
              <Pick key={day} label={name} active={peso.day === day} onClick={() => patch("peso", { day })}>
                {letter}
              </Pick>
            ))}
          </div>
        </Reminder>
      </Section>

      <Section title="Comer y tomar">
        <Reminder object="botella" title="Agua" note="Cuenta desde tu último vaso y para al llegar a la meta" {...row("agua")}>
          <div role="group" aria-label="Cada cuántas horas" className="grid grid-cols-[auto_repeat(4,minmax(0,1fr))] items-center gap-1.5">
            <span className="pr-2 text-callout text-label-2">Cada</span>
            {[1, 2, 3, 4].map((hours) => (
              <Pick key={hours} label={hours === 1 ? "1 hora" : `${hours} horas`} active={agua.everyHours === hours} onClick={() => patch("agua", { everyHours: hours })}>
                {hours} h
              </Pick>
            ))}
          </div>
          <TimeRow label="Desde" value={agua.from} onChange={(from) => patch("agua", { from, ...(toMinutes(from) > toMinutes(agua.to) ? { to: from } : {}) })} />
          <TimeRow label="Hasta" value={agua.to} onChange={(to) => patch("agua", { to, ...(toMinutes(to) < toMinutes(agua.from) ? { from: to } : {}) })} />
        </Reminder>
        <Reminder object="plato" title="Comidas" note="No llega si ya la cargaste" {...row("comidas")}>
          {(Object.keys(slotLabel) as MealSlot[]).map((slot) => {
            const value = comidas.slots[slot];
            const change = (next: Partial<typeof value>) => patch("comidas", { slots: { ...comidas.slots, [slot]: { ...value, ...next } } });

            return (
              <TimeRow key={slot} label={slotLabel[slot]} value={value.time} disabled={!value.on} onChange={(time) => change({ time })}>
                <Switch label={slotLabel[slot]} checked={value.on} onChange={(on) => change({ on })} />
              </TimeRow>
            );
          })}
        </Reminder>
        <Reminder object="pollo" title="Proteína que falta" note="Solo si cargaste comidas y no llegás" {...row("proteina")}>
          <TimeRow label="Hora" value={reminders.proteina.time} onChange={(time) => patch("proteina", { time })} />
        </Reminder>
        <Reminder object="whey" title="Suplemento" note="Creatina, vitaminas o lo que tomes" {...row("suplemento")}>
          <NameRow value={suplemento.name} onSave={(name) => patch("suplemento", { name })} />
          <TimeRow label="Hora" value={suplemento.time} onChange={(time) => patch("suplemento", { time })} />
        </Reminder>
      </Section>

      <Section title="Descansar">
        <Reminder object="cama" title="Ir a dormir" {...row("dormir")}>
          <TimeRow label="Hora" value={reminders.dormir.time} onChange={(time) => patch("dormir", { time })} />
        </Reminder>
        <Reminder object="cafe" title="Cargar cuánto dormiste" note="A la mañana, si todavía no lo cargaste" {...row("sueno")}>
          <TimeRow label="Hora" value={reminders.sueno.time} onChange={(time) => patch("sueno", { time })} />
        </Reminder>
      </Section>

      <p className="-mt-3 px-1 text-footnote text-label-2">Mientras entrenás solo llegan los del entreno.</p>
    </Screen>
  );
}

/** El permiso de este telefono, con lo que hay que hacer en cada caso. */
function DeviceCard({ total }: { total: number }) {
  const toast = useToast();
  const [status, setStatus] = useState<DeviceStatus>("cargando");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const look = () => {
      if (document.visibilityState === "visible") void deviceStatus().then(setStatus);
    };
    look();
    // Al volver de los ajustes del telefono, el permiso pudo cambiar.
    document.addEventListener("visibilitychange", look);

    return () => document.removeEventListener("visibilitychange", look);
  }, []);

  const run = async (action: () => Promise<DeviceStatus | void>, done?: string) => {
    setBusy(true);
    try {
      const next = await action();
      if (next) setStatus(next);
      if (done) toast(done);
    } catch (error) {
      toast((error as Error).message || "No se pudo. Probá de nuevo.", "error");
    } finally {
      setBusy(false);
    }
  };

  const copy: Record<DeviceStatus, [title: string, text: string]> = {
    cargando: ["Avisos", ""],
    activo: ["Avisos activados", total === 0 ? "Solo te llegan los del entreno." : `Con lo que elegiste, llegan hasta ${total} por día.`],
    apagado: ["Activá los avisos", "Te llegan aunque la app esté cerrada. Abajo elegís cuáles y a qué hora."],
    bloqueado: ["Los avisos están bloqueados", "Abrí los ajustes del teléfono, buscá Musculator en Notificaciones y permitilas."],
    instalar: ["Primero, agregala a tu inicio", "En el iPhone los avisos solo funcionan con la app instalada: tocá Compartir, después Agregar a inicio, y abrila desde ahí."],
    "sin-soporte": ["Este navegador no recibe avisos", "Probá con Chrome, o con la app instalada en el teléfono."],
  };
  const [title, text] = copy[status];

  return (
    <section className={cn("transition-opacity", status === "cargando" && "opacity-0")}>
      <ObjectImage name="reloj" className="mx-auto mb-4 h-[clamp(110px,19dvh,170px)] w-full" />
      <h2 className="text-[32px] leading-[1.06] font-semibold tracking-[-0.045em] text-balance">{title}</h2>
      <p className="mt-2.5 text-body text-label-2">{text}</p>
      {status === "apagado" ? (
        <Button size="lg" block className="mt-5" disabled={busy} onClick={() => void run(enableDevice)}>
          {busy ? "Activando…" : "Activar en este teléfono"}
        </Button>
      ) : null}
      {status === "activo" ? (
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="tinted" disabled={busy} onClick={() => void run(testDevice, "Enviado. Tiene que llegarte ahora")}>
            Probar
          </Button>
          <Button
            variant="tinted"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await forgetDevice();
                return deviceStatus();
              })
            }
          >
            Apagar todos
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-2.5">
      <SectionTitle>{title}</SectionTitle>
      {children}
    </section>
  );
}

/** Un aviso con su interruptor. Prendido, muestra abajo lo que se puede ajustar. */
function Reminder({ object, title, note, on, onToggle, children }: { object: string; title: string; note?: string; on: boolean; onToggle: (on: boolean) => void; children?: ReactNode }) {
  return (
    <Card className="grid grid-cols-1 gap-3 !p-3">
      <div className="flex items-center gap-3">
        <Thumb name={object} />
        <div className="min-w-0 flex-1">
          <p className="text-callout font-[560] tracking-[-0.015em]">{title}</p>
          {note ? <p className="text-[14px] leading-[18px] text-label-2">{note}</p> : null}
        </div>
        <Switch
          label={title}
          checked={on}
          onChange={(value) => {
            haptic(4);
            onToggle(value);
          }}
        />
      </div>
      {on && children ? <div className="grid grid-cols-1 gap-2">{children}</div> : null}
    </Card>
  );
}

function TimeRow({ label, value, onChange, disabled, children }: { label: string; value: string; onChange: (value: string) => void; disabled?: boolean; children?: ReactNode }) {
  const id = useId();

  return (
    <div className="flex h-[52px] items-center gap-3 rounded-[16px] bg-fill-4 pr-2.5 pl-4">
      <label htmlFor={id} className={cn("min-w-0 flex-1 text-callout", disabled ? "text-label-3" : "text-label-2")}>
        {label}
      </label>
      {/* Vaciarla en el selector no guarda nada: queda la anterior. */}
      <input
        id={id}
        type="time"
        value={value}
        disabled={disabled}
        onChange={(event) => event.target.value && onChange(event.target.value.slice(0, 5))}
        className="numeric h-9 min-w-[76px] shrink-0 appearance-none max-[360px]:[&::-webkit-calendar-picker-indicator]:hidden rounded-[12px] bg-fill-3 px-3 text-center font-semibold outline-none focus-visible:ring-2 focus-visible:ring-tint disabled:opacity-40"
      />
      {children}
    </div>
  );
}

/** Se guarda al salir del campo, no en cada letra. */
function NameRow({ value, onSave }: { value: string; onSave: (value: string) => void }) {
  const id = useId();
  const [text, setText] = useState(value);

  return (
    <div className="flex h-[52px] items-center gap-3 rounded-[16px] bg-fill-4 px-4">
      <label htmlFor={id} className="shrink-0 text-callout text-label-2">
        Cuál
      </label>
      <input
        id={id}
        value={text}
        maxLength={40}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => text.trim() !== value && onSave(text.trim())}
        className="h-full min-w-0 flex-1 bg-transparent text-right text-callout font-semibold outline-none"
      />
    </div>
  );
}

function Pick({ label, active, onClick, children }: { label: string; active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={() => {
        haptic(4);
        onClick();
      }}
      className={cn("pressable h-[46px] rounded-[14px] text-callout font-semibold", active ? "white-tile" : "bg-fill-4 text-label-2")}
    >
      {children}
    </button>
  );
}
