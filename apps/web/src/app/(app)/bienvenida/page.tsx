import type { Metadata } from "next";
import { Suspense } from "react";
import { Questionnaire } from "@/components/onboarding/questionnaire";

export const metadata: Metadata = { title: "Conozcámonos" };

export default function WelcomePage() {
  return (
    <Suspense>
      <Questionnaire />
    </Suspense>
  );
}
