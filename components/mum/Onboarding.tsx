"use client";

import { useState, useSyncExternalStore } from "react";
import { Bell, BookOpenText, Camera } from "lucide-react";

const ONBOARDING_KEY = "ingat:onboarding-done";

type OnboardingStep = {
  icon: typeof Camera;
  title: string;
  text: string;
};

const STEPS: OnboardingStep[] = [
  {
    icon: Camera,
    title: "Ambil gambar surat atau bil",
    text: "Tekan butang hijau besar dan ambil gambar surat yang anda terima.",
  },
  {
    icon: BookOpenText,
    title: "Ingat-Ingat akan terangkan dalam bahasa mudah",
    text: "Tidak perlu baca surat yang susah. Kami baca dan terangkan untuk anda.",
  },
  {
    icon: Bell,
    title: "Anda akan dapat peringatan melalui Telegram",
    text: "Kami akan ingatkan anda sebelum tarikh akhir bayaran.",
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
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-10 bg-krim px-6 py-10">
      <div className="flex items-center gap-2">
        {STEPS.map((_, index) => (
          <span
            key={index}
            className={`h-3 w-3 rounded-full ${
              index === step ? "bg-utama" : "bg-utama/30"
            }`}
          />
        ))}
      </div>

      <div className="flex flex-col items-center gap-6 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-biru to-hijau text-white shadow-lg">
          <Icon className="h-12 w-12" aria-hidden="true" />
        </div>
        <div className="space-y-3">
          <h2 className="text-3xl font-bold text-teks">{current.title}</h2>
          <p className="text-xl text-teks/70">{current.text}</p>
        </div>
      </div>

      <div className="w-full max-w-sm">
        {isLast ? (
          <button
            type="button"
            onClick={finish}
            className="flex min-h-20 w-full items-center justify-center rounded-3xl bg-hijau px-6 text-2xl font-bold text-white shadow-lg shadow-hijau/30 transition-colors hover:bg-hijau/90 active:scale-[0.98]"
          >
            Faham, mula!
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setStep(step + 1)}
            className="flex min-h-20 w-full items-center justify-center rounded-3xl bg-utama px-6 text-2xl font-bold text-white shadow-lg shadow-utama/30 transition-colors hover:bg-utama/90 active:scale-[0.98]"
          >
            Seterusnya
          </button>
        )}
      </div>
    </div>
  );
}
