import type { Metadata } from "next";
import { TrainScreen } from "@/components/screens/train-screen";

export const metadata: Metadata = { title: "Entrenar" };

export default function TrainPage() {
  return <TrainScreen />;
}
