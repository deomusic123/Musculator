import type { Metadata, Viewport } from "next";
import { LiveScreen } from "@/components/screens/live-screen";

export const metadata: Metadata = { title: "Entrenamiento en curso" };

export const viewport: Viewport = { themeColor: "#000000" };

export default function LivePage() {
  return <LiveScreen />;
}
