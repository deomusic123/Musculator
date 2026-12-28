import type { Metadata } from "next";
import { RemindersScreen } from "@/components/screens/reminders-screen";

export const metadata: Metadata = { title: "Notificaciones" };

export default function RemindersPage() {
  return <RemindersScreen />;
}
