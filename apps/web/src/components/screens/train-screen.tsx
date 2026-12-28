"use client";

import type { TrainingExerciseCatalogItem, TrainingProtocolBlueprint, TrainingTemplateBlueprint } from "@musculator/contracts";
import { createEntryFromCatalog, trainingExerciseCatalog, trainingProtocols, trainingTemplates } from "@musculator/domain";
import { useState } from "react";
import { AnatomyMap } from "@/components/charts/anatomy-map";
import { MeterBar } from "@/components/charts/body-charts";
import { Screen } from "@/components/shell/screen";
import { ExerciseEditorSheet } from "@/components/sheets/exercise-editor";
import { CategoryChips, ExercisePickerSheet, useExerciseSearch } from "@/components/sheets/exercise-picker";
import { IntakeSheet } from "@/components/sheets/intake-sheet";
import { StartWorkoutButton } from "@/components/sheets/start-workout";
import { Button, IconButton } from "@/components/ui/button";
import { FieldRow, SearchField, SegmentedControl } from "@/components/ui/controls";
import { IconBook, IconCheck, IconLayers, IconPlus, IconText } from "@/components/ui/icons";
import { Card, ListRow, ListSection, RowIcon, SectionTitle } from "@/components/ui/list";
import { ActionSheet, Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { useTraining } from "@/lib/store/training-store";
import {
  describeSets,
  entryVolume,
  formatNumber,
  formatVolume,
  movementLabel,
  muscleLabel,
  muscleToneCopy,
  resistanceLabel,
  sessionKindLabel,
  stimulusLabel,
  weekTypeCopy,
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
  const { session, totals, analysis, patchSession, logSession, isSaving, live } = useTraining();
  const [editing, setEditing] = useState<number | null>(null);
  const [confirmLog, setConfirmLog] = useState(false);
  const [intakeOpen, setIntakeOpen] = useState(false);
  const totalSets = Math.max(analysis.summary.totalSets, 1);
  const muscles = [...analysis.muscleLoad].sort((left, right) => right.fatigueIndex - left.fatigueIndex);

  return (
    <>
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
        footer={`${totals.sets} series · ${formatVolume(totals.volume)} de volumen · ${analysis.summary.compoundSets} series compuestas`}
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
            value={formatVolume(entryVolume(entry.sets))}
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
          <Button variant="gray" icon={<IconCheck size={18} strokeWidth={2.4} />} disabled={isSaving || Boolean(live)} onClick={() => setConfirmLog(true)}>
            Ya lo hice
          </Button>
          <Button variant="gray" icon={<IconText size={18} strokeWidth={2.2} />} onClick={() => setIntakeOpen(true)}>
            Por texto
          </Button>
        </div>
      </div>

      <section className="grid gap-2">
        <SectionTitle>Impacto del plan</SectionTitle>
        <Card className="grid gap-4">
          <AnatomyMap muscles={analysis.muscleLoad} />
        </Card>
      </section>

      <ListSection header="Carga por músculo" footer="Horas estimadas hasta poder volver a cargar fuerte cada grupo.">
        {muscles.map((muscle) => (
          <ListRow
            key={muscle.muscle}
            leading={<span className="ml-2 h-2.5 w-2.5 rounded-full" style={{ background: muscleToneCopy[muscle.tone].color }} />}
            title={muscleLabel[muscle.muscle]}
            subtitle={`${muscle.totalSets} series · RPE ${formatNumber(muscle.averageRpe)} · ${muscleToneCopy[muscle.tone].label}`}
            value={`${muscle.recoveryTimeHours} h`}
          />
        ))}
      </ListSection>

      <ListSection header="Balance de estímulos">
        {analysis.stimulusBalance.map((slice) => (
          <div key={slice.stimulusVector} className="group-row flex">
            <div className="row-body ml-4 grid flex-1 gap-2 py-3 pr-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-body">{stimulusLabel[slice.stimulusVector]}</span>
                <span className="text-subhead text-label-2 tabular-nums">
                  {slice.totalSets} series · {Math.round((slice.totalSets / totalSets) * 100)}%
                </span>
              </div>
              <MeterBar value={slice.totalSets / totalSets} />
            </div>
          </div>
        ))}
      </ListSection>

      <ExerciseEditorSheet entryIndex={editing} onClose={() => setEditing(null)} />
      <IntakeSheet open={intakeOpen} onOpenChange={setIntakeOpen} />
      <ActionSheet
        open={confirmLog}
        onOpenChange={setConfirmLog}
        title="Registrar entrenamiento"
        message="Se guarda el plan completo en el historial como realizado hoy."
        actions={[{ label: "Registrar", bold: true, onSelect: () => void logSession() }]}
      />
    </>
  );
}

/* -------------------------------------------------------------- Routines */

function RoutinesView({ onUsed }: { onUsed: () => void }) {
  const [template, setTemplate] = useState<TrainingTemplateBlueprint | null>(null);
  const [protocol, setProtocol] = useState<TrainingProtocolBlueprint | null>(null);

  return (
    <>
      <section className="grid gap-2">
        <SectionTitle>Rutinas</SectionTitle>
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
                  {sessionKindLabel[item.sessionKind]} · {item.entries.length} ejercicios
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <ListSection header="Protocolos" footer="Mesociclos que ordenan rutinas semana a semana.">
        {trainingProtocols.map((item) => (
          <ListRow
            key={item.id}
            onClick={() => setProtocol(item)}
            leading={
              <RowIcon color="var(--indigo)">
                <IconBook size={17} strokeWidth={2} />
              </RowIcon>
            }
            title={item.name}
            subtitle={`${item.durationWeeks} semanas · ${item.goal ?? item.description}`}
          />
        ))}
      </ListSection>

      <TemplateSheet template={template} onClose={() => setTemplate(null)} onUsed={onUsed} />
      <ProtocolSheet protocol={protocol} onClose={() => setProtocol(null)} />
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

function ProtocolSheet({ protocol, onClose }: { protocol: TrainingProtocolBlueprint | null; onClose: () => void }) {
  const dayNames = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

  return (
    <Sheet open={Boolean(protocol)} onOpenChange={(open) => !open && onClose()} title={protocol?.name ?? "Protocolo"} size="large">
      {protocol ? (
        <div className="grid gap-6 pt-2">
          <p className="px-1 text-center text-subhead text-label-2">{protocol.description}</p>
          <ol className="relative grid gap-3 pl-6">
            <span className="absolute top-2 bottom-2 left-[9px] w-0.5 rounded-full bg-separator" aria-hidden />
            {protocol.weeks.map((week) => {
              const copy = weekTypeCopy[week.weekType];

              return (
                <li key={week.weekNumber} className="relative">
                  <span
                    className="absolute top-4 -left-6 h-[18px] w-[18px] rounded-full border-[3px] border-grouped"
                    style={{ background: copy.color }}
                    aria-hidden
                  />
                  <div className="rounded-group bg-grouped-2 p-4 shadow-card">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-headline font-semibold">
                        Semana {week.weekNumber} · {week.label}
                      </p>
                      <span
                        className="rounded-full px-2 py-0.5 text-caption1 font-semibold"
                        style={{ color: copy.color, background: `color-mix(in srgb, ${copy.color} 14%, transparent)` }}
                      >
                        {copy.label}
                      </span>
                    </div>
                    <p className="mt-1 text-footnote text-label-2 tabular-nums">
                      Carga {Math.round(week.loadFactor * 100)}% · RPE {week.rpeOffset > 0 ? "+" : ""}
                      {formatNumber(week.rpeOffset)}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {week.templates.map((slot) => (
                        <span key={`${slot.templateId}-${slot.dayOffset}`} className="rounded-[8px] bg-fill-4 px-2 py-1 text-footnote">
                          <span className="font-semibold">{dayNames[slot.dayOffset]}</span>{" "}
                          {trainingTemplates.find((item) => item.id === slot.templateId)?.name ?? slot.templateId}
                        </span>
                      ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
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
              subtitle={`${movementLabel[exercise.movementPattern]} · ${exercise.equipment}`}
              value={`${exercise.recoveryTimeHours} h`}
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
          <ListSection header="Músculos">
            <ListRow title="Primario" value={muscleLabel[exercise.primaryMuscle]} />
            <ListRow
              title="Secundarios"
              value={exercise.secondaryMuscles.map((slug) => muscleLabel[slug]).join(", ") || "—"}
            />
          </ListSection>
          <ListSection header="Biomecánica">
            <ListRow title="Patrón" value={movementLabel[exercise.movementPattern]} />
            <ListRow title="Estímulo" value={stimulusLabel[exercise.stimulusVector]} />
            <ListRow title="Resistencia" value={resistanceLabel[exercise.resistanceProfile]} />
            <ListRow title="Tipo" value={exercise.isCompound ? "Compuesto" : "Aislamiento"} />
            <ListRow title="Equipo" value={exercise.equipment} />
          </ListSection>
          <ListSection header="Costo" footer="El costo neural indica cuánto fatiga al sistema nervioso central (1–10).">
            <div className="group-row flex">
              <div className="row-body ml-4 grid flex-1 gap-2 py-3 pr-4">
                <div className="flex justify-between">
                  <span className="text-body">Costo neural</span>
                  <span className="text-body text-label-2 tabular-nums">{formatNumber(exercise.cnsTaxMultiplier)} / 10</span>
                </div>
                <MeterBar
                  value={exercise.cnsTaxMultiplier / 10}
                  color={exercise.cnsTaxMultiplier >= 7 ? "var(--red)" : exercise.cnsTaxMultiplier >= 5 ? "var(--orange)" : "var(--green)"}
                />
              </div>
            </div>
            <ListRow title="Recuperación" value={`${exercise.recoveryTimeHours} h`} />
          </ListSection>
        </div>
      ) : null}
    </Sheet>
  );
}
