"use client";

import { findExercise } from "@musculator/domain";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldRow, SegmentedControl, TextAreaRow } from "@/components/ui/controls";
import { ListRow, ListSection } from "@/components/ui/list";
import { Thumb } from "@/components/ui/object";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import type { TextResult } from "@/lib/server/ai/training";
import { newId, useTraining } from "@/lib/store/training-store";
import { describeSets, formatKg, formatNumber } from "@/lib/training/metrics";
import { gearFor } from "@/lib/ui/objects";
import { postJson } from "@/lib/ui/photo";

const pad = (value: number) => String(value).padStart(2, "0");
/** Formato que entiende el selector de fecha y hora del telefono, en hora local. */
const localStamp = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** Cargar un entreno ya hecho, de hoy o de otro dia: el plan tal cual o contado con palabras. */
export function LogSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Cargar entrenamiento" size="large">
      {open ? <LogForm onDone={() => onOpenChange(false)} /> : null}
    </Sheet>
  );
}

function LogForm({ onDone }: { onDone: () => void }) {
  const { session, logSession, saveWorkout } = useTraining();
  const toast = useToast();
  const [mode, setMode] = useState<"text" | "plan">("text");
  const [when, setWhen] = useState(() => localStamp(new Date()));
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [parsed, setParsed] = useState<TextResult | null>(null);

  const date = () => {
    const value = new Date(when);
    if (Number.isNaN(value.getTime()) || value.getTime() > Date.now() + 60_000) {
      toast("Elegí una fecha que ya pasó", "error");
      return null;
    }
    return value;
  };
  const announce = (records: number) => {
    toast(records > 0 ? `Guardado, con ${records} ${records === 1 ? "récord" : "récords"}` : "Entrenamiento guardado");
    onDone();
  };

  const read = async () => {
    setBusy(true);
    try {
      setParsed(await postJson<TextResult>("/api/ai/text", { text }));
    } catch (error) {
      toast((error as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const savePlan = () => {
    const at = date();
    if (at) announce(logSession(at).length);
  };
  const saveParsed = () => {
    const at = date();
    if (at && parsed) announce(saveWorkout({ id: newId(), title: parsed.title, startedAt: at.toISOString(), entries: parsed.entries }).length);
  };

  return (
    <div className="grid gap-6 pt-1">
      <SegmentedControl<"text" | "plan">
        value={mode}
        onChange={setMode}
        options={[
          { value: "text", label: "Contarlo con palabras" },
          { value: "plan", label: "Usar el plan actual" },
        ]}
      />
      <ListSection>
        <FieldRow label="Cuándo" type="datetime-local" value={when} max={localStamp(new Date())} onChange={(event) => setWhen(event.target.value)} />
      </ListSection>

      {mode === "plan" ? (
        <>
          <ListSection header={session.title}>
            {session.entries.map((entry, index) => (
              <ListRow key={`${entry.slug}-${index}`} leading={<Thumb name={gearFor(entry.slug)} />} title={entry.name} subtitle={describeSets(entry.sets)} />
            ))}
          </ListSection>
          <Button size="lg" block onClick={savePlan}>
            Guardar como hecho
          </Button>
        </>
      ) : parsed ? (
        <>
          <ListSection header={parsed.title} footer="Revisá que esté bien antes de guardar.">
            {parsed.entries.map((entry, index) => (
              <ListRow
                key={index}
                leading={<Thumb name={gearFor(entry.slug)} />}
                title={findExercise(entry.slug)?.name ?? entry.name}
                subtitle={entry.sets.map((set) => (set.durationMinutes ? `${formatNumber(set.durationMinutes)} min` : `${set.reps ?? "?"} × ${set.weightKg !== undefined ? `${formatKg(set.weightKg)} kg` : "sin peso"}`)).join(", ")}
              />
            ))}
          </ListSection>
          {parsed.unknown.length > 0 ? (
            <p className="rounded-group bg-[color-mix(in_srgb,var(--orange)_14%,transparent)] p-4 text-subhead">No encontré en el catálogo: {parsed.unknown.join(", ")}. Eso no se guarda.</p>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <Button size="lg" variant="gray" onClick={() => setParsed(null)}>
              Corregir texto
            </Button>
            <Button size="lg" disabled={parsed.entries.length === 0} onClick={saveParsed}>
              Guardar
            </Button>
          </div>
        </>
      ) : (
        <>
          <ListSection footer="Escribí o dictá con el micrófono del teclado. La IA lo pasa a series y vos lo revisás.">
            <TextAreaRow label="Press banca 4x8 con 70, la última al fallo. Remo con barra 3x10 con 60…" className="min-h-[150px]" maxLength={4000} value={text} onChange={(event) => setText(event.target.value)} />
          </ListSection>
          <Button size="lg" block disabled={busy || text.trim().length < 4} onClick={() => void read()}>
            {busy ? "Leyendo…" : "Pasar a series"}
          </Button>
        </>
      )}
    </div>
  );
}
