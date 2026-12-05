"use client";

import { useState, useSyncExternalStore } from "react";
import { Bell, BookOpenText, Camera } from "lucide-react";
import { useLanguage, type TranslationKey } from "@/lib/i18n";

const ONBOARDING_KEY = "ingat:onboarding-done";

type OnboardingStep = {
  icon: typeof Camera;
  titleKey: TranslationKey;
  textKey: TranslationKey;
};

const STEPS: OnboardingStep[] = [
  {
    icon: Camera,
    titleKey: "onboarding_step1_title",
    textKey: "onboarding_step1_text",
  },
  {
    icon: BookOpenText,
    titleKey: "onboarding_step2_title",
    textKey: "onboarding_step2_text",
  },
  {
    icon: Bell,
    titleKey: "onboarding_step3_title",
    textKey: "onboarding_step3_text",
  },
];

function subscribeNoop(): () => void {
  return () => undefined;
}

function getSnapshot(): string | null {
  return localStorage.getItem(ONBOARDING_KEY);
}

function getServerSnapshot(): undefined {
  return undefined;
}

export default function Onboarding() {
  const { t } = useLanguage();
  const [dismissed, setDismissed] = useState(false);
  const [step, setStep] = useState(0);
  const doneSnapshot = useSyncExternalStore(
    subscribeNoop,
    getSnapshot,
    getServerSnapshot
  );

  if (dismissed || doneSnapshot === undefined || doneSnapshot === "1") {
    return null;
  }

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;
  const Icon = current.icon;

  function finish() {
    localStorage.setItem(ONBOARDING_KEY, "1");
    setDismissed(true);
  }

  return (
    <div className="paid-overlay fixed inset-0 z-40 flex flex-col items-center justify-center gap-10 bg-krim px-6 py-10">
      <button
        type="button"
        onClick={finish}
        className="absolute right-4 top-4 rounded-xl px-4 py-3 text-sm font-semibold text-teks/80 underline-offset-4 transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2"
      >
        {t("onboarding_skip")}
      </button>

      <div className="flex items-center gap-2">
        {STEPS.map((_, index) => (
          <span
            key={index}
            className={`h-3 w-3 rounded-full transition-colors duration-200 ${
              index === step ? "bg-utama" : "bg-utama/30"
            }`}
          />
        ))}
      </div>

      <div
        key={step}
        className="step-swap flex flex-col items-center gap-6 text-center"
      >
        <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-biru to-hijau text-white shadow-lg">
          <Icon className="h-12 w-12" aria-hidden="true" />
        </div>
        <div className="space-y-3">
          <h2 className="text-3xl font-bold text-teks">{t(current.titleKey)}</h2>
          <p className="text-xl text-teks/70">{t(current.textKey)}</p>
        </div>
      </div>

      <div className="w-full max-w-sm">
        {isLast ? (
          <button
            type="button"
            onClick={finish}
            className="flex min-h-20 w-full items-center justify-center rounded-3xl bg-hijau-tua px-6 text-2xl font-bold text-white shadow-lg shadow-hijau-tua/30 transition duration-150 hover:bg-hijau-tua/90 active:scale-[0.97] focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2"
          >
            {t("onboarding_done")}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setStep(step + 1)}
            className="flex min-h-20 w-full items-center justify-center rounded-3xl bg-biru-tua px-6 text-2xl font-bold text-white shadow-lg shadow-biru-tua/30 transition duration-150 hover:bg-biru-tua/90 active:scale-[0.97] focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2"
          >
            {t("onboarding_next")}
          </button>
        )}
      </div>
    </div>
  );
}
