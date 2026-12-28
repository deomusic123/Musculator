"use client";

import type { MuscleGroupSlug } from "@musculator/contracts";
import { findExercise, isTimed, planDayFor, planFocusLabel, planLength, planMinutes, planWeek, plans, recommendPlans, type Plan, type PlanFocus } from "@musculator/domain";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { IconCheck } from "@/components/ui/icons";
import { Card, ListRow, ListSection, SectionTitle } from "@/components/ui/list";
import { ObjectImage, Thumb } from "@/components/ui/object";
import { ActionSheet, Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { useTraining } from "@/lib/store/training-store";
import { formatNumber, muscleLabel } from "@/lib/training/metrics";
import { cn } from "@/lib/ui/cn";
import { gearFor, glowFor } from "@/lib/ui/objects";

const levelLabel = { principiante: "Principiante", intermedio: "Intermedio", avanzado: "Avanzado" } as const;
const placeLabel = { gimnasio: "Gimnasio", mancuernas: "Mancuernas", nada: "Sin equipo" } as const;
const focuses = Object.keys(planFocusLabel) as PlanFocus[];
const shown: MuscleGroupSlug[] = ["pectoral", "dorsal", "deltoides-lateral", "deltoides-posterior", "biceps", "triceps", "cuadriceps", "femoral", "gluteo", "pantorrilla"];
const planGear = (plan: Plan) => gearFor(plan.days[0]!.rows[0]![0]);
const planFacts = (plan: Plan) => `${plan.perWeek} días · ${planLength(plan)} min · ${levelLabel[plan.level]}`;

function Chips<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={value === option.value} onClick={() => onChange(option.value)} className={cn("pressable h-10 shrink-0 rounded-full px-4 text-subhead font-[560]", value === option.value ? "white-tile" : "bg-fill-3 text-label")}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Los planes para elegir: arriba el que sigue o el que mejor le queda, abajo todos. */
export function PlansSection({ onUsed }: { onUsed: () => void }) {
  const { data, plan: active } = useTraining();
  const [focus, setFocus] = useState<PlanFocus | "todos">("todos");
  const [selected, setSelected] = useState<Plan | null>(null);
  const ranked = useMemo(() => recommendPlans(data.profile), [data.profile]);
  const top = active?.plan ?? ranked[0]!;
  const list = (focus === "todos" ? plans : ranked).filter((plan) => plan.id !== top.id && (focus === "todos" || plan.focus.includes(focus)));

  return (
    <>
      <section className="grid gap-2.5">
        <SectionTitle>{active ? "Tu plan" : "Recomendado para vos"}</SectionTitle>
        <button type="button" onClick={() => setSelected(top)} className="pressable relative flex min-h-[168px] flex-col overflow-hidden rounded-card bg-grouped-2 p-4 text-left shadow-card">
          <span aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(80% 90% at 85% 80%, ${glowFor(planGear(top))}aa, transparent 100%)` }} />
          <span className="relative block max-w-[62%] text-title3 leading-[1.15] font-semibold tracking-[-0.03em]">{top.name}</span>
          <span className="relative mt-1.5 block max-w-[62%] text-subhead text-label-2">{active ? `Te toca ${top.days[active.day]!.name}, día ${active.day + 1} de ${top.days.length}` : planFacts(top)}</span>
          {active ? null : <span className="relative mt-auto block max-w-[62%] pt-3 text-footnote text-label-2">Según lo que contaste en tu perfil.</span>}
          <ObjectImage name={planGear(top)} className="absolute right-1 bottom-1 h-[112px] w-[142px]" />
        </button>
      </section>

      <section className="grid grid-cols-1 gap-3">
        <SectionTitle>Planes</SectionTitle>
        <Chips value={focus} onChange={setFocus} options={[{ value: "todos" as const, label: "Todos" }, ...focuses.map((value) => ({ value, label: planFocusLabel[value] }))]} />
        <ListSection>
          {list.map((plan) => (
            <ListRow key={plan.id} onClick={() => setSelected(plan)} leading={<Thumb name={planGear(plan)} />} title={plan.name} subtitle={planFacts(plan)} />
          ))}
          {list.length === 0 ? <ListRow title="El recomendado de arriba es el único de este tipo" disabled /> : null}
        </ListSection>
      </section>

      <PlanSheet key={selected?.id ?? "cerrado"} plan={selected} onClose={() => setSelected(null)} onUsed={onUsed} />
    </>
  );
}

function PlanSheet({ plan, onClose, onUsed }: { plan: Plan | null; onClose: () => void; onUsed: () => void }) {
  const { data, plan: active, followPlan, loadPlanDay, live } = useTraining();
  const toast = useToast();
  const following = Boolean(plan && active?.plan.id === plan.id);
  const [day, setDay] = useState(following ? active!.day : 0);
  const [confirm, setConfirm] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const week = useMemo(() => (plan ? planWeek(plan, data.profile) : null), [plan, data.profile]);

  if (!plan || !week) return null;

  const rows = planDayFor(plan, day, data.profile);
  const changed = plan.days.flatMap((_, index) => planDayFor(plan, index, data.profile)).filter((row) => row.instead).length;
  const missing = plan.days.flatMap((item) => item.rows).length - plan.days.flatMap((_, index) => planDayFor(plan, index, data.profile)).length;
  const total = plan.days.flatMap((item) => item.rows).length;
  const better = missing / total > 0.2 ? recommendPlans(data.profile)[0]! : null;
  const most = Math.max(...shown.map((muscle) => week.get(muscle) ?? 0), 10);
  const harder = plan.level === "avanzado" ? data.profile.experience !== "avanzado" : plan.level === "intermedio" && data.profile.experience === "principiante";

  const start = () => {
    if (following) loadPlanDay(plan, day);
    else followPlan(plan);
    toast(following ? `Listo: ${plan.days[day]!.name}` : `Empezaste ${plan.name}`);
    onClose();
    onUsed();
  };

  return (
    <>
      <Sheet
        open
        onOpenChange={(open) => !open && onClose()}
        title={plan.name}
        size="large"
        footer={
          <Button size="lg" block disabled={Boolean(live) || (following && rows.length === 0)} onClick={() => setConfirm(true)}>
            {live ? "Terminá el entrenamiento en curso" : following ? `Entrenar ${plan.days[day]!.name}` : "Seguir este plan"}
          </Button>
        }
      >
        <div className="grid grid-cols-1 gap-7 pt-1">
          <Card className="grid gap-3">
            <p className="text-subhead font-semibold">{`${planFacts(plan)} · ${placeLabel[plan.place]}`}</p>
            <p className="text-body tracking-[-0.012em]">{plan.about}</p>
            <p className="text-subhead text-label-2">
              <span className="font-semibold text-label">Para quién:</span> {plan.forWho}
            </p>
            {harder ? <p className="text-subhead text-label-2">Está pensado para más experiencia que la de tu perfil. Podés hacerlo, pero hay opciones que te van a rendir igual con menos.</p> : null}
            {better && better.id !== plan.id ? <p className="text-subhead text-label-2">Con tu equipo y tus molestias este plan queda muy recortado. Te conviene más “{better.name}”.</p> : null}
            {changed > 0 || missing > 0 ? (
              <p className="text-subhead text-label-2">
                <span className="font-semibold text-label">Adaptado a vos:</span> {changed > 0 ? `${changed} ${changed === 1 ? "ejercicio cambiado" : "ejercicios cambiados"}` : ""}
                {changed > 0 && missing > 0 ? " y " : ""}
                {missing > 0 ? `${missing} que no podés hacer con tu equipo o tus molestias` : ""}.
              </p>
            ) : null}
          </Card>

          <section className="grid grid-cols-1 gap-3">
            {plan.days.length > 1 ? <Chips value={String(day)} onChange={(value) => setDay(Number(value))} options={plan.days.map((item, index) => ({ value: String(index), label: item.name }))} /> : null}
            <ListSection footer={rows.length > 0 ? `Unos ${planMinutes(rows)} minutos con descansos. Los pesos salen de tu historial.` : undefined}>
              {rows.map((row) => (
                <ListRow
                  key={row.slug}
                  leading={<Thumb name={gearFor(row.slug)} />}
                  title={findExercise(row.slug)?.name ?? row.slug}
                  subtitle={row.pair ? "Biserie con el que sigue" : row.heavy ? "Primera serie pesada, las demás 10% abajo" : row.instead ? `En lugar de ${findExercise(row.instead)?.name.toLowerCase()}` : muscleLabel[findExercise(row.slug)!.primaryMuscle]}
                  value={`${row.sets} × ${row.reps}${isTimed(row.slug) ? " min" : ""}`}
                />
              ))}
              {rows.length === 0 ? <ListRow title="Con tu equipo no se puede armar este día" disabled /> : null}
            </ListSection>
          </section>

          <section className="grid gap-2.5">
            <SectionTitle>Series por semana</SectionTitle>
            <Card className="grid gap-2.5">
              {shown.map((muscle) => {
                const sets = week.get(muscle) ?? 0;

                return (
                  <div key={muscle} className="grid grid-cols-[132px_1fr_34px] items-center gap-3 text-subhead">
                    <span className="truncate text-label-2">{muscleLabel[muscle]}</span>
                    <span aria-hidden className="h-2 overflow-hidden rounded-full bg-fill-3">
                      <span className="block h-full rounded-full bg-white" style={{ width: `${(sets / most) * 100}%` }} />
                    </span>
                    <span className="text-right font-semibold tabular-nums">{formatNumber(sets)}</span>
                  </div>
                );
              })}
            </Card>
            <p className="px-1 text-footnote text-label-2">Cuenta media serie para los músculos que ayudan. Con 4 por semana ya se progresa; 10 o más es la referencia para crecer.</p>
          </section>

          {following ? (
            <Button variant="gray" size="lg" block icon={<IconCheck size={18} strokeWidth={2.4} />} onClick={() => setLeaving(true)}>
              Dejar este plan
            </Button>
          ) : null}
        </div>
      </Sheet>
      <ActionSheet open={confirm} onOpenChange={setConfirm} message={following ? "Reemplaza la sesión que tenés cargada." : active ? `Dejás ${active.plan.name} y arrancás este desde el día 1. Tu historial no se toca.` : "Reemplaza la sesión cargada. Después de cada entreno te queda listo el día que sigue."} actions={[{ label: following ? "Cargar este día" : "Empezar el plan", bold: true, onSelect: start }]} />
      <ActionSheet
        open={leaving}
        onOpenChange={setLeaving}
        message="Tu historial y tus pesos quedan guardados."
        actions={[
          {
            label: "Dejar el plan",
            destructive: true,
            onSelect: () => {
              followPlan(null);
              onClose();
            },
          },
        ]}
      />
    </>
  );
}
