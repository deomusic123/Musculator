"use client";

import { buildDossier, type Dossier } from "@musculator/domain";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/controls";
import { IconChevronLeft, IconShare } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import { useTraining } from "@/lib/store/training-store";
import { profileFacts } from "@/lib/training/athlete";
import { formatKg, formatNumber, muscleLabel } from "@/lib/training/metrics";

const goalLabel = { volumen: "Ganar músculo", mantenimiento: "Mantener", definicion: "Bajar grasa", fuerza: "Ganar fuerza" } as const;
const date = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" });
const signed = (value: number, digits = 1) => `${value > 0 ? "+" : ""}${formatNumber(value, digits)}`;

/** Informe imprimible con datos medidos. Lo que es estimacion se dice. */
export function ReportScreen() {
  const router = useRouter();
  const toast = useToast();
  const { data, today } = useTraining();
  const [weeks, setWeeks] = useState<"4" | "8" | "12">("8");
  const report = useMemo(() => (today ? buildDossier(data, Number(weeks)) : null), [data, today, weeks]);

  if (!report) return null;

  const share = async () => {
    const text = plainReport(report);
    try {
      if (navigator.share) await navigator.share({ title: "Informe de entrenamiento", text });
      else {
        await navigator.clipboard.writeText(text);
        toast("Informe copiado");
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") toast("No se pudo compartir", "error");
    }
  };

  const csv = () => {
    const cell = (value: string | number) => {
      const text = String(value);
      return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const rows = data.workouts
      .filter((record) => record.startedAt.slice(0, 10) >= report.from)
      .flatMap((record) => record.entries.flatMap((entry) => entry.sets.map((set, index) => [new Date(record.startedAt).toLocaleDateString("es-AR"), record.title, entry.name, index + 1, String(set.weightKg ?? "").replace(".", ","), set.reps ?? "", String(set.durationMinutes ?? "").replace(".", ","), set.rpe ?? ""])));
    const body = [["Fecha", "Sesión", "Ejercicio", "Serie", "Kg", "Reps", "Minutos", "RPE"], ...rows].map((row) => row.map(cell).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${body}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `entrenamientos-${report.from}-a-${report.to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const { profile, nutrition } = report;
  const facts = profileFacts(profile);
  const age = profile.birthYear ? new Date().getFullYear() - profile.birthYear : null;

  return (
    <main className="mx-auto max-w-[760px] px-5 pt-[calc(env(safe-area-inset-top)+8px)] pb-[calc(env(safe-area-inset-bottom)+32px)] print:p-0">
      <div className="no-print grid gap-4 pb-6">
        <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/progress"))} className="pressable flex h-[42px] w-fit items-center gap-1 rounded-full bg-fill-3 pr-4 pl-2.5 text-subhead font-semibold shadow-card">
          <IconChevronLeft size={18} strokeWidth={2.4} />
          Volver
        </button>
        <SegmentedControl<"4" | "8" | "12">
          value={weeks}
          onChange={setWeeks}
          options={[
            { value: "4", label: "4 semanas" },
            { value: "8", label: "8 semanas" },
            { value: "12", label: "12 semanas" },
          ]}
        />
        <div className="grid grid-cols-3 gap-2">
          <Button className="px-2" icon={<IconShare size={18} />} onClick={() => void share()}>
            Enviar
          </Button>
          <Button className="px-2" variant="tinted" onClick={() => window.print()}>
            PDF
          </Button>
          <Button className="px-2" variant="tinted" onClick={csv}>
            Planilla
          </Button>
        </div>
      </div>

      <article className="grid gap-7 rounded-card bg-grouped-2 p-5 shadow-card print:rounded-none print:p-0">
        <header className="grid gap-1">
          <h1 className="text-[30px] leading-[1.1] font-semibold tracking-[-0.045em]">Informe de entrenamiento</h1>
          <p className="text-subhead text-label-2">
            {profile.name ? `${profile.name} · ` : ""}
            {date(report.from)} al {date(report.to)}
          </p>
        </header>

        <Block title="Ficha">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3">
            <Fact label="Objetivo" value={goalLabel[profile.goal]} />
            <Fact label="Experiencia" value={profile.experience} />
            <Fact label="Edad" value={age ? `${age} años` : "Sin cargar"} />
            <Fact label="Altura" value={profile.heightCm ? `${formatNumber(profile.heightCm, 0)} cm` : "Sin cargar"} />
            <Fact label="Peso" value={report.weightKg ? `${formatNumber(report.weightKg, 1)} kg` : "Sin cargar"} />
            <Fact label="Tendencia del peso" value={report.weightTrendPerWeek === null ? "Faltan pesajes" : `${signed(report.weightTrendPerWeek, 2)} kg/semana`} />
          </dl>
          <p className="mt-3 text-subhead">
            <span className="font-semibold">Lesiones o cuidados:</span> {profile.injuries || (profile.injuryAreas.length ? "ver abajo" : "no declaró")}
          </p>
          {facts.length > 0 ? (
            <dl className="mt-4 grid gap-2 text-subhead">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="inline font-semibold">{label}: </dt>
                  <dd className="inline">{value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </Block>

        <Block title="Constancia">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3">
            <Fact label="Entrenos" value={`${report.sessions}`} />
            <Fact label="Por semana" value={`${formatNumber(report.sessionsPerWeek, 1)} de ${profile.daysPerWeek}`} />
            <Fact label="Duración media" value={report.averageMinutes === null ? "Sin medir" : `${report.averageMinutes} min`} />
          </dl>
        </Block>

        <Block title="Fuerza por ejercicio" note="1RM estimado con la fórmula de Epley y el RPE. El cambio compara la primera y la última sesión del período.">
          {report.exercises.length === 0 ? (
            <Empty>Sin entrenos en este período.</Empty>
          ) : (
            <Table
              head={["Ejercicio", "Ses.", "Última vez", "1RM", "Cambio"]}
              rows={report.exercises.slice(0, 20).map((item) => [
                item.name,
                item.sessions,
                item.lastTopSet.weightKg ? `${formatKg(item.lastTopSet.weightKg)}${item.assisted ? " de ayuda" : ""} × ${item.lastTopSet.reps}` : `${item.lastTopSet.reps} reps`,
                item.lastOneRepMax ? formatNumber(item.lastOneRepMax) : "—",
                item.changePercent === null ? "—" : `${signed(item.changePercent)}%`,
              ])}
            />
          )}
        </Block>

        <Block title="Series efectivas por músculo" note="Promedio semanal de las últimas 4 semanas. El músculo secundario suma media serie. Referencia general: 10 a 20.">
          {report.muscles.length === 0 ? <Empty>Sin series registradas.</Empty> : <Table head={["Músculo", "Por semana", "Última semana"]} rows={report.muscles.map((item) => [muscleLabel[item.muscle], formatNumber(item.setsPerWeek), formatNumber(item.lastWeek)])} />}
        </Block>

        <Block title="Alimentación" note="Promedio de los días cargados completos, sin contar hoy. Las comidas por foto son estimaciones.">
          {nutrition.daysLogged === 0 ? (
            <Empty>Sin días cargados completos.</Empty>
          ) : (
            <>
              <Table
                head={["", "Promedio", "Objetivo"]}
                rows={[
                  ["Calorías", `${formatNumber(nutrition.kcal ?? 0, 0)} kcal`, nutrition.targets ? `${formatNumber(nutrition.targets.kcal, 0)} kcal` : "—"],
                  ["Proteína", `${nutrition.protein} g`, nutrition.targets ? `${nutrition.targets.protein} g` : "—"],
                  ["Carbohidratos", `${nutrition.carbs} g`, nutrition.targets ? `${nutrition.targets.carbs} g` : "—"],
                  ["Grasas", `${nutrition.fat} g`, nutrition.targets ? `${nutrition.targets.fat} g` : "—"],
                ]}
              />
              <p className="mt-2 text-footnote text-label-2">Días completos: {nutrition.daysLogged}{nutrition.daysPartial > 0 ? `. A medio cargar, sin contar: ${nutrition.daysPartial}` : ""}{nutrition.targets?.learned ? ". Objetivo calculado con su gasto real" : ""}</p>
            </>
          )}
        </Block>

        <Block title="Descanso y molestias">
          <p className="text-subhead">{report.sleep.average === null ? "Sin sueño registrado." : `Sueño medio: ${formatNumber(report.sleep.average, 1)} h (${report.sleep.daysLogged} noches).`}</p>
          {report.pains.length > 0 ? (
            <ul className="mt-2 grid gap-1 text-subhead">
              {report.pains.map((item) => (
                <li key={item.day}>
                  <span className="font-semibold">{date(item.day)}:</span> {item.note}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-subhead">Sin molestias registradas.</p>
          )}
        </Block>
      </article>
    </main>
  );
}

function plainReport(report: Dossier) {
  const { profile, nutrition } = report;
  const lines = [
    `INFORME DE ENTRENAMIENTO${profile.name ? ` · ${profile.name}` : ""}`,
    `${date(report.from)} al ${date(report.to)}`,
    "",
    `Objetivo: ${goalLabel[profile.goal]} · ${profile.experience}`,
    `Peso: ${report.weightKg ? `${formatNumber(report.weightKg, 1)} kg` : "sin cargar"}${report.weightTrendPerWeek === null ? "" : ` (${signed(report.weightTrendPerWeek, 2)} kg/semana)`}`,
    `Lesiones: ${profile.injuries || "no declaró"}`,
    ...profileFacts(profile).map(([label, value]) => `${label}: ${value}`),
    `Entrenos: ${report.sessions} (${formatNumber(report.sessionsPerWeek, 1)} por semana)`,
    "",
    "FUERZA (1RM estimado)",
    ...report.exercises.slice(0, 15).map((item) => `- ${item.name}: ${item.lastOneRepMax ? `${formatNumber(item.lastOneRepMax)} kg` : `${item.lastTopSet.reps} reps`}${item.changePercent === null ? "" : ` (${signed(item.changePercent)}%)`}`),
    "",
    "SERIES POR SEMANA",
    ...report.muscles.map((item) => `- ${muscleLabel[item.muscle]}: ${formatNumber(item.setsPerWeek)}`),
    "",
    nutrition.daysLogged ? `COMIDA: ${formatNumber(nutrition.kcal ?? 0, 0)} kcal, ${nutrition.protein} g de proteína (promedio de ${nutrition.daysLogged} días completos)` : "COMIDA: sin datos",
    report.sleep.average === null ? "SUEÑO: sin datos" : `SUEÑO: ${formatNumber(report.sleep.average, 1)} h de promedio`,
    ...(report.pains.length ? ["MOLESTIAS", ...report.pains.map((item) => `- ${date(item.day)}: ${item.note}`)] : []),
  ];

  return lines.join("\n");
}

function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="avoid-break">
      <h2 className="mb-3 text-title3 font-semibold tracking-[-0.03em]">{title}</h2>
      {children}
      {note ? <p className="mt-2 text-footnote text-label-2">{note}</p> : null}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-footnote text-label-2">{label}</dt>
      <dd className="text-body font-semibold first-letter:uppercase">{value}</dd>
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-subhead text-label-2">{children}</p>;
}

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full border-collapse text-subhead">
      <thead>
        <tr className="hairline-b text-footnote text-label-2">
          {head.map((cell, index) => (
            <th key={cell || index} className={index === 0 ? "py-1.5 pr-2 text-left font-medium" : "py-1.5 pl-2 text-right font-medium"}>
              {cell}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row[0]} className="hairline-b">
            {row.map((cell, index) => (
              <td key={index} className={index === 0 ? "py-2 pr-2 text-left" : "py-2 pl-2 text-right whitespace-nowrap tabular-nums"}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
