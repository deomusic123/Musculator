"use client";

import type { Machine } from "@musculator/contracts";
import { findExercise } from "@musculator/domain";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfidenceBadge } from "@/components/ui/confidence";
import { FieldRow, TextAreaRow } from "@/components/ui/controls";
import { IconCheck, IconPlus } from "@/components/ui/icons";
import { ListRow, ListSection } from "@/components/ui/list";
import { Analyzing, usePhotoPicker } from "@/components/ui/photo-button";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import type { MachineResult } from "@/lib/server/ai/training";
import { newId, useTraining } from "@/lib/store/training-store";
import { muscleLabel } from "@/lib/training/metrics";
import { photoToBase64, postJson } from "@/lib/ui/photo";

/** Foto de una maquina: que es, como se regula y que ejercicio sumar. */
export function useMachinePhoto() {
  const toast = useToast();
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<MachineResult | null>(null);

  const picker = usePhotoPicker(async (file) => {
    try {
      const photo = await photoToBase64(file);
      setResult(null);
      setPreview(photo.preview);
      setResult(await postJson<MachineResult>("/api/ai/machine", { image: photo.base64 }));
    } catch (error) {
      setPreview(null);
      toast((error as Error).message, "error");
    }
  });

  return {
    open: picker.open,
    element: (
      <>
        {picker.element}
        <Sheet open={Boolean(preview)} onOpenChange={(open) => !open && setPreview(null)} title={result ? result.name : "Reconociendo la máquina"} size="large">
          {preview && result ? <MachineReview preview={preview} result={result} onDone={() => setPreview(null)} onRetry={picker.open} /> : preview ? <Analyzing preview={preview} text="Mirando la máquina…" /> : null}
        </Sheet>
      </>
    ),
  };
}

function MachineReview({ preview, result, onDone, onRetry }: { preview: string; result: MachineResult; onDone: () => void; onRetry: () => void }) {
  const { addExercise, saveMachine, session } = useTraining();
  const toast = useToast();
  const [name, setName] = useState(result.name);
  const [settings, setSettings] = useState("");
  const [saved, setSaved] = useState(false);
  const inPlan = new Set(session.entries.map((entry) => entry.slug));

  const save = () => {
    saveMachine({ id: newId(), name: name.trim() || result.name, slugs: result.exercises.map((item) => item.slug), settings: settings.trim(), createdAt: new Date().toISOString() });
    setSaved(true);
    toast("Máquina guardada");
  };

  return (
    <div className="grid grid-cols-1 gap-6 pt-1">
      <div className="grid gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={preview} alt="Foto de la máquina" className="max-h-[30dvh] w-full rounded-card object-cover" />
        <div className="flex items-start justify-between gap-3 px-1">
          <div className="min-w-0">
            <p className="text-title2 font-bold">{result.name}</p>
            {result.brand ? <p className="text-subhead text-label-2">{result.brand}</p> : null}
          </div>
          <ConfidenceBadge value={result.confidence} />
        </div>
        <p className="px-1 text-subhead text-label-2">{result.basis}</p>
      </div>

      {result.alternatives.length > 0 ? (
        <ListSection header="También podría ser" footer="Si no es la que ves, sacá otra foto de costado o buscá el ejercicio a mano.">
          {result.alternatives.map((item) => (
            <ListRow key={item.name} title={item.name} subtitle={item.tell} />
          ))}
        </ListSection>
      ) : null}

      {result.caution ? <p className="rounded-group bg-[color-mix(in_srgb,var(--orange)_14%,transparent)] p-4 text-subhead">{result.caution}</p> : null}

      {result.exercises.length > 0 ? (
        <ListSection header="Sumar al plan">
          {result.exercises.map((item) => {
            const exercise = findExercise(item.slug);
            if (!exercise) return null;
            const added = inPlan.has(item.slug);

            return (
              <ListRow
                key={item.slug}
                chevron={false}
                disabled={added}
                onClick={() => {
                  addExercise(item.slug);
                  toast(`${exercise.name} agregado al plan`);
                }}
                title={exercise.name}
                subtitle={`${muscleLabel[exercise.primaryMuscle]} · ${item.reason}`}
                trailing={
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tint-soft text-tint">
                    {added ? <IconCheck size={16} strokeWidth={2.6} /> : <IconPlus size={16} strokeWidth={2.6} />}
                  </span>
                }
              />
            );
          })}
        </ListSection>
      ) : null}

      <Steps title="Cómo regularla" items={result.setup} />
      <Steps title="Cómo hacerlo bien" items={result.technique} />
      <Steps title="Errores frecuentes" items={result.mistakes} />

      <ListSection header="Guardar esta máquina" footer="Anotá tus ajustes, por ejemplo: asiento 4, respaldo 2. Los vas a ver la próxima vez que entrenes.">
        <FieldRow label="Nombre" value={name} maxLength={120} onChange={(event) => setName(event.target.value)} />
        <FieldRow label="Mis ajustes" value={settings} maxLength={300} placeholder="Asiento 4" onChange={(event) => setSettings(event.target.value)} />
      </ListSection>

      <div className="grid grid-cols-2 gap-3 pb-2">
        <Button variant="gray" onClick={onRetry}>
          Otra foto
        </Button>
        <Button onClick={saved ? onDone : save}>{saved ? "Listo" : "Guardar"}</Button>
      </div>
    </div>
  );
}

function Steps({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;

  return (
    <section className="grid gap-1.5">
      <h2 className="px-4 text-footnote uppercase tracking-[0.02em] text-label-2">{title}</h2>
      <ul className="grid gap-2.5 rounded-group bg-grouped-2 p-4 text-body shadow-card">
        {items.map((item) => (
          <li key={item} className="flex gap-3">
            <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-tint" />
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Maquina guardada: ver, cambiar ajustes, sumar al plan o borrar. */
export function MachineEditSheet({ machine, onClose }: { machine: Machine | null; onClose: () => void }) {
  return (
    <Sheet open={Boolean(machine)} onOpenChange={(open) => !open && onClose()} title={machine?.name ?? "Máquina"}>
      {machine ? <MachineEdit key={machine.id} machine={machine} onClose={onClose} /> : null}
    </Sheet>
  );
}

function MachineEdit({ machine, onClose }: { machine: Machine; onClose: () => void }) {
  const { addExercise, saveMachine, removeDoc } = useTraining();
  const toast = useToast();
  const [settings, setSettings] = useState(machine.settings);

  return (
    <div className="grid gap-6 pt-2">
      <ListSection header="Mis ajustes">
        <TextAreaRow label="Asiento 4, respaldo 2" maxLength={300} value={settings} onChange={(event) => setSettings(event.target.value)} />
      </ListSection>
      <ListSection header="Sumar al plan">
        {machine.slugs.map((slug) => (
          <ListRow
            key={slug}
            title={findExercise(slug)?.name ?? slug}
            chevron={false}
            onClick={() => {
              addExercise(slug);
              toast("Agregado al plan");
            }}
            trailing={<IconPlus size={18} strokeWidth={2.4} className="text-tint" />}
          />
        ))}
      </ListSection>
      <div className="grid grid-cols-2 gap-3 pb-2">
        <Button
          variant="destructive"
          onClick={() => {
            removeDoc("machine", machine.id);
            onClose();
          }}
        >
          Borrar
        </Button>
        <Button
          onClick={() => {
            saveMachine({ ...machine, settings: settings.trim() });
            onClose();
          }}
        >
          Guardar
        </Button>
      </div>
    </div>
  );
}
