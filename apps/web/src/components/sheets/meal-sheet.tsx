"use client";

import type { Meal, MealItem } from "@musculator/contracts";
import { mealTotals } from "@musculator/domain";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfidenceBadge, type Confidence } from "@/components/ui/confidence";
import { CountUp } from "@/components/ui/count-up";
import { FieldRow, SearchField } from "@/components/ui/controls";
import { IconPlus, IconTrash } from "@/components/ui/icons";
import { ListRow, ListSection } from "@/components/ui/list";
import { MealImage, Thumb } from "@/components/ui/object";
import { Analyzing, usePhotoPicker } from "@/components/ui/photo-button";
import { Sheet, SheetTextButton } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import type { PlateResult } from "@/lib/server/ai/meal";
import { newId, useTraining } from "@/lib/store/training-store";
import { formatNumber } from "@/lib/training/metrics";
import { cn } from "@/lib/ui/cn";
import { foodPicture, mealPictures } from "@/lib/ui/objects";
import { photoToBase64, postJson } from "@/lib/ui/photo";

type DraftItem = MealItem & { gramsMin?: number; gramsMax?: number; confidence?: Confidence };

export interface MealDraft {
  id: string;
  day: string;
  eatenAt: string;
  name: string;
  source: Meal["source"];
  items: DraftItem[];
  questions: string[];
  photo?: { base64: string; preview: string };
}

const originLabel = { usda: "Tabla USDA", ia: "Estimado por IA", manual: "Cargado a mano" } as const;
const round1 = (value: number) => Math.round(value * 10) / 10;

function mealName(date: Date) {
  const hour = date.getHours();

  return hour < 11 ? "Desayuno" : hour < 15 ? "Almuerzo" : hour < 20 ? "Merienda" : "Cena";
}

/** Hora real si es hoy; mediodia si se carga otro dia. */
function eatenAt(day: string, today: string) {
  return (day === today ? new Date() : new Date(`${day}T12:00:00`)).toISOString();
}

/** Todo cambia en proporcion a los gramos. */
function withGrams(item: DraftItem, grams: number): DraftItem {
  const ratio = item.grams > 0 ? grams / item.grams : 0;
  if (ratio === 0 || !Number.isFinite(ratio)) return item;

  return { ...item, grams, kcal: Math.round(item.kcal * ratio), protein: round1(item.protein * ratio), carbs: round1(item.carbs * ratio), fat: round1(item.fat * ratio), fiber: round1(item.fiber * ratio) };
}

/** Abrir una comida: por foto, a mano o una ya guardada. */
export function useMealSheet(day: string) {
  const { today, removeDoc } = useTraining();
  const toast = useToast();
  const [draft, setDraft] = useState<MealDraft | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const attempt = useRef(0);

  const analyze = async (photo: { base64: string; preview: string }, note = "") => {
    const current = ++attempt.current;
    setPreview(photo.preview);
    try {
      const plate = await postJson<PlateResult>("/api/ai/meal", { image: photo.base64, note });
      if (current !== attempt.current) return;
      setDraft({ id: newId(), day, eatenAt: eatenAt(day, today), name: plate.name, source: "photo", items: plate.items, questions: plate.questions, photo });
      setSaved(false);
    } catch (error) {
      if (current === attempt.current) toast((error as Error).message, "error");
    } finally {
      if (current === attempt.current) setPreview(null);
    }
  };

  const picker = usePhotoPicker((file) => {
    photoToBase64(file)
      .then((photo) => analyze(photo))
      .catch((error: Error) => toast(error.message, "error"));
  });
  const close = () => {
    attempt.current += 1;
    setDraft(null);
    setPreview(null);
  };

  return {
    openPhoto: picker.open,
    openManual: () => {
      setSaved(false);
      setDraft({ id: newId(), day, eatenAt: eatenAt(day, today), name: mealName(new Date()), source: "manual", items: [], questions: [] });
    },
    openMeal: (meal: Meal) => {
      setSaved(true);
      setDraft({ ...meal, questions: [] });
    },
    element: (
      <>
        {picker.element}
        <Sheet open={Boolean(preview)} onOpenChange={(open) => !open && close()} title="Reconociendo tu comida" size="large">
          {preview ? <Analyzing preview={preview} text="Mirando qué hay y cuánto…" /> : null}
        </Sheet>
        {draft && !preview ? (
          <MealEditor
            key={draft.id}
            draft={draft}
            saved={saved}
            onClose={close}
            onAgain={(note) => draft.photo && void analyze(draft.photo, note)}
            onDelete={() => {
              removeDoc("meal", draft.id);
              toast("Comida borrada");
              close();
            }}
          />
        ) : null}
      </>
    ),
  };
}

function MealEditor({ draft, saved, onClose, onAgain, onDelete }: { draft: MealDraft; saved: boolean; onClose: () => void; onAgain: (note: string) => void; onDelete: () => void }) {
  const { saveMeal } = useTraining();
  const toast = useToast();
  const [name, setName] = useState(draft.name);
  const [items, setItems] = useState(draft.items);
  const [note, setNote] = useState("");
  const [adding, setAdding] = useState(draft.items.length === 0);
  const totals = mealTotals([{ ...draft, items }]);
  const range = items.some((item) => item.gramsMin !== undefined)
    ? {
        low: Math.round(items.reduce((sum, item) => sum + (item.gramsMin !== undefined && item.grams > 0 ? (item.kcal * item.gramsMin) / item.grams : item.kcal), 0)),
        high: Math.round(items.reduce((sum, item) => sum + (item.gramsMax !== undefined && item.grams > 0 ? (item.kcal * item.gramsMax) / item.grams : item.kcal), 0)),
      }
    : null;
  const update = (index: number, next: DraftItem) => setItems((current) => current.map((item, position) => (position === index ? next : item)));

  const save = () => {
    saveMeal({
      id: draft.id,
      day: draft.day,
      eatenAt: draft.eatenAt,
      name: name.trim() || "Comida",
      source: draft.source,
      items: items.map(({ name: label, grams, kcal, protein, carbs, fat, fiber, foodId, origin }) => ({ name: label, grams, kcal, protein, carbs, fat, fiber, foodId, origin })),
    });
    toast(`${name.trim() || "Comida"} guardada: ${totals.kcal} kcal`);
    onClose();
  };

  return (
    <>
      <Sheet
        open
        onOpenChange={(open) => !open && onClose()}
        title={saved ? "Comida" : "Revisá y guardá"}
        size="large"
        leading={<SheetTextButton onClick={onClose}>Cancelar</SheetTextButton>}
        trailing={
          <SheetTextButton bold disabled={items.length === 0} onClick={save}>
            Guardar
          </SheetTextButton>
        }
      >
        <div className="grid grid-cols-1 gap-6 pt-1">
          <section>
            {draft.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={draft.photo.preview} alt="Foto de la comida" className="mb-5 max-h-[32dvh] w-full rounded-[28px] object-cover shadow-float" />
            ) : (
              <MealImage names={items.length > 0 ? mealPictures({ name, items }) : ["plato-vacio"]} className="mb-4 h-[190px]" />
            )}
            <p className="big-number -ml-1 text-[76px]">
              <CountUp value={totals.kcal} format={(value) => formatNumber(value, 0)} />
              <span className="ml-2 text-[24px] font-[560] tracking-[-0.03em] text-label-2">kcal</span>
            </p>
            {range && range.high > range.low ? (
              <p className="mt-2 text-callout font-[560]">
                Por la foto, entre {formatNumber(range.low, 0)} y {formatNumber(range.high, 0)}. <span className="font-normal text-label-2">Ajustá los gramos.</span>
              </p>
            ) : null}
            <div className="mt-4 grid grid-cols-3 gap-1.5">
              <Macro label="Proteína" value={totals.protein} main />
              <Macro label="Carbos" value={totals.carbs} />
              <Macro label="Grasas" value={totals.fat} />
            </div>
          </section>

          {draft.questions.length > 0 && draft.photo ? (
            <section className="grid grid-cols-1 gap-3 rounded-card bg-tint-soft p-4">
              <p className="text-headline font-semibold">Para afinar el cálculo</p>
              <ul className="grid gap-1 text-subhead">
                {draft.questions.map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ul>
              <div className="flex gap-2">
                <input
                  value={note}
                  maxLength={400}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Escribí la respuesta"
                  aria-label="Respuesta para afinar"
                  className="h-12 w-0 min-w-0 flex-1 rounded-full bg-fill-3 px-4 text-body outline-none placeholder:text-label-3"
                />
                <Button className="px-4" disabled={!note.trim()} onClick={() => onAgain(note.trim())}>
                  Recalcular
                </Button>
              </div>
            </section>
          ) : null}

          <ListSection>
            <FieldRow label="Nombre" value={name} maxLength={120} onChange={(event) => setName(event.target.value)} />
          </ListSection>

          <section className="grid gap-2">
            <h2 className="px-1 section-title">Alimentos</h2>
            {items.map((item, index) => (
              <FoodCard key={`${item.name}-${index}`} item={item} onChange={(next) => update(index, next)} onRemove={() => setItems((current) => current.filter((_, position) => position !== index))} />
            ))}
            <Button variant="tinted" block icon={<IconPlus size={18} strokeWidth={2.4} />} onClick={() => setAdding(true)}>
              Agregar alimento
            </Button>
          </section>

          {saved ? (
            <Button variant="destructive" block onClick={onDelete}>
              Borrar comida
            </Button>
          ) : null}
        </div>
      </Sheet>
      <FoodPicker open={adding} onClose={() => setAdding(false)} onPick={(item) => setItems((current) => [...current, item])} />
    </>
  );
}

function Macro({ label, value, main }: { label: string; value: number; main?: boolean | undefined }) {
  return (
    <div className={cn("rounded-[20px] px-3.5 py-2.5", main ? "white-tile" : "bg-grouped-2 shadow-card")}>
      <p className="text-footnote font-medium opacity-75">{label}</p>
      <p className="text-title3 font-semibold tracking-[-0.035em] tabular-nums">{formatNumber(value, 0)} g</p>
    </div>
  );
}

function FoodCard({ item, onChange, onRemove }: { item: DraftItem; onChange: (item: DraftItem) => void; onRemove: () => void }) {
  const [text, setText] = useState<string | null>(null);

  return (
    <div className="grid gap-2.5 rounded-group bg-grouped-2 p-3 shadow-card">
      <div className="flex items-start gap-3">
        <Thumb name={foodPicture(item.name)} />
        <div className="min-w-0 flex-1 self-center">
          <p className="text-callout leading-[20px] font-semibold tracking-[-0.015em]">{item.name}</p>
          <p className="mt-0.5 text-[14px] leading-[18px] text-label-2 tabular-nums">
            {formatNumber(item.kcal, 0)} kcal, {formatNumber(item.protein, 0)} g de proteína
          </p>
        </div>
        <button type="button" aria-label={`Quitar ${item.name}`} onClick={onRemove} className="pressable -mt-1 -mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-label-2">
          <IconTrash size={18} />
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-fill-3 px-2 py-0.5 text-caption1 font-medium text-label-2">{originLabel[item.origin]}</span>
          {item.confidence ? <ConfidenceBadge value={item.confidence} /> : null}
        </span>
        <label className="flex items-center gap-1.5 rounded-full bg-fill-3 px-4 shadow-card">
          <input
            aria-label={`Gramos de ${item.name}`}
            inputMode="numeric"
            value={text ?? String(Math.round(item.grams))}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => {
              const next = event.target.value.replace(/\D/g, "").slice(0, 4);
              setText(next);
              if (Number(next) > 0) onChange(withGrams(item, Number(next)));
            }}
            onBlur={() => setText(null)}
            className="h-11 w-12 bg-transparent text-right text-headline font-bold outline-none"
          />
          <span className="text-subhead text-label-2">g</span>
        </label>
      </div>
    </div>
  );
}

interface FoodRow {
  id: number;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  portion: number;
}

function FoodPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (item: DraftItem) => void }) {
  const toast = useToast();
  const { data } = useTraining();
  const [query, setQuery] = useState("");
  const [foods, setFoods] = useState<FoodRow[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "offline">("loading");
  const [custom, setCustom] = useState(false);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/foods?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error();
          setFoods(((await response.json()) as { foods: FoodRow[] }).foods);
          setState("ready");
        })
        .catch(() => {
          if (!controller.signal.aborted) setState("offline");
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  // Lo que mas se repite en el ultimo mes, con los gramos de la ultima vez.
  const usual = useMemo(() => {
    if (!open) return [];
    const counted = new Map<string, { item: MealItem; times: number }>();
    for (const meal of [...data.meals].sort((left, right) => right.eatenAt.localeCompare(left.eatenAt)).slice(0, 120)) {
      for (const item of meal.items) {
        const known = counted.get(item.name);
        if (known) known.times += 1;
        else counted.set(item.name, { item, times: 1 });
      }
    }
    return [...counted.values()].filter(({ times }) => times > 1).sort((left, right) => right.times - left.times).slice(0, 5).map(({ item }) => item);
  }, [data.meals, open]);

  const pickUsual = (item: MealItem) => {
    onPick({ ...item });
    toast(`${item.name}: ${Math.round(item.grams)} g`);
    onClose();
  };

  const pick = (food: FoodRow) => {
    onPick(withGrams({ name: food.name, grams: 100, kcal: food.kcal, protein: food.protein, carbs: food.carbs, fat: food.fat, fiber: food.fiber, foodId: food.id, origin: "usda" }, food.portion));
    toast(`${food.name}: ${food.portion} g`);
    setQuery("");
    onClose();
  };

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()} title="Agregar alimento" size="large">
      <div className="sticky top-0 z-10 -mx-5 bg-[#20262c] px-5 pt-1 pb-3">
        <SearchField value={query} onChange={setQuery} placeholder="Pollo, arroz, banana…" />
      </div>
      {custom ? (
        <CustomFood
          name={query}
          onPick={(item) => {
            onPick(item);
            setCustom(false);
            setQuery("");
            onClose();
          }}
        />
      ) : (
        <div className="grid gap-6">
          {!query && usual.length > 0 ? (
            <ListSection header="Lo de siempre">
              {usual.map((item) => (
                <ListRow key={item.name} leading={<Thumb name={foodPicture(item.name)} />} title={item.name} subtitle={`${formatNumber(item.grams, 0)} g, ${formatNumber(item.kcal, 0)} kcal`} chevron={false} onClick={() => pickUsual(item)} />
              ))}
            </ListSection>
          ) : null}
          <ListSection header={!query && usual.length > 0 ? "Todos" : undefined} footer={state === "offline" ? "Sin conexión: cargá el alimento a mano." : "Valores por 100 g de la tabla oficial USDA. Buscando en inglés aparecen más de 7.000."}>
            <ListRow title="Cargar a mano desde una etiqueta" onClick={() => setCustom(true)} />
            {state === "offline" ? null : foods.map((food) => <ListRow key={food.id} leading={<Thumb name={foodPicture(food.name)} />} title={food.name} subtitle={`${formatNumber(food.kcal, 0)} kcal, ${formatNumber(food.protein)} g de proteína`} chevron={false} onClick={() => pick(food)} />)}
          </ListSection>
          {state === "ready" && foods.length === 0 ? <p className="text-center text-subhead text-label-2">Sin resultados para “{query}”.</p> : null}
        </div>
      )}
    </Sheet>
  );
}

function CustomFood({ name: initial, onPick }: { name: string; onPick: (item: DraftItem) => void }) {
  const toast = useToast();
  const [name, setName] = useState(initial);
  const [values, setValues] = useState({ grams: "", kcal: "", protein: "", carbs: "", fat: "" });
  const read = (text: string) => Number(text.replace(",", ".") || "0");
  const field = (key: keyof typeof values, label: string, unit: string) => (
    <FieldRow label={label} inputMode="decimal" placeholder={unit} value={values[key]} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} />
  );

  const add = () => {
    const [grams, kcal, protein, carbs, fat] = [read(values.grams), read(values.kcal), read(values.protein), read(values.carbs), read(values.fat)];
    if (!name.trim() || !(grams > 0 && grams <= 5000) || !(kcal >= 0 && kcal <= 900) || [protein, carbs, fat].some((value) => !(value >= 0 && value <= 100))) {
      toast("Completá nombre, gramos y valores por 100 g", "error");
      return;
    }
    onPick(withGrams({ name: name.trim().slice(0, 120), grams: 100, kcal, protein, carbs, fat, fiber: 0, foodId: null, origin: "manual" }, grams));
  };

  return (
    <div className="grid gap-6">
      <ListSection header="Lo que comiste">
        <FieldRow label="Nombre" value={name} maxLength={120} onChange={(event) => setName(event.target.value)} />
        {field("grams", "Cantidad", "gramos")}
      </ListSection>
      <ListSection header="Cada 100 g, según la etiqueta">
        {field("kcal", "Calorías", "kcal")}
        {field("protein", "Proteína", "g")}
        {field("carbs", "Carbos", "g")}
        {field("fat", "Grasas", "g")}
      </ListSection>
      <Button size="lg" block onClick={add}>
        Agregar
      </Button>
    </div>
  );
}
