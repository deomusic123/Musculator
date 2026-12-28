"use client";

import { dayKey, mealTotals } from "@musculator/domain";
import { useMemo, useState } from "react";
import { MeterBar } from "@/components/charts/body-charts";
import { ProgressRing } from "@/components/charts/rings";
import { Screen } from "@/components/shell/screen";
import { useMealSheet } from "@/components/sheets/meal-sheet";
import { Button, IconButton } from "@/components/ui/button";
import { InlineStepper } from "@/components/ui/controls";
import { IconCamera, IconChevronLeft, IconChevronRight, IconDrop, IconPlus } from "@/components/ui/icons";
import { Card, ListRow, ListSection, RowIcon, SectionTitle } from "@/components/ui/list";
import { useTraining } from "@/lib/store/training-store";
import { capitalize, formatNumber, formatTime } from "@/lib/training/metrics";

const shift = (day: string, amount: number) => {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() + amount);

  return dayKey(date);
};

export function NutritionScreen() {
  const { data, today, day, targets, saveDay, setProfileOpen } = useTraining();
  const [picked, setPicked] = useState<string | null>(null);
  const current = picked ?? today;
  const isToday = current === today;
  const sheet = useMealSheet(current);
  const meals = data.meals.filter((meal) => meal.day === current);
  const totals = mealTotals(meals);
  const left = targets ? targets.kcal - totals.kcal : null;

  const week = useMemo(() => {
    if (!today) return [];
    return Array.from({ length: 7 }, (_, index) => {
      const key = shift(today, index - 6);
      return { key, ...mealTotals(data.meals.filter((meal) => meal.day === key)) };
    });
  }, [data.meals, today]);
  const logged = week.filter((item) => item.kcal > 0);
  const scale = Math.max(targets?.kcal ?? 0, ...week.map((item) => item.kcal), 1);

  if (!today) return <Screen title="Nutrición">{null}</Screen>;

  const title = isToday ? "Hoy" : current === shift(today, -1) ? "Ayer" : capitalize(new Date(`${current}T12:00:00`).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "short" }));

  return (
    <Screen title="Nutrición">
      <div className="grid gap-3">
        <div className="flex items-center justify-between px-1">
          <IconButton label="Día anterior" size={40} onClick={() => setPicked(shift(current, -1))}>
            <IconChevronLeft size={20} strokeWidth={2.4} />
          </IconButton>
          <p className="text-headline font-semibold">{title}</p>
          <IconButton label="Día siguiente" size={40} disabled={isToday} onClick={() => setPicked(shift(current, 1) === today ? null : shift(current, 1))}>
            <IconChevronRight size={20} strokeWidth={2.4} />
          </IconButton>
        </div>

        <Card className="grid gap-5">
          <div className="flex items-center gap-5">
            <ProgressRing value={targets ? totals.kcal / targets.kcal : 0} color="var(--ring-energy)" size={124} stroke={14}>
              <span className="numeric text-title1 font-bold leading-none">{formatNumber(totals.kcal, 0)}</span>
              <span className="mt-1 text-caption1 text-label-2">kcal</span>
            </ProgressRing>
            <div className="min-w-0 flex-1">
              {targets && left !== null ? (
                <>
                  <p className="text-subhead text-label-2">{left >= 0 ? "Te quedan" : "Te pasaste por"}</p>
                  <p className="numeric text-title1 font-bold">{formatNumber(Math.abs(left), 0)}</p>
                  <p className="text-subhead text-label-2">de {formatNumber(targets.kcal, 0)} kcal</p>
                </>
              ) : (
                <>
                  <p className="text-subhead text-label-2">Completá tu perfil para calcular tus objetivos.</p>
                  <Button size="sm" variant="tinted" className="mt-2" onClick={() => setProfileOpen(true)}>
                    Completar
                  </Button>
                </>
              )}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <MacroBar label="Proteína" value={totals.protein} target={targets?.protein} color="var(--blue)" />
            <MacroBar label="Carbos" value={totals.carbs} target={targets?.carbs} color="var(--orange)" />
            <MacroBar label="Grasas" value={totals.fat} target={targets?.fat} color="var(--purple)" />
          </div>
        </Card>

        <div className="grid grid-cols-[1.4fr_1fr] gap-3">
          <Button size="lg" icon={<IconCamera size={21} />} onClick={sheet.openPhoto}>
            Foto de comida
          </Button>
          <Button size="lg" variant="tinted" icon={<IconPlus size={18} strokeWidth={2.4} />} onClick={sheet.openManual}>
            A mano
          </Button>
        </div>
      </div>

      <ListSection header="Comidas">
        {meals.length === 0 ? <ListRow title="Sin comidas cargadas" disabled /> : null}
        {[...meals]
          .sort((left, right) => left.eatenAt.localeCompare(right.eatenAt))
          .map((meal) => {
            const total = mealTotals([meal]);

            return (
              <ListRow
                key={meal.id}
                onClick={() => sheet.openMeal(meal)}
                title={meal.name}
                subtitle={`${isToday ? `${formatTime(meal.eatenAt)} · ` : ""}P ${total.protein} · C ${total.carbs} · G ${total.fat}`}
                value={`${formatNumber(total.kcal, 0)} kcal`}
              />
            );
          })}
      </ListSection>

      {isToday ? (
        <ListSection header="Agua">
          <ListRow
            leading={
              <RowIcon color="var(--cyan)">
                <IconDrop size={17} strokeWidth={2} />
              </RowIcon>
            }
            title={`${formatNumber(day.waterMl / 1000, 2)} litros`}
            subtitle={targets ? `Objetivo ${formatNumber(targets.waterMl / 1000, 1)} litros` : "Cada toque suma un vaso de 250 ml"}
            trailing={<InlineStepper label="agua" canDecrement={day.waterMl > 0} onDecrement={() => saveDay({ waterMl: Math.max(0, day.waterMl - 250) })} onIncrement={() => saveDay({ waterMl: Math.min(15000, day.waterMl + 250) })} />}
          />
        </ListSection>
      ) : null}

      <section className="grid gap-2">
        <SectionTitle>Últimos 7 días</SectionTitle>
        <Card className="grid gap-4">
          <div className="relative grid h-28 grid-cols-7 items-end gap-2">
            {targets ? <span className="absolute inset-x-0 border-t border-dashed border-label-3" style={{ bottom: `${(targets.kcal / scale) * 100}%` }} aria-hidden /> : null}
            {week.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-label={`${item.key}: ${item.kcal} kcal`}
                onClick={() => setPicked(item.key === today ? null : item.key)}
                className="flex h-full items-end"
              >
                <span className="w-full rounded-t-[4px] bg-ring-energy" style={{ height: `${Math.max((item.kcal / scale) * 100, item.kcal ? 3 : 0)}%`, opacity: item.key === current ? 1 : 0.55 }} />
              </button>
            ))}
          </div>
          <div className="-mt-2 grid grid-cols-7 gap-2 text-center text-caption2 text-label-2">
            {week.map((item) => (
              <span key={item.key}>{new Date(`${item.key}T12:00:00`).toLocaleDateString("es-AR", { weekday: "narrow" }).toUpperCase()}</span>
            ))}
          </div>
          <p className="text-subhead text-label-2">
            {logged.length > 0
              ? `Promedio de ${logged.length} ${logged.length === 1 ? "día cargado" : "días cargados"}: ${formatNumber(logged.reduce((sum, item) => sum + item.kcal, 0) / logged.length, 0)} kcal y ${formatNumber(logged.reduce((sum, item) => sum + item.protein, 0) / logged.length, 0)} g de proteína.`
              : "Cuando cargues comidas vas a ver tu promedio acá."}
          </p>
        </Card>
      </section>

      {sheet.element}
    </Screen>
  );
}

function MacroBar({ label, value, target, color }: { label: string; value: number; target?: number | undefined; color: string }) {
  return (
    <div className="grid gap-1.5">
      <p className="text-caption1 text-label-2">{label}</p>
      <p className="numeric text-headline font-bold leading-none">
        {value}
        <span className="text-caption1 font-semibold text-label-2">{target ? ` / ${target} g` : " g"}</span>
      </p>
      <MeterBar value={target ? value / target : 0} color={color} />
    </div>
  );
}
