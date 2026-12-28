import type { ReactNode } from "react";
import { AthletesSheet } from "@/components/sheets/athletes-sheet";
import { getSetupChecklist } from "@/lib/platform/setup";
import { TrainingStoreProvider } from "@/lib/store/training-store";

/** Everything inside the app shares one store, so tabs and the live workout stay in sync. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <TrainingStoreProvider>
      {children}
      <AthletesSheet integrations={getSetupChecklist()} />
    </TrainingStoreProvider>
  );
}
