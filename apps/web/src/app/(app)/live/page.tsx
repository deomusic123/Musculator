import type { Metadata, Viewport } from "next";
import { LiveScreen } from "@/components/screens/live-screen";

export const metadata: Metadata = { title: "Entrenamiento en curso" };

export const viewport: Viewport = { themeColor: "#20262d" };

export default function LivePage() {
  return <LiveScreen />;
}
