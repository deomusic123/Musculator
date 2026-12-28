"use client";

import { ProgressRing } from "@/components/charts/rings";
import { Screen } from "@/components/shell/screen";
import { RecoveryRows } from "@/components/sheets/start-workout";
import { Card, ListRow, ListSection, SectionTitle } from "@/components/ui/list";
import { useTraining } from "@/lib/store/training-store";
import { energyEstimate, formatNumber } from "@/lib/training/metrics";

export function NutritionScreen() {
  const { session, analysis, selectedClient, totals } = useTraining();
  const energy = energyEstimate(session, analysis, selectedClient);
  const recovery = session.recoveryInputs;
  const difference = energy.target - energy.projected;
  const percent = Math.round((energy.projected / energy.target) * 100);
  const trainingKcal = Math.round(analysis.summary.totalSets * 22 + analysis.summary.totalLoadKg * 0.05);

  return (
    <Screen title="Nutrición">
      <section className="grid gap-2">
        <SectionTitle>Energía de hoy</SectionTitle>
        <Card className="flex items-center gap-5">
          <ProgressRing value={energy.progress} color="var(--ring-energy)" size={132} stroke={15}>
            <span className="numeric text-title1 font-bold leading-none">{percent}%</span>
            <span className="mt-1 text-caption1 text-label-2">del objetivo</span>
          </ProgressRing>
          <dl className="grid min-w-0 flex-1 gap-3">
            <div>
              <dt className="text-subhead font-semibold">Proyectada</dt>
              <dd className="numeric text-title3 font-bold text-ring-energy">
                {formatNumber(energy.projected, 0)} <span className="text-subhead">kcal</span>
              </dd>
            </div>
            <div>
              <dt className="text-subhead font-semibold">Objetivo</dt>
              <dd className="numeric text-title3 font-bold">
                {formatNumber(energy.target, 0)} <span className="text-subhead text-label-2">kcal</span>
              </dd>
            </div>
            <div>
              <dt className="text-subhead font-semibold">{difference >= 0 ? "Restante" : "Excedente"}</dt>
              <dd className="numeric text-title3 font-bold text-label-2">
                {formatNumber(Math.abs(difference), 0)} <span className="text-subhead">kcal</span>
              </dd>
            </div>
          </dl>
        </Card>
      </section>

      <ListSection
        header="Recuperación"
        footer="Estos valores alimentan el readiness y la energía proyectada. También se ajustan en el check-in antes de entrenar."
      >
        <RecoveryRows />
      </ListSection>

      <ListSection header="Cómo se calcula" footer="Estimación orientativa hasta que exista registro de comidas.">
        <ListRow title="Base diaria" value="2.200 kcal" />
        <ListRow title={`Entrenamiento (${totals.sets} series)`} value={`+${formatNumber(trainingKcal, 0)} kcal`} />
        <ListRow
          title="Carbos e hidratación"
          value={`+${formatNumber(Math.round(recovery.carbsTargetRatio * 260 + recovery.hydrationTargetRatio * 140), 0)} kcal`}
        />
        <ListRow title="Objetivo según meta" value={`${formatNumber(energy.target, 0)} kcal`} />
      </ListSection>
    </Screen>
  );
}
