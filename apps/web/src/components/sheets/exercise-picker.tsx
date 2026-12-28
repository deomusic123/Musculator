"use client";

import { trainingExerciseCatalog } from "@musculator/domain";
import { useMemo, useState } from "react";
import { SearchField } from "@/components/ui/controls";
import { IconPlus } from "@/components/ui/icons";
import { ListRow, ListSection } from "@/components/ui/list";
import { Thumb } from "@/components/ui/object";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { useTraining } from "@/lib/store/training-store";
import { muscleLabel } from "@/lib/training/metrics";
import { cn, haptic } from "@/lib/ui/cn";
import { gearFor } from "@/lib/ui/objects";

export const exerciseCategories = Array.from(new Set(trainingExerciseCatalog.map((exercise) => exercise.category)));

const plain = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

export function useExerciseSearch() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);

  const groups = useMemo(() => {
    const normalized = plain(query.trim());
    const matches = trainingExerciseCatalog.filter((exercise) => {
      if (category && exercise.category !== category) return false;
      if (!normalized) return true;

      return [exercise.name, muscleLabel[exercise.primaryMuscle], exercise.equipment, exercise.category].some((value) =>
        plain(value).includes(normalized),
      );
    });

    return exerciseCategories
      .map((name) => ({ name, items: matches.filter((exercise) => exercise.category === name) }))
      .filter((group) => group.items.length > 0);
  }, [category, query]);

  return { query, setQuery, category, setCategory, groups };
}

export function CategoryChips({ value, onChange }: { value: string | null; onChange: (value: string | null) => void }) {
  return (
    <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
      {[null, ...exerciseCategories].map((name) => {
        const active = value === name;

        return (
          <button
            key={name ?? "all"}
            type="button"
            onClick={() => onChange(name)}
            className={cn(
              "pressable h-10 shrink-0 rounded-full px-4 text-subhead font-[560]",
              active ? "white-tile" : "bg-fill-3 text-label",
            )}
          >
            {name ?? "Todos"}
          </button>
        );
      })}
    </div>
  );
}

/** Searchable catalog that appends the tapped exercise to the current workout. */
export function ExercisePickerSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { addExercise } = useTraining();
  const toast = useToast();
  const { query, setQuery, category, setCategory, groups } = useExerciseSearch();

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Agregar ejercicio" size="large">
      <div className="sticky top-0 z-10 -mx-5 grid gap-3 bg-[#20262c] px-5 pt-1 pb-3">
        <SearchField value={query} onChange={setQuery} placeholder="Ejercicio, músculo o equipo" />
        <CategoryChips value={category} onChange={setCategory} />
      </div>

      <div className="grid gap-6 pt-1">
        {groups.map((group) => (
          <ListSection key={group.name} header={group.name}>
            {group.items.map((exercise) => (
              <ListRow
                key={exercise.slug}
                chevron={false}
                onClick={() => {
                  haptic(10);
                  addExercise(exercise.slug);
                  toast(`${exercise.name} agregado`);
                  onOpenChange(false);
                  setQuery("");
                }}
                leading={<Thumb name={gearFor(exercise.slug)} />}
                title={exercise.name}
                subtitle={`${muscleLabel[exercise.primaryMuscle]} · ${exercise.equipment}`}
                trailing={
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-fill-3 shadow-card">
                    <IconPlus size={16} strokeWidth={2.6} />
                  </span>
                }
              />
            ))}
          </ListSection>
        ))}
        {groups.length === 0 ? (
          <p className="py-16 text-center text-subhead text-label-2">Sin resultados para “{query}”.</p>
        ) : null}
      </div>
    </Sheet>
  );
}
