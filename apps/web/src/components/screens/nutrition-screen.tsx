"use client";

import { completeDays, dayKey, mealTotals } from "@musculator/domain";
import { useMemo, useState } from "react";
import { ObjectBars } from "@/components/charts/object-bars";
import { Screen } from "@/components/shell/screen";
import { useMealSheet } from "@/components/sheets/meal-sheet";
import { Button, IconButton } from "@/components/ui/button";
import { CountUp } from "@/components/ui/count-up";
import { InlineStepper } from "@/components/ui/controls";
import { IconCamera, IconChevronLeft, IconChevronRight } from "@/components/ui/icons";
import { ListRow, ListSection, SectionTitle } from "@/components/ui/list";
import { MealImage, Thumb } from "@/components/ui/object";
import { useTraining } from "@/lib/store/training-store";
import { capitalize, formatNumber, formatTime } from "@/lib/training/metrics";
import { cn } from "@/lib/ui/cn";
import { glowFor, mealPictures } from "@/lib/ui/objects";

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
  const { complete: logged, partial } = useMemo(() => {
    if (!today) return { complete: [], partial: 0 };
    return completeDays(data.meals.filter((meal) => meal.day >= shift(today, -7)), today, targets?.kcal);
  }, [data.meals, targets?.kcal, today]);
  const scale = Math.max(targets?.kcal ?? 0, ...week.map((item) => item.kcal), 1);

  if (!today) return <Screen title="Comida">{null}</Screen>;

  const title = isToday ? "Comida de hoy" : current === shift(today, -1) ? "Ayer" : capitalize(new Date(`${current}T12:00:00`).toLocaleDateString("es-AR", { weekday: "long", day: "numeric" }).replace(",", ""));

  const last = [...meals].sort((left, right) => left.eatenAt.localeCompare(right.eatenAt)).at(-1);
  const pictures = last ? mealPictures(last) : ["plato-vacio"];
  const picture = pictures[0]!;

  return (
    <Screen
      title={title}
      glow={glowFor(picture)}
      actions={
        <>
          <IconButton label="Día anterior" onClick={() => setPicked(shift(current, -1))}>
            <IconChevronLeft size={20} strokeWidth={2.4} />
          </IconButton>
          <IconButton label="Día siguiente" disabled={isToday} onClick={() => setPicked(shift(current, 1) === today ? null : shift(current, 1))}>
            <IconChevronRight size={20} strokeWidth={2.4} />
          </IconButton>
        </>
      }
    >
      <section>
        <MealImage names={pictures} className="-mt-2 mb-3 h-[min(27dvh,230px)]" />
        <p className="big-number -ml-1 text-[84px]">
          <CountUp value={totals.kcal} format={(value) => formatNumber(value, 0)} />
          <span className="ml-2 text-[26px] font-[560] tracking-[-0.03em] text-label-2">kcal</span>
        </p>
        {targets && left !== null ? (
          <p className="mt-2 text-body font-[560] tracking-[-0.012em]">
            {left >= 0 ? `Te quedan ${formatNumber(left, 0)}.` : `Te pasaste por ${formatNumber(-left, 0)}.`} <span className="font-normal text-label-2">Objetivo {formatNumber(targets.kcal, 0)}{targets.learned ? ", según lo que gastás de verdad" : ""}.</span>
          </p>
        ) : (
          <button type="button" onClick={() => setProfileOpen(true)} className="pressable mt-2 text-left text-body font-[560] tracking-[-0.012em]">
            Completá tu perfil <span className="font-normal text-label-2">para calcular tu objetivo.</span>
          </button>
        )}
        <div className="mt-4 grid grid-cols-3 gap-1.5">
          <Macro label="Proteína" value={totals.protein} target={targets?.protein} main />
          <Macro label="Carbos" value={totals.carbs} target={targets?.carbs} />
          <Macro label="Grasas" value={totals.fat} target={targets?.fat} />
        </div>
        <div className="mt-2.5 grid grid-cols-[1.4fr_1fr] gap-2.5">
          <Button size="lg" icon={<IconCamera size={21} />} onClick={sheet.openPhoto}>
            Foto de comida
          </Button>
          <Button size="lg" variant="gray" onClick={sheet.openManual}>
            A mano
          </Button>
        </div>
      </section>

      <ListSection header="Comidas">
        {meals.length === 0 ? <ListRow leading={<Thumb name="plato-vacio" />} title="Todavía no cargaste ninguna" /> : null}
        {[...meals]
          .sort((left, right) => left.eatenAt.localeCompare(right.eatenAt))
          .map((meal) => {
            const total = mealTotals([meal]);

            return (
              <ListRow
                key={meal.id}
                chevron={false}
                onClick={() => sheet.openMeal(meal)}
                leading={<Thumb name={mealPictures(meal)[0]!} />}
                title={meal.name}
                subtitle={`${isToday ? `${formatTime(meal.eatenAt)}, ` : ""}${formatNumber(total.protein, 0)} g de proteína`}
                value={
                  <>
                    {formatNumber(total.kcal, 0)} <span className="text-subhead font-normal text-label-2">kcal</span>
                  </>
                }
              />
            );
          })}
        {isToday ? (
          <ListRow
            leading={<Thumb name="botella" />}
            title={`Agua, ${formatNumber(day.waterMl / 1000, 2)} L`}
            subtitle={targets ? `Objetivo ${formatNumber(targets.waterMl / 1000, 1)} L` : "Cada toque, un vaso"}
            trailing={<InlineStepper label="agua" canDecrement={day.waterMl > 0} onDecrement={() => saveDay({ waterMl: Math.max(0, day.waterMl - 250) })} onIncrement={() => saveDay({ waterMl: Math.min(15000, day.waterMl + 250) })} />}
          />
        ) : null}
      </ListSection>

      <section className="grid gap-2.5">
        <SectionTitle>Últimos 7 días</SectionTitle>
        <ObjectBars
          height={120}
          onPick={(key) => setPicked(key === today ? null : key)}
          bars={week.map((item) => ({
            key: item.key,
            label: new Date(`${item.key}T12:00:00`).toLocaleDateString("es-AR", { weekday: "narrow" }).toUpperCase(),
            text: formatNumber(item.kcal, 0),
            size: item.kcal / scale,
            empty: item.kcal === 0,
            active: item.key === current && item.kcal > 0,
            object: item.key === current && item.kcal > 0 ? picture : undefined,
            spoken: `${item.key}: ${item.kcal} kcal`,
          }))}
        />
        <p className="px-1 text-subhead text-label-2">
          {logged.length > 0
            ? `Promedio de ${logged.length} ${logged.length === 1 ? "día completo" : "días completos"}: ${formatNumber(logged.reduce((sum, item) => sum + item.kcal, 0) / logged.length, 0)} kcal y ${formatNumber(logged.reduce((sum, item) => sum + item.protein, 0) / logged.length, 0)} g de proteína.${partial > 0 ? ` No cuenta ${partial === 1 ? "un día" : `${partial} días`} a medio cargar.` : ""}`
            : "Cuando cargues un día entero vas a ver tu promedio acá."}
        </p>
      </section>

      {sheet.element}
    </Screen>
  );
}

function Macro({ label, value, target, main }: { label: string; value: number; target?: number | undefined; main?: boolean | undefined }) {
  return (
    <div className={cn("rounded-[20px] px-3.5 py-3", main ? "white-tile" : "bg-grouped-2 shadow-card")}>
      <p className="text-footnote font-medium opacity-75">{label}</p>
      <p className="text-title3 font-semibold tracking-[-0.035em] tabular-nums">{formatNumber(value, 0)} g</p>
      <span className={cn("mt-1.5 block h-1 overflow-hidden rounded-full", main ? "bg-black/15" : "bg-fill-3")}>
        <span className="block h-full rounded-full bg-current transition-[width] duration-500" style={{ width: `${target ? Math.min(value / target, 1) * 100 : 0}%` }} />
      </span>
      <p className="mt-1 text-caption1 opacity-70">{target ? `de ${formatNumber(target, 0)} g` : "sin objetivo"}</p>
    </div>
  );
}
