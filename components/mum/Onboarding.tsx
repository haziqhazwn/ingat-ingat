"use client";

import { useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  Camera,
  HeartHandshake,
  Languages,
  Send,
  Volume2,
} from "lucide-react";
import { useLanguage, type Language, type TranslationKey } from "@/lib/i18n";
import AnimatedBackground from "@/components/onboarding/AnimatedBackground";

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
    icon: Volume2,
    titleKey: "onboarding_step2_title",
    textKey: "onboarding_step2_text",
  },
  {
    icon: Send,
    titleKey: "onboarding_step3_title",
    textKey: "onboarding_step3_text",
  },
  {
    icon: HeartHandshake,
    titleKey: "onboarding_step4_title",
    textKey: "onboarding_step4_text",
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

const FOCUS_RING =
  "focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2";

export default function Onboarding() {
  const { t, setLang } = useLanguage();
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

  const isLanguageStep = step === 0;
  const slide = STEPS[step - 1];
  const isLast = step === STEPS.length;
  const showSkip = !isLanguageStep && !isLast;
  const totalSteps = STEPS.length + 1;
  const Icon = isLanguageStep ? Languages : slide.icon;

  function finish() {
    localStorage.setItem(ONBOARDING_KEY, "1");
    setDismissed(true);
  }

  function chooseLanguage(lang: Language) {
    setLang(lang);
    setStep(1);
  }

  return (
    <div className="paid-overlay fixed inset-0 z-40 flex flex-col bg-krim px-6 pt-10 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
      <AnimatedBackground />
      {showSkip && (
        <button
          type="button"
          onClick={finish}
          className="absolute right-4 top-4 rounded-xl px-4 py-3 text-sm font-semibold text-teks/80 underline-offset-4 transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2"
        >
          {t("onboarding_skip")}
        </button>
      )}

      <div className="flex flex-1 flex-col items-center justify-center">
        <div
          key={step}
          className="step-swap flex flex-col items-center gap-6 text-center"
        >
          <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-biru to-hijau text-white shadow-lg">
            <Icon className="h-12 w-12" aria-hidden="true" />
          </div>
          {isLanguageStep ? (
            <div className="space-y-2">
              <h2 className="text-3xl font-bold text-teks">Pilih bahasa anda</h2>
              <p className="text-xl text-teks/70">Choose your language</p>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="text-3xl font-bold text-teks">
                {t(slide.titleKey)}
              </h2>
              <p className="text-xl text-teks/70">{t(slide.textKey)}</p>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col items-center gap-8">
        <div className="flex items-center gap-2.5">
          {Array.from({ length: totalSteps }, (_, index) => (
            <span
              key={index}
              className={`h-3 w-3 rounded-full transition-colors duration-200 ${
                index === step ? "bg-utama" : "bg-utama/30"
              }`}
            />
          ))}
        </div>

        <div className="w-full max-w-sm space-y-3">
          {isLanguageStep ? (
            <>
              <button
                type="button"
                onClick={() => chooseLanguage("bm")}
                className={`flex min-h-16 w-full items-center justify-center gap-4 rounded-3xl bg-white px-6 text-2xl font-bold text-teks shadow-sm ring-1 ring-biru/30 transition duration-150 hover:bg-biru-lembut/60 active:scale-[0.97] ${FOCUS_RING}`}
              >
                <span className="text-3xl" aria-hidden="true">
                  🇲🇾
                </span>
                Bahasa Melayu
              </button>
              <button
                type="button"
                onClick={() => chooseLanguage("en")}
                className={`flex min-h-16 w-full items-center justify-center gap-4 rounded-3xl bg-white px-6 text-2xl font-bold text-teks shadow-sm ring-1 ring-biru/30 transition duration-150 hover:bg-biru-lembut/60 active:scale-[0.97] ${FOCUS_RING}`}
              >
                <span className="text-3xl" aria-hidden="true">
                  🇬🇧
                </span>
                English
              </button>
            </>
          ) : isLast ? (
            <button
              type="button"
              onClick={finish}
              className={`flex min-h-20 w-full items-center justify-center gap-3 rounded-3xl bg-hijau-tua px-6 text-2xl font-bold text-white shadow-lg shadow-hijau-tua/30 transition duration-150 hover:bg-hijau-tua/90 active:scale-[0.97] ${FOCUS_RING}`}
            >
              {t("onboarding_start")}
              <ArrowRight className="h-7 w-7" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className={`flex min-h-20 w-full items-center justify-center gap-3 rounded-3xl bg-biru-tua px-6 text-2xl font-bold text-white shadow-lg shadow-biru-tua/30 transition duration-150 hover:bg-biru-tua/90 active:scale-[0.97] ${FOCUS_RING}`}
            >
              {t("onboarding_next")}
              <ArrowRight className="h-7 w-7" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
