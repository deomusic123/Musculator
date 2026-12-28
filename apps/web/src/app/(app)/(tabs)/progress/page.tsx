import type { Metadata } from "next";
import { ProgressScreen } from "@/components/screens/progress-screen";

export const metadata: Metadata = { title: "Progreso" };

export default function ProgressPage() {
  return <ProgressScreen />;
}
