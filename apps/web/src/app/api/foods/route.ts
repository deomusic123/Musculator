import { NextResponse } from "next/server";
import { commonFoods } from "@/lib/server/common-foods";
import { getFood, searchFoods } from "@/lib/server/db";
import { requireUser } from "@/lib/server/account";
import { failure } from "@/lib/server/http";

const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

const words = (text: string) => plain(text).match(/[a-z0-9]+/g) ?? [];

/** Compara desde el comienzo de cada palabra: "te" no trae "aceite" y "huevos" trae "Huevo duro". */
const starts = (word: string, typed: string) => [typed, typed.replace(/s$/, ""), typed.replace(/es$/, "")].some((form) => form.length > 0 && word.startsWith(form));

/** Los de todos los dias, en español. Si no hay ninguno, la tabla completa, que esta en ingles. */
export async function GET(request: Request) {
  try {
    await requireUser();
    const query = plain(new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 80);
    const typed = words(query);
    const common = commonFoods
      .filter(([, name]) => typed.every((part) => words(name).some((word) => starts(word, part))))
      // Primero los que empiezan con lo que se escribió.
      .sort(([, left], [, right]) => (typed[0] ? Number(starts(words(right)[0]!, typed[0])) - Number(starts(words(left)[0]!, typed[0])) : 0))
      .flatMap(([id, name, portion]) => {
        const food = getFood(id);
        return food ? [{ ...food, name, portion }] : [];
      });
    const rest = common.length === 0 && query.length >= 3 ? searchFoods(query, 15) : [];

    return NextResponse.json({ foods: [...common, ...rest.map((food) => ({ ...food, portion: 100 }))] });
  } catch (error) {
    return failure(error);
  }
}
