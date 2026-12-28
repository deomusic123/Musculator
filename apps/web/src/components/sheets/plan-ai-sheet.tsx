"use client";

import { findExercise, isTimed } from "@musculator/domain";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextAreaRow } from "@/components/ui/controls";
import { IconSparkles } from "@/components/ui/icons";
import { ListRow, ListSection } from "@/components/ui/list";
import { Thumb } from "@/components/ui/object";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import type { PlanResult } from "@/lib/server/ai/training";
import { useTraining } from "@/lib/store/training-store";
import { gearFor } from "@/lib/ui/objects";
import { postJson } from "@/lib/ui/photo";

const ideas = ["Pecho y tríceps, 50 minutos", "Pierna sin sentadilla", "Lo que más me falte esta semana", "Algo corto, 30 minutos"];

/** La IA elige ejercicios y series con la ficha real; los kilos los pone el historial. */
export function PlanAiSheet({ open, onOpenChange, onUsed }: { open: boolean; onOpenChange: (open: boolean) => void; onUsed: () => void }) {
  const { loadPlan, live } = useTraining();
  const toast = useToast();
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<PlanResult | null>(null);

  const ask = async () => {
    setBusy(true);
    try {
      setPlan(await postJson<PlanResult>("/api/ai/plan", { text: request }));
    } catch (error) {
      toast((error as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const use = () => {
    if (!plan) return;
    loadPlan(plan.title, plan.exercises);
    toast("Plan cargado con tus pesos");
    setPlan(null);
    onOpenChange(false);
    onUsed();
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={plan ? plan.title : "Armar con IA"}
      size="large"
      footer={
        plan ? (
          <div className="grid grid-cols-2 gap-3">
            <Button size="lg" variant="gray" onClick={() => setPlan(null)}>
              Cambiar pedido
            </Button>
            <Button size="lg" disabled={Boolean(live)} onClick={use}>
              {live ? "Terminá el actual" : "Usar"}
            </Button>
          </div>
        ) : (
          <Button size="lg" block disabled={busy} icon={<IconSparkles size={18} />} onClick={() => void ask()}>
            {busy ? "Armando tu sesión…" : "Armar sesión"}
          </Button>
        )
      }
    >
      {plan ? (
        <div className="grid gap-6 pt-1">
          <p className="rounded-group bg-grouped-2 p-4 text-body shadow-card">{plan.reason}</p>
          <ListSection header="Ejercicios" footer={`Unos ${plan.minutes} minutos con descansos. Los kilos se cargan solos según tu última vez y después podés cambiar todo.`}>
            {plan.exercises.map((item) => (
              <ListRow
                key={item.slug}
                leading={<Thumb name={gearFor(item.slug)} />}
                title={findExercise(item.slug)?.name ?? item.slug}
                subtitle={item.reason}
                value={`${item.sets} × ${item.reps}${isTimed(item.slug) ? " min" : ""}`}
              />
            ))}
          </ListSection>
        </div>
      ) : (
        <div className="grid gap-6 pt-1">
          <ListSection header="¿Qué querés hacer hoy?" footer="Mira tu recuperación, tus series de la semana, tus lesiones y tus máquinas guardadas. Si lo dejás vacío, elige lo que más te conviene.">
            <TextAreaRow label="Pecho y tríceps, 50 minutos" maxLength={600} value={request} onChange={(event) => setRequest(event.target.value)} />
          </ListSection>
          <div className="flex flex-wrap gap-2">
            {ideas.map((idea) => (
              <button key={idea} type="button" onClick={() => setRequest(idea)} className="pressable h-11 rounded-full bg-fill-3 px-4 text-subhead font-[560] shadow-card">
                {idea}
              </button>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}
