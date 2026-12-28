import type { Metadata } from "next";
import { NutritionScreen } from "@/components/screens/nutrition-screen";

export const metadata: Metadata = { title: "Nutrición" };

export default function NutritionPage() {
  return <NutritionScreen />;
}
