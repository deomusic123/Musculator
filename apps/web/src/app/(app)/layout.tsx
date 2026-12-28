import type { ReactNode } from "react";
import { OnboardingGate } from "@/components/onboarding/gate";
import { RegisterServiceWorker } from "@/components/pwa/register-sw";
import { ReminderBridge } from "@/components/reminders/bridge";
import { ProfileSheet } from "@/components/sheets/profile-sheet";
import { TrainingStoreProvider } from "@/lib/store/training-store";

/** Everything inside the app shares one store, so tabs and the live workout stay in sync. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <TrainingStoreProvider>
      <RegisterServiceWorker />
      <OnboardingGate>{children}</OnboardingGate>
      <ReminderBridge />
      <ProfileSheet />
    </TrainingStoreProvider>
  );
}
