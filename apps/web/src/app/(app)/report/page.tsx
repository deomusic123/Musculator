import type { Metadata } from "next";
import { ReportScreen } from "@/components/screens/report-screen";

export const metadata: Metadata = { title: "Informe para el entrenador" };

export default function ReportPage() {
  return <ReportScreen />;
}
