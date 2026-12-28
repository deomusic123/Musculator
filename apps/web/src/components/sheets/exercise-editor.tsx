"use client";

import { weightStep } from "@musculator/domain";
import { useState } from "react";
import { SetEditor } from "@/components/training/set-editor";
import { Button } from "@/components/ui/button";
import { IconPlus, IconTrash } from "@/components/ui/icons";
import { ListRow, ListSection } from "@/components/ui/list";
import { ActionSheet, Sheet, SheetTextButton } from "@/components/ui/sheet";
import { useTraining } from "@/lib/store/training-store";
import { entryVolume, formatVolume, muscleLabel } from "@/lib/training/metrics";

/** Edit the sets of one exercise in the workout draft. */
export function ExerciseEditorSheet({
  entryIndex,
  onClose,
}: {
  entryIndex: number | null;
  onClose: () => void;
}) {
  const { session, addSet, removeSet, removeEntry, moveEntry, suggestionFor } = useTraining();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const entry = entryIndex !== null ? session.entries[entryIndex] : undefined;
  const open = entryIndex !== null && Boolean(entry);

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => !next && onClose()}
        title={entry?.name ?? "Ejercicio"}
        size="large"
        trailing={
          <SheetTextButton bold onClick={onClose}>
            Listo
          </SheetTextButton>
        }
      >
        {entry && entryIndex !== null ? (
          <div className="grid gap-6 pt-1">
            <div className="flex flex-wrap justify-center gap-2 text-footnote">
              {[muscleLabel[entry.primaryMuscle], entry.equipment].map(
                (tag) => (
                  <span key={tag} className="rounded-full bg-fill-3 px-2.5 py-1 font-medium text-label-2">
                    {tag}
                  </span>
                ),
              )}
            </div>

            <p className="rounded-group bg-tint-soft p-4 text-subhead">{suggestionFor(entry.slug).reason}</p>

            <section className="grid gap-1.5">
              <div className="flex items-end justify-between px-4">
                <h2 className="text-footnote uppercase text-label-2">Series</h2>
                <span className="text-footnote text-label-2 tabular-nums">{formatVolume(entryVolume(entry.sets))}</span>
              </div>
              <div className="grid gap-2">
                {entry.sets.map((set, setIndex) => (
                  <div key={setIndex} className="rounded-group bg-grouped-2 p-3 pb-4 shadow-card">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <span className="numeric flex h-6 w-6 items-center justify-center rounded-full bg-tint-soft text-footnote font-bold text-tint">
                          {setIndex + 1}
                        </span>
                        <span className="text-subhead font-semibold">Serie {setIndex + 1}</span>
                      </span>
                      <button
                        type="button"
                        aria-label={`Eliminar serie ${setIndex + 1}`}
                        disabled={entry.sets.length <= 1}
                        onClick={() => removeSet(entryIndex, setIndex)}
                        className="pressable flex h-8 w-8 items-center justify-center rounded-full text-ios-red disabled:text-label-4"
                      >
                        <IconTrash size={18} />
                      </button>
                    </div>
                    <SetEditor entryIndex={entryIndex} setIndex={setIndex} set={set} weightStep={weightStep(entry.slug)} />
                  </div>
                ))}
              </div>
              <Button variant="tinted" block icon={<IconPlus size={18} strokeWidth={2.4} />} onClick={() => addSet(entryIndex)}>
                Agregar serie
              </Button>
            </section>

            <ListSection>
              <ListRow
                title="Mover arriba"
                chevron={false}
                disabled={entryIndex === 0}
                onClick={() => moveEntry(entryIndex, -1)}
              />
              <ListRow
                title="Mover abajo"
                chevron={false}
                disabled={entryIndex === session.entries.length - 1}
                onClick={() => moveEntry(entryIndex, 1)}
              />
            </ListSection>

            <ListSection
              footer={session.entries.length <= 1 ? "Un entrenamiento necesita al menos un ejercicio." : undefined}
            >
              <ListRow
                title="Quitar ejercicio"
                destructive
                chevron={false}
                disabled={session.entries.length <= 1}
                onClick={() => setConfirmDelete(true)}
              />
            </ListSection>
          </div>
        ) : null}
      </Sheet>

      <ActionSheet
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        message={entry ? `¿Quitar ${entry.name} del entrenamiento?` : undefined}
        actions={[
          {
            label: "Quitar ejercicio",
            destructive: true,
            onSelect: () => {
              if (entryIndex !== null) {
                onClose();
                removeEntry(entryIndex);
              }
            },
          },
        ]}
      />
    </>
  );
}
