import { NextResponse } from "next/server";
import { commonFoods } from "@/lib/server/common-foods";
import { getFood, searchFoods } from "@/lib/server/db";
import { failure } from "@/lib/server/http";

const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** Primero los de todos los dias en español; despues la tabla completa, que esta en ingles. */
export async function GET(request: Request) {
  try {
    const query = plain(new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 80);
    const words = query.split(/\s+/).filter(Boolean);
    const common = commonFoods
      .filter(([, name]) => words.every((word) => plain(name).includes(word)))
      .slice(0, 100)
      .flatMap(([id, name, portion]) => {
        const food = getFood(id);
        return food ? [{ ...food, name, portion }] : [];
      });
    const ids = new Set(common.map((food) => food.id));
    const rest = query.length >= 3 ? searchFoods(query, 15).filter((food) => !ids.has(food.id)) : [];

    return NextResponse.json({ foods: [...common, ...rest.map((food) => ({ ...food, portion: 100 }))] });
  } catch (error) {
    return failure(error);
  }
}
