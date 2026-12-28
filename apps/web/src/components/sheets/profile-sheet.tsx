"use client";

import type { Profile } from "@musculator/contracts";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { FieldRow, SegmentedControl, TextAreaRow } from "@/components/ui/controls";
import { ListRow, ListSection } from "@/components/ui/list";
import { ActionSheet, Sheet, SheetTextButton } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { forgetDevice } from "@/lib/ui/notifications";
import { useTraining } from "@/lib/store/training-store";
import { formatNumber } from "@/lib/training/metrics";

export function ProfileSheet() {
  const { profileOpen, setProfileOpen, data } = useTraining();

  return profileOpen ? <ProfileForm key={JSON.stringify(data.profile)} open={profileOpen} onClose={() => setProfileOpen(false)} /> : null;
}

const numeric = (text: string, min: number, max: number) => {
  const value = Number(text.replace(",", "."));

  return text.trim() === "" ? null : value >= min && value <= max ? value : undefined;
};

function ProfileForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, targets, pending, saveProfile, refresh } = useTraining();
  const toast = useToast();
  const router = useRouter();
  const [profile, setProfile] = useState(data.profile);
  const [birth, setBirth] = useState(profile.birthYear?.toString() ?? "");
  const [height, setHeight] = useState(profile.heightCm?.toString() ?? "");
  const [weight, setWeight] = useState(profile.weightKg?.toString().replace(".", ",") ?? "");
  const [leaving, setLeaving] = useState(false);
  const patch = (change: Partial<Profile>) => setProfile((current) => ({ ...current, ...change }));

  const save = () => {
    const birthYear = numeric(birth, 1920, 2020);
    const heightCm = numeric(height, 120, 230);
    const weightKg = numeric(weight, 30, 300);
    if (birthYear === undefined || heightCm === undefined || weightKg === undefined) {
      toast("Revisá año de nacimiento, altura (cm) y peso (kg)", "error");
      return;
    }
    saveProfile({ ...profile, name: profile.name.trim(), injuries: profile.injuries.trim(), birthYear: birthYear === null ? null : Math.round(birthYear), heightCm, weightKg });
    toast("Perfil guardado");
    onClose();
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `musculator-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const leave = async () => {
    // Antes de salir: este telefono deja de recibir los avisos de la cuenta.
    await forgetDevice();
    await fetch("/api/login", { method: "DELETE" }).catch(() => undefined);
    window.localStorage.clear();
    if ("caches" in window) await Promise.all((await caches.keys()).map((key) => caches.delete(key)));
    window.location.assign("/sign-in");
  };

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => !next && onClose()}
        title="Perfil"
        size="large"
        leading={<SheetTextButton onClick={onClose}>Cancelar</SheetTextButton>}
        trailing={
          <SheetTextButton bold onClick={save}>
            Guardar
          </SheetTextButton>
        }
      >
        <div className="grid gap-6 pt-1">
          <ListSection footer="Lugar, equipo, salud, descanso y comida. Con eso se arma tu plan.">
            <ListRow
              title="Repasar el cuestionario"
              onClick={() => {
                onClose();
                router.push("/bienvenida");
              }}
            />
          </ListSection>

          <ListSection>
            <ListRow
              title="Notificaciones"
              subtitle="Descanso, agua, comidas, entrenos y más"
              onClick={() => {
                onClose();
                router.push("/notificaciones");
              }}
            />
          </ListSection>

          <ListSection header="Tus datos" footer="Se usan para calcular calorías, proteína y agua.">
            <FieldRow label="Nombre" value={profile.name} maxLength={60} placeholder="Opcional" onChange={(event) => patch({ name: event.target.value })} />
            <FieldRow label="Nacimiento" inputMode="numeric" value={birth} placeholder="Año" onChange={(event) => setBirth(event.target.value)} />
            <FieldRow label="Altura" inputMode="decimal" value={height} placeholder="cm" onChange={(event) => setHeight(event.target.value)} />
            <FieldRow label="Peso" inputMode="decimal" value={weight} placeholder="kg" onChange={(event) => setWeight(event.target.value)} />
          </ListSection>

          <Choice label="Sexo (para la fórmula de calorías)">
            <SegmentedControl<"m" | "f" | "none">
              value={profile.sex ?? "none"}
              onChange={(value) => patch({ sex: value === "none" ? null : value })}
              options={[
                { value: "m", label: "Hombre" },
                { value: "f", label: "Mujer" },
                { value: "none", label: "Sin elegir" },
              ]}
            />
          </Choice>
          <Choice label="Objetivo">
            <SegmentedControl<Profile["goal"]>
              value={profile.goal}
              onChange={(goal) => patch({ goal })}
              options={[
                { value: "volumen", label: "Volumen" },
                { value: "mantenimiento", label: "Mantener" },
                { value: "definicion", label: "Definir" },
                { value: "fuerza", label: "Fuerza" },
              ]}
            />
          </Choice>
          <Choice label="Experiencia">
            <SegmentedControl<Profile["experience"]>
              value={profile.experience}
              onChange={(experience) => patch({ experience })}
              options={[
                { value: "principiante", label: "Principiante" },
                { value: "intermedio", label: "Intermedio" },
                { value: "avanzado", label: "Avanzado" },
              ]}
            />
          </Choice>
          <Choice label="Movimiento del día, contando el gimnasio">
            <SegmentedControl<Profile["activity"]>
              value={profile.activity}
              onChange={(activity) => patch({ activity })}
              options={[
                { value: "baja", label: "Poco" },
                { value: "media", label: "Medio" },
                { value: "alta", label: "Mucho" },
              ]}
            />
          </Choice>
          <Choice label="Entrenos por semana">
            <SegmentedControl<string>
              value={String(profile.daysPerWeek)}
              onChange={(value) => patch({ daysPerWeek: Number(value) })}
              options={["1", "2", "3", "4", "5", "6", "7"].map((value) => ({ value, label: value }))}
            />
          </Choice>

          <ListSection header="Lesiones o cuidados" footer="La IA y el informe para tu entrenador lo tienen en cuenta.">
            <TextAreaRow label="Por ejemplo: hombro derecho, evitar press militar" maxLength={400} value={profile.injuries} onChange={(event) => patch({ injuries: event.target.value })} />
          </ListSection>

          {targets ? (
            <ListSection header="Tus objetivos diarios" footer="Fórmula de Mifflin-St Jeor. Es un punto de partida: se corrige mirando cómo se mueve tu peso.">
              <ListRow title="Calorías" value={`${formatNumber(targets.kcal, 0)} kcal`} />
              <ListRow title="Proteína" value={`${targets.protein} g`} />
              <ListRow title="Carbohidratos" value={`${targets.carbs} g`} />
              <ListRow title="Grasas" value={`${targets.fat} g`} />
            </ListSection>
          ) : null}

          <ListSection header="Tu app" footer={data.ai.enabled ? "El gasto de IA es una estimación por uso. Al llegar al tope se pausa hasta el mes siguiente." : "La IA se activa cargando la clave en el servidor."}>
            <ListRow title="Informe para mi entrenador" href="/report" />
            <ListRow title="IA este mes" value={data.ai.enabled ? `USD ${formatNumber(data.ai.spentUsd, 2)} de ${formatNumber(data.ai.limitUsd, 0)}` : "Sin activar"} />
            <ListRow title="Cambios sin enviar" value={pending} {...(pending ? { onClick: () => void refresh(), chevron: false } : {})} />
            <ListRow title="Descargar todos mis datos" chevron={false} onClick={download} />
            {data.account ? <ListRow title="Cuenta" subtitle={<span className="break-all">{data.account.email}</span>} /> : null}
            <ListRow title="Cerrar sesión" destructive chevron={false} onClick={() => setLeaving(true)} />
          </ListSection>
        </div>
      </Sheet>
      <ActionSheet
        open={leaving}
        onOpenChange={setLeaving}
        message={pending ? `Tenés ${pending} cambios sin enviar y se van a perder.` : "Tus datos quedan guardados en el servidor."}
        actions={[{ label: "Cerrar sesión", destructive: true, onSelect: () => void leave() }]}
      />
    </>
  );
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="grid gap-1.5">
      <h2 className="px-1 section-title">{label}</h2>
      {children}
    </section>
  );
}
