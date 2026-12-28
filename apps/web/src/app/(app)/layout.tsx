import type { ReactNode } from "react";
import { RegisterServiceWorker } from "@/components/pwa/register-sw";
import { ProfileSheet } from "@/components/sheets/profile-sheet";
import { TrainingStoreProvider } from "@/lib/store/training-store";

/** Everything inside the app shares one store, so tabs and the live workout stay in sync. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <TrainingStoreProvider>
      <RegisterServiceWorker />
      {children}
      <ProfileSheet />
    </TrainingStoreProvider>
  );
}
