"use client";

import {
  trainingIngestionRequestSchema,
  trainingIngestionResponseSchema,
  type TrainingIngestionResponse,
  type WorkoutSource,
} from "@musculator/contracts";
import { compressTrainingSessionToWorkoutIntakePayload } from "@musculator/domain";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SegmentedControl, Switch, TextAreaRow } from "@/components/ui/controls";
import { ListRow, ListSection } from "@/components/ui/list";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { useTraining } from "@/lib/store/training-store";
import { formatVolume } from "@/lib/training/metrics";

type Source = Extract<WorkoutSource, "text" | "manual" | "audio" | "import">;

/** Free-text workout report sent to the ingestion pipeline (n8n + Supabase). */
export function IntakeSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { session } = useTraining();
  const toast = useToast();
  const [rawInput, setRawInput] = useState("");
  const [source, setSource] = useState<Source>("text");
  const [attachPlan, setAttachPlan] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<TrainingIngestionResponse | null>(null);

  const submit = async () => {
    setPending(true);

    try {
      const body = trainingIngestionRequestSchema.parse({
        source,
        rawInput,
        parsedPayload: attachPlan ? compressTrainingSessionToWorkoutIntakePayload(session) : undefined,
        sessionStartedAt: new Date().toISOString(),
      });
      const response = await fetch("/api/training/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const raw = (await response.json().catch(() => null)) as unknown;

      if (!response.ok) {
        const message =
          typeof raw === "object" && raw && "error" in raw && typeof (raw as { error: unknown }).error === "string"
            ? (raw as { error: string }).error
            : "No se pudo procesar el registro.";
        throw new Error(message);
      }

      setResult(trainingIngestionResponseSchema.parse(raw));
      toast("Registro enviado");
    } catch (error) {
      toast(error instanceof Error ? error.message : "No se pudo procesar el registro.", "error");
    } finally {
      setPending(false);
    }
  };

  const close = (next: boolean) => {
    onOpenChange(next);

    if (!next) {
      setResult(null);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={close}
      title="Registrar por texto"
      size="large"
      footer={
        result ? (
          <Button size="lg" block variant="gray" onClick={() => setResult(null)}>
            Registrar otro
          </Button>
        ) : (
          <Button size="lg" block disabled={pending || rawInput.trim().length < 3} onClick={submit}>
            {pending ? "Procesando…" : "Enviar"}
          </Button>
        )
      }
    >
      {result ? (
        <div className="grid gap-6 pt-2">
          <ListSection header="Resultado">
            <ListRow title="Estado" value={result.status} />
            <ListRow title="Almacenamiento" value={result.storage === "supabase" ? "Supabase" : "Vista previa"} />
            <ListRow title="Procesamiento IA" value={result.n8nForwarded ? "Enviado" : "Pendiente"} />
          </ListSection>
          <ListSection header="Resumen detectado">
            <ListRow title="Ejercicios" value={result.summary.entryCount} />
            <ListRow title="Series" value={result.summary.totalSets} />
            <ListRow title="Volumen" value={formatVolume(result.summary.totalLoadKg)} />
            <ListRow title="RPE máximo" value={result.summary.peakRpe || "—"} />
          </ListSection>
        </div>
      ) : (
        <div className="grid gap-6 pt-2">
          <SegmentedControl<Source>
            value={source}
            onChange={setSource}
            options={[
              { value: "text", label: "Texto" },
              { value: "manual", label: "Manual" },
              { value: "audio", label: "Audio" },
              { value: "import", label: "Importar" },
            ]}
          />
          <ListSection footer="Escribilo como se lo contarías a tu entrenador: ejercicios, series, peso y sensaciones.">
            <TextAreaRow
              label="Ej: 4×10 de remo con barra a 70 kg RPE 9, después 5 rounds de saco de 3 minutos."
              value={rawInput}
              onChange={(event) => setRawInput(event.target.value)}
              className="min-h-[160px]"
            />
          </ListSection>
          <ListSection footer="Envía también la estructura del plan actual para validar el contrato de punta a punta.">
            <ListRow
              title="Adjuntar plan actual"
              trailing={<Switch checked={attachPlan} onChange={setAttachPlan} label="Adjuntar plan actual" />}
            />
          </ListSection>
        </div>
      )}
    </Sheet>
  );
}
