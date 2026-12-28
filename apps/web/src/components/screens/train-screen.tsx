"use client";

import type { Machine, Routine, TrainingExerciseCatalogItem, TrainingTemplateBlueprint } from "@musculator/contracts";
import { createEntryFromCatalog, findExercise, isTimed, trainingExerciseCatalog, trainingTemplates } from "@musculator/domain";
import { useState } from "react";
import { AnatomyMap } from "@/components/charts/anatomy-map";
import { Screen } from "@/components/shell/screen";
import { ExerciseEditorSheet } from "@/components/sheets/exercise-editor";
import { CategoryChips, ExercisePickerSheet, useExerciseSearch } from "@/components/sheets/exercise-picker";
import { LogSheet } from "@/components/sheets/log-sheet";
import { MachineEditSheet, useMachinePhoto } from "@/components/sheets/machine-sheet";
import { PlanAiSheet } from "@/components/sheets/plan-ai-sheet";
import { StartWorkoutButton } from "@/components/sheets/start-workout";
import { ExerciseProgress } from "@/components/training/exercise-progress";
import { Button, IconButton } from "@/components/ui/button";
import { FieldRow, SearchField, SegmentedControl } from "@/components/ui/controls";
import { IconCamera, IconCheck, IconDumbbell, IconLayers, IconList, IconPlus, IconSparkles } from "@/components/ui/icons";
import { Card, ListRow, ListSection, RowIcon, SectionTitle } from "@/components/ui/list";
import { ActionSheet, Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { newId, useTraining } from "@/lib/store/training-store";
import {
  describeSets,
  entryVolume,
  formatVolume,
  movementLabel,
  muscleLabel,
  sessionKindLabel,
} from "@/lib/training/metrics";

type Segment = "plan" | "routines" | "exercises";

const templateGradient: Record<string, string> = {
  strength: "linear-gradient(135deg, #34c759 0%, #0a8f5a 100%)",
  conditioning: "linear-gradient(135deg, #ff9f0a 0%, #ff375f 100%)",
  hybrid: "linear-gradient(135deg, #64d2ff 0%, #5e5ce6 100%)",
};

export function TrainScreen() {
  const [segment, setSegment] = useState<Segment>("plan");
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <Screen
      title="Entrenar"
      actions={
        <IconButton label="Agregar ejercicio" tone="tint" onClick={() => setPickerOpen(true)}>
          <IconPlus size={18} strokeWidth={2.6} />
        </IconButton>
      }
      accessory={
        <SegmentedControl<Segment>
          value={segment}
          onChange={setSegment}
          options={[
            { value: "plan", label: "Plan" },
            { value: "routines", label: "Rutinas" },
            { value: "exercises", label: "Ejercicios" },
          ]}
        />
      }
    >
      {segment === "plan" ? <PlanView onAddExercise={() => setPickerOpen(true)} /> : null}
      {segment === "routines" ? <RoutinesView onUsed={() => setSegment("plan")} /> : null}
      {segment === "exercises" ? <ExercisesView /> : null}

      <ExercisePickerSheet open={pickerOpen} onOpenChange={setPickerOpen} />
    </Screen>
  );
}

/* ------------------------------------------------------------------ Plan */

function PlanView({ onAddExercise }: { onAddExercise: () => void }) {
  const { session, totals, analysis, data, patchSession, saveRoutine, live } = useTraining();
  const toast = useToast();
  const machine = useMachinePhoto();
  const [editing, setEditing] = useState<number | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const keepRoutine = () => {
    const name = session.title.trim() || "Mi rutina";
    const previous = data.routines.find((item) => item.name.toLowerCase() === name.toLowerCase());
    saveRoutine({
      id: previous?.id ?? newId(),
      name,
      createdAt: previous?.createdAt ?? new Date().toISOString(),
      entries: session.entries.slice(0, 20).map((entry) => ({
        slug: entry.slug,
        sets: Math.min(entry.sets.length, 12),
        reps: Math.min(Math.max(Math.round((isTimed(entry.slug) ? entry.sets[0]?.durationMinutes : entry.sets[0]?.reps) ?? 10), 1), 100),
      })),
    });
    toast(previous ? `Rutina “${name}” actualizada` : `Rutina “${name}” guardada`);
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Button size="lg" variant="tinted" icon={<IconSparkles size={19} />} disabled={Boolean(live)} onClick={() => setAiOpen(true)}>
          Armar con IA
        </Button>
        <Button size="lg" variant="tinted" icon={<IconCamera size={20} />} onClick={machine.open}>
          Foto máquina
        </Button>
      </div>

      <ListSection header="Sesión">
        <FieldRow
          label="Nombre"
          value={session.title}
          maxLength={80}
          onChange={(event) => patchSession({ title: event.target.value })}
          onBlur={(event) => {
            if (event.target.value.trim().length < 2) patchSession({ title: "Entrenamiento" });
          }}
        />
      </ListSection>

      <ListSection
        header="Ejercicios"
        footer={`${totals.sets} series${totals.volume > 0 ? ` · ${formatVolume(totals.volume)} en total` : ""}. Los pesos salen de tu última vez.`}
      >
        {session.entries.map((entry, index) => (
          <ListRow
            key={`${entry.slug}-${index}`}
            onClick={() => setEditing(index)}
            leading={
              <span className="numeric flex h-[30px] w-[30px] items-center justify-center rounded-full bg-fill-3 text-subhead font-bold text-label-2">
                {index + 1}
              </span>
            }
            title={entry.name}
            subtitle={describeSets(entry.sets)}
            value={entryVolume(entry.sets) > 0 ? formatVolume(entryVolume(entry.sets)) : undefined}
          />
        ))}
        <ListRow
          onClick={onAddExercise}
          chevron={false}
          leading={
            <RowIcon color="var(--tint)">
              <IconPlus size={18} strokeWidth={2.4} />
            </RowIcon>
          }
          title={<span className="text-tint">Agregar ejercicio</span>}
        />
      </ListSection>

      <div className="grid gap-3">
        <StartWorkoutButton />
        <div className="grid grid-cols-2 gap-3">
          <Button variant="gray" icon={<IconCheck size={18} strokeWidth={2.4} />} disabled={Boolean(live)} onClick={() => setLogOpen(true)}>
            Cargar hecho
          </Button>
          <Button variant="gray" icon={<IconList size={18} strokeWidth={2.2} />} onClick={keepRoutine}>
            Guardar rutina
          </Button>
        </div>
      </div>

      <section className="grid gap-2">
        <SectionTitle>Impacto del plan</SectionTitle>
        <Card className="grid gap-4">
          <AnatomyMap muscles={analysis.muscleLoad} />
        </Card>
      </section>

      <ExerciseEditorSheet entryIndex={editing} onClose={() => setEditing(null)} />
      <LogSheet open={logOpen} onOpenChange={setLogOpen} />
      <PlanAiSheet open={aiOpen} onOpenChange={setAiOpen} onUsed={() => window.scrollTo({ top: 0 })} />
      {machine.element}
    </>
  );
}

/* -------------------------------------------------------------- Routines */

function RoutinesView({ onUsed }: { onUsed: () => void }) {
  const { data } = useTraining();
  const [template, setTemplate] = useState<TrainingTemplateBlueprint | null>(null);
  const [routine, setRoutine] = useState<Routine | null>(null);
  const [machine, setMachine] = useState<Machine | null>(null);

  return (
    <>
      <ListSection header="Mis rutinas" footer={data.routines.length === 0 ? "Armá un plan y tocá “Guardar rutina” para tenerlo siempre a mano." : undefined}>
        {data.routines.length === 0 ? <ListRow title="Todavía no guardaste ninguna" disabled /> : null}
        {data.routines.map((item) => (
          <ListRow
            key={item.id}
            onClick={() => setRoutine(item)}
            leading={
              <RowIcon color="var(--tint)">
                <IconList size={17} strokeWidth={2} />
              </RowIcon>
            }
            title={item.name}
            subtitle={`${item.entries.length} {item.entries.length === 1 ? "ejercicio" : "ejercicios"} · ${item.entries.reduce((sum, entry) => sum + entry.sets, 0)} series`}
          />
        ))}
      </ListSection>

      {data.machines.length > 0 ? (
        <ListSection header="Máquinas de mi gimnasio">
          {data.machines.map((item) => (
            <ListRow
              key={item.id}
              onClick={() => setMachine(item)}
              leading={
                <RowIcon color="var(--indigo)">
                  <IconDumbbell size={17} strokeWidth={2} />
                </RowIcon>
              }
              title={item.name}
              subtitle={item.settings || "Sin ajustes anotados"}
            />
          ))}
        </ListSection>
      ) : null}

      <section className="grid gap-2">
        <SectionTitle>Para empezar</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          {trainingTemplates.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTemplate(item)}
              className="pressable flex min-h-[132px] flex-col justify-between rounded-card p-4 text-left text-white shadow-card"
              style={{ background: templateGradient[item.sessionKind] }}
            >
              <IconLayers size={22} />
              <span>
                <span className="block text-headline font-bold">{item.name}</span>
                <span className="block text-footnote text-white/80">
                  {sessionKindLabel[item.sessionKind]} · {item.entries.length} {item.entries.length === 1 ? "ejercicio" : "ejercicios"}
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>


      <TemplateSheet template={template} onClose={() => setTemplate(null)} onUsed={onUsed} />
      <RoutineSheet routine={routine} onClose={() => setRoutine(null)} onUsed={onUsed} />
      <MachineEditSheet machine={machine} onClose={() => setMachine(null)} />
    </>
  );
}

function TemplateSheet({
  template,
  onClose,
  onUsed,
}: {
  template: TrainingTemplateBlueprint | null;
  onClose: () => void;
  onUsed: () => void;
}) {
  const { applyTemplate, live } = useTraining();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);

  const use = () => {
    if (!template) return;

    applyTemplate(template.id);
    toast(`Plan: ${template.name}`);
    onClose();
    onUsed();
  };

  return (
    <>
      <Sheet
        open={Boolean(template)}
        onOpenChange={(open) => !open && onClose()}
        title={template?.name ?? "Rutina"}
        footer={
          <Button size="lg" block disabled={Boolean(live)} onClick={() => setConfirm(true)}>
            {live ? "Terminá el entrenamiento en curso" : "Usar esta rutina"}
          </Button>
        }
      >
        {template ? (
          <div className="grid gap-6 pt-2">
            <p className="px-1 text-center text-subhead text-label-2">{template.description}</p>
            <ListSection header={`${sessionKindLabel[template.sessionKind]} · ${template.goal ?? ""}`}>
              {template.entries.map((entry) => {
                const exercise = trainingExerciseCatalog.find((item) => item.slug === entry.exerciseSlug);
                const sets = entry.exerciseSlug ? createEntryFromCatalog(entry.exerciseSlug).sets : [];

                return (
                  <ListRow
                    key={`${entry.exerciseSlug}-${entry.sequenceIndex}`}
                    leading={
                      <span className="numeric flex h-[30px] w-[30px] items-center justify-center rounded-full bg-fill-3 text-subhead font-bold text-label-2">
                        {entry.sequenceIndex + 1}
                      </span>
                    }
                    title={exercise?.name ?? entry.exerciseSlug}
                    subtitle={entry.notes ?? describeSets(sets)}
                    value={describeSets(sets).split(" · ")[0]}
                  />
                );
              })}
            </ListSection>
          </div>
        ) : null}
      </Sheet>
      <ActionSheet
        open={confirm}
        onOpenChange={setConfirm}
        message="Reemplaza los ejercicios del plan actual."
        actions={[{ label: "Usar rutina", bold: true, onSelect: use }]}
      />
    </>
  );
}

function RoutineSheet({ routine, onClose, onUsed }: { routine: Routine | null; onClose: () => void; onUsed: () => void }) {
  const { loadPlan, removeDoc, live } = useTraining();

  return (
    <Sheet
      open={Boolean(routine)}
      onOpenChange={(open) => !open && onClose()}
      title={routine?.name ?? "Rutina"}
      footer={
        <div className="grid grid-cols-[auto_1fr] gap-3">
          <Button
            size="lg"
            variant="destructive"
            onClick={() => {
              if (routine) removeDoc("routine", routine.id);
              onClose();
            }}
          >
            Borrar
          </Button>
          <Button
            size="lg"
            disabled={Boolean(live)}
            onClick={() => {
              if (!routine) return;
              loadPlan(routine.name, routine.entries);
              onClose();
              onUsed();
            }}
          >
            {live ? "Terminá el actual" : "Usar esta rutina"}
          </Button>
        </div>
      }
    >
      <ListSection className="pt-2" footer="Al usarla, los pesos se cargan según tu última vez.">
        {routine?.entries.map((entry, index) => (
          <ListRow key={`${entry.slug}-${index}`} title={findExercise(entry.slug)?.name ?? entry.slug} value={`${entry.sets} × ${entry.reps}${isTimed(entry.slug) ? " min" : ""}`} />
        ))}
      </ListSection>
    </Sheet>
  );
}

/* ------------------------------------------------------------- Exercises */

function ExercisesView() {
  const { query, setQuery, category, setCategory, groups } = useExerciseSearch();
  const [selected, setSelected] = useState<TrainingExerciseCatalogItem | null>(null);

  return (
    <>
      <div className="grid gap-3">
        <SearchField value={query} onChange={setQuery} placeholder="Ejercicio, músculo o equipo" />
        <CategoryChips value={category} onChange={setCategory} />
      </div>

      {groups.map((group) => (
        <ListSection key={group.name} header={group.name}>
          {group.items.map((exercise) => (
            <ListRow
              key={exercise.slug}
              onClick={() => setSelected(exercise)}
              title={exercise.name}
              subtitle={`${muscleLabel[exercise.primaryMuscle]} · ${exercise.equipment}`}
            />
          ))}
        </ListSection>
      ))}
      {groups.length === 0 ? <p className="py-12 text-center text-subhead text-label-2">Sin resultados para “{query}”.</p> : null}

      <ExerciseDetailSheet exercise={selected} onClose={() => setSelected(null)} />
    </>
  );
}


function ExerciseDetailSheet({ exercise, onClose }: { exercise: TrainingExerciseCatalogItem | null; onClose: () => void }) {
  const { addExercise } = useTraining();
  const toast = useToast();

  return (
    <Sheet
      open={Boolean(exercise)}
      onOpenChange={(open) => !open && onClose()}
      title={exercise?.name ?? "Ejercicio"}
      size="large"
      footer={
        <Button
          size="lg"
          block
          icon={<IconPlus size={18} strokeWidth={2.4} />}
          onClick={() => {
            if (!exercise) return;
            addExercise(exercise.slug);
            toast(`${exercise.name} agregado al plan`);
            onClose();
          }}
        >
          Agregar al plan
        </Button>
      }
    >
      {exercise ? (
        <div className="grid gap-6 pt-2">
          <ExerciseProgress slug={exercise.slug} />
          <ListSection header="Músculos">
            <ListRow title="Primario" value={muscleLabel[exercise.primaryMuscle]} />
            <ListRow
              title="Secundarios"
              value={exercise.secondaryMuscles.map((slug) => muscleLabel[slug]).join(", ") || "—"}
            />
          </ListSection>
          <ListSection header="Movimiento">
            <ListRow title="Patrón" value={movementLabel[exercise.movementPattern]} />
            <ListRow title="Tipo" value={exercise.isCompound ? "Compuesto" : "Aislamiento"} />
            <ListRow title="Equipo" value={exercise.equipment} />
          </ListSection>
        </div>
      ) : null}
    </Sheet>
  );
}
