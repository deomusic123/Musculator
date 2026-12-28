"use client";

import { exerciseHistory } from "@musculator/domain";
import { useMemo } from "react";
import { LineChart } from "@/components/charts/line-chart";
import { ListRow, ListSection } from "@/components/ui/list";
import { useTraining } from "@/lib/store/training-store";
import { capitalize, formatKg, formatNumber, formatRelativeDay } from "@/lib/training/metrics";

/** Fuerza estimada en el tiempo y las ultimas veces de un ejercicio. */
export function ExerciseProgress({ slug }: { slug: string }) {
  const { data } = useTraining();
  const history = useMemo(() => exerciseHistory(data.workouts, slug), [data.workouts, slug]);
  const maxes = history.flatMap((point) => (point.oneRepMax ? [{ at: point.at, value: point.oneRepMax }] : []));
  const best = maxes.length ? Math.max(...maxes.map((point) => point.value)) : null;

  if (history.length === 0) return <p className="px-4 text-center text-subhead text-label-2">Todavía no registraste este ejercicio.</p>;

  return (
    <>
      {best !== null ? (
        <section className="grid gap-3 rounded-card bg-grouped-2 p-4 shadow-card">
          <div>
            <p className="text-subhead text-label-2">Mejor máximo estimado a 1 repetición</p>
            <p className="big-number mt-2 text-[52px]">{formatNumber(best, 1)}<span className="ml-1.5 text-[20px] font-[560] text-label-2">kg</span></p>
          </div>
          {maxes.length > 1 ? <LineChart points={maxes} unit="kg" label="Máximo estimado" /> : <p className="text-footnote text-label-2">Con otra sesión aparece el gráfico.</p>}
        </section>
      ) : null}
      <ListSection header="Últimas veces">
        {[...history]
          .reverse()
          .slice(0, 6)
          .map((point) => (
            <ListRow
              key={point.at}
              title={capitalize(formatRelativeDay(point.at))}
              subtitle={point.sets.map((set) => (set.durationMinutes ? `${formatNumber(set.durationMinutes)} min` : `${formatKg(set.weightKg ?? 0)} × ${set.reps ?? 0}`)).join(" · ")}
            />
          ))}
      </ListSection>
    </>
  );
}
