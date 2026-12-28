"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState, type FormEvent } from "react";
import { FieldRow, TextAreaRow } from "@/components/ui/controls";
import { IconCheck, IconCloud, IconGear, IconPerson, IconPlus } from "@/components/ui/icons";
import { ListRow, ListSection, RowIcon } from "@/components/ui/list";
import { Sheet, SheetTextButton } from "@/components/ui/sheet";
import type { SetupCheck } from "@/lib/platform/setup";
import { useTraining } from "@/lib/store/training-store";
import { athleteBiometrics, formatNumber, initials, mesocycleWeek } from "@/lib/training/metrics";

const FORM_ID = "new-athlete-form";

export function AthletesSheet({ integrations }: { integrations: SetupCheck[] }) {
  const { athletesOpen, setAthletesOpen, clients, selectedClient, selectClient, createClient, isCreatingClient, storage } =
    useTraining();
  const [view, setView] = useState<"list" | "create">("list");
  const [form, setForm] = useState({ fullName: "", goal: "", notes: "" });

  const close = (open: boolean) => {
    setAthletesOpen(open);

    if (!open) {
      setView("list");
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    const created = await createClient({
      fullName: form.fullName.trim(),
      goal: form.goal.trim() || undefined,
      notes: form.notes.trim() || undefined,
    });

    if (created) {
      setForm({ fullName: "", goal: "", notes: "" });
      setView("list");
    }
  };

  const bio = athleteBiometrics(selectedClient);
  const readyCount = integrations.filter((item) => item.ready).length;

  return (
    <Sheet
      open={athletesOpen}
      onOpenChange={close}
      size="large"
      title={view === "create" ? "Nuevo atleta" : "Atletas"}
      leading={view === "create" ? <SheetTextButton onClick={() => setView("list")}>Cancelar</SheetTextButton> : undefined}
      trailing={
        view === "create" ? (
          <SheetTextButton type="submit" form={FORM_ID} bold disabled={isCreatingClient || form.fullName.trim().length < 2}>
            {isCreatingClient ? "Creando…" : "Crear"}
          </SheetTextButton>
        ) : (
          <SheetTextButton bold onClick={() => close(false)}>
            Listo
          </SheetTextButton>
        )
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {view === "list" ? (
          <motion.div
            key="list"
            initial={{ x: -40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -40, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            className="grid gap-7 pt-2"
          >
            {selectedClient ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#5ee2a8] to-[#0a8f5a] text-title1 font-semibold text-white">
                  {initials(selectedClient.fullName)}
                </span>
                <div>
                  <p className="text-title2 font-bold">{selectedClient.fullName}</p>
                  <p className="mt-0.5 text-subhead text-label-2">{selectedClient.goal ?? "Sin objetivo definido"}</p>
                </div>
                <div className="grid w-full grid-cols-4 overflow-hidden rounded-group bg-grouped-2">
                  {[
                    { label: "Edad", value: bio.age ? `${bio.age}` : "—" },
                    { label: "Altura", value: bio.heightM ? `${formatNumber(bio.heightM, 2)} m` : "—" },
                    { label: "Peso", value: bio.weightKg ? `${formatNumber(bio.weightKg)} kg` : "—" },
                    { label: "Semana", value: `${mesocycleWeek(selectedClient)}/6` },
                  ].map((item, index) => (
                    <div key={item.label} className={index > 0 ? "border-l-[0.5px] border-separator py-3" : "py-3"}>
                      <p className="text-caption1 text-label-2">{item.label}</p>
                      <p className="numeric mt-0.5 text-headline font-semibold">{item.value}</p>
                    </div>
                  ))}
                </div>
                {!bio.age && !bio.weightKg ? (
                  <p className="px-4 text-footnote text-label-2">
                    Escribí edad, altura y peso en las notas del atleta (ej. “27 años, 1.75 m, 78 kg”).
                  </p>
                ) : null}
              </div>
            ) : null}

            <ListSection
              header="Mis atletas"
              footer={
                storage === "noop"
                  ? "Vista previa: configurá Supabase para guardar atletas e historial."
                  : "Cada atleta tiene su propio historial y métricas."
              }
            >
              {clients.map((client) => (
                <ListRow
                  key={client.id}
                  onClick={() => selectClient(client.id)}
                  chevron={false}
                  leading={
                    <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-fill-2 text-footnote font-semibold text-label-2">
                      {initials(client.fullName)}
                    </span>
                  }
                  title={client.fullName}
                  subtitle={client.goal}
                  trailing={
                    client.id === selectedClient?.id ? <IconCheck size={20} strokeWidth={2.4} className="text-tint" /> : null
                  }
                />
              ))}
              <ListRow
                onClick={() => setView("create")}
                chevron={false}
                leading={
                  <RowIcon color="var(--tint)">
                    <IconPlus size={18} strokeWidth={2.4} />
                  </RowIcon>
                }
                title={<span className="text-tint">Nuevo atleta</span>}
              />
            </ListSection>

            <ListSection header="Cuenta">
              <ListRow
                href="/sign-in"
                leading={
                  <RowIcon color="var(--blue)">
                    <IconPerson size={18} strokeWidth={2} />
                  </RowIcon>
                }
                title="Iniciar sesión"
              />
              <ListRow
                leading={
                  <RowIcon color={storage === "supabase" ? "var(--green)" : "var(--orange)"}>
                    <IconCloud size={18} strokeWidth={2} />
                  </RowIcon>
                }
                title="Sincronización"
                value={storage === "supabase" ? "Activa" : "Vista previa"}
              />
            </ListSection>

            <ListSection header="Diagnóstico" footer={`${readyCount} de ${integrations.length} integraciones listas.`}>
              {integrations.map((item) => (
                <ListRow
                  key={item.key}
                  leading={
                    <RowIcon color="var(--gray)">
                      <IconGear size={18} strokeWidth={2} />
                    </RowIcon>
                  }
                  title={item.label}
                  subtitle={item.scope}
                  trailing={
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: item.ready ? "var(--green)" : "var(--orange)" }}
                      aria-label={item.ready ? "Listo" : "Pendiente"}
                    />
                  }
                />
              ))}
            </ListSection>
          </motion.div>
        ) : (
          <motion.form
            key="create"
            id={FORM_ID}
            onSubmit={submit}
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            className="grid gap-7 pt-2"
          >
            <ListSection>
              <FieldRow
                label="Nombre"
                autoFocus
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
                placeholder="Nombre y apellido"
                value={form.fullName}
                onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))}
              />
              <FieldRow
                label="Objetivo"
                maxLength={160}
                placeholder="Hipertrofia, fuerza…"
                value={form.goal}
                onChange={(event) => setForm((current) => ({ ...current, goal: event.target.value }))}
              />
            </ListSection>
            <ListSection header="Notas" footer="Incluí edad, altura y peso para completar el perfil automáticamente.">
              <TextAreaRow
                label="Ej: 27 años, 1.75 m, 78 kg. Lesión previa en hombro."
                maxLength={240}
                value={form.notes}
                onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
              />
            </ListSection>
          </motion.form>
        )}
      </AnimatePresence>
    </Sheet>
  );
}
