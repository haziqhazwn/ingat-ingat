"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import useEmblaCarousel from "embla-carousel-react";
import {
  ArrowLeft,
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
const SLIDE_COUNT = 5;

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
  const stepRef = useRef(0);

  // Swipe is blocked on the language slide (index 0): the user must tap a
  // language button to move on, matching the original hand-rolled behaviour.
  const watchDrag = useCallback(() => stepRef.current > 0, []);

  const [emblaRef, emblaApi] = useEmblaCarousel(
    useMemo(() => ({ watchDrag }), [watchDrag])
  );

  const doneSnapshot = useSyncExternalStore(
    subscribeNoop,
    getSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => {
      const snap = emblaApi.selectedScrollSnap();
      stepRef.current = snap;
      setStep(snap);
    };
    emblaApi.on("select", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi]);

  // Desktop: arrow keys navigate (right is blocked on the language slide).
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (!emblaApi) return;
      event.preventDefault();
      if (
        event.key === "ArrowRight" &&
        stepRef.current > 0 &&
        stepRef.current < SLIDE_COUNT - 1
      ) {
        emblaApi.scrollNext();
      } else if (event.key === "ArrowLeft" && stepRef.current > 0) {
        emblaApi.scrollPrev();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [emblaApi]);

  if (dismissed || doneSnapshot === undefined || doneSnapshot === "1") {
    return null;
  }

  const isLanguageStep = step === 0;
  const isLast = step === SLIDE_COUNT - 1;
  const showSkip = !isLanguageStep && !isLast;

  function finish() {
    localStorage.setItem(ONBOARDING_KEY, "1");
    setDismissed(true);
  }

  function chooseLanguage(lang: Language) {
    setLang(lang);
    emblaApi?.scrollTo(1);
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

      <div
        ref={emblaRef}
        className="flex flex-1 select-none flex-col overflow-hidden"
        style={{ touchAction: "pan-y" }}
      >
        <div className="flex h-full w-full">
          {Array.from({ length: SLIDE_COUNT }, (_, index) => {
            const isLanguage = index === 0;
            const slide = STEPS[index - 1];
            const Icon = isLanguage ? Languages : slide.icon;
            return (
              <div
                key={index}
                className="flex w-full shrink-0 items-center justify-center"
                inert={index !== step}
              >
                <div
                  className={`onboarding-content flex flex-col items-center gap-6 text-center ${
                    index === step
                      ? "scale-100 opacity-100"
                      : "scale-95 opacity-40"
                  }`}
                >
                  <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-biru to-hijau text-white shadow-lg">
                    <Icon className="h-12 w-12" aria-hidden="true" />
                  </div>
                  {isLanguage ? (
                    <div className="space-y-2">
                      <h2 className="text-3xl font-bold leading-tight tracking-tight text-teks">
                        Pilih bahasa anda
                      </h2>
                      <p className="text-xl text-teks/80">
                        Choose your language
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <h2 className="text-3xl font-bold leading-tight tracking-tight text-teks">
                        {t(slide.titleKey)}
                      </h2>
                      <p className="text-xl text-teks/80">{t(slide.textKey)}</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col items-center gap-8">
        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: SLIDE_COUNT }, (_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => emblaApi?.scrollTo(index)}
              aria-label={`Slide ${index + 1} / ${SLIDE_COUNT}`}
              aria-current={index === step}
              className="flex h-7 items-center justify-center px-1 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2"
            >
              <span
                className={`onboarding-dot block h-2.5 rounded-full ${
                  index === step ? "w-6 bg-utama" : "w-2.5 bg-utama/30"
                }`}
              />
            </button>
          ))}
        </div>

        <div className="w-full max-w-sm space-y-3">
          {isLanguageStep ? (
            <>
              <button
                type="button"
                onClick={() => chooseLanguage("bm")}
                className={`flex min-h-16 w-full items-center justify-center gap-4 rounded-3xl bg-white px-6 text-2xl font-semibold text-teks shadow-sm ring-1 ring-biru/30 transition duration-150 hover:bg-biru-lembut/60 active:scale-[0.97] ${FOCUS_RING}`}
              >
                <span className="text-3xl" aria-hidden="true">
                  🇲🇾
                </span>
                Bahasa Melayu
              </button>
              <button
                type="button"
                onClick={() => chooseLanguage("en")}
                className={`flex min-h-16 w-full items-center justify-center gap-4 rounded-3xl bg-white px-6 text-2xl font-semibold text-teks shadow-sm ring-1 ring-biru/30 transition duration-150 hover:bg-biru-lembut/60 active:scale-[0.97] ${FOCUS_RING}`}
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
              className={`flex min-h-20 w-full items-center justify-center gap-3 rounded-3xl bg-hijau-tua px-6 text-2xl font-semibold text-white shadow-lg shadow-hijau-tua/30 transition duration-150 hover:bg-hijau-tua/90 active:scale-[0.97] ${FOCUS_RING}`}
            >
              {t("onboarding_start")}
              <ArrowRight className="h-7 w-7" aria-hidden="true" />
            </button>
          ) : (
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => emblaApi?.scrollTo(step - 1)}
                className={`flex min-h-16 flex-1 items-center justify-center gap-2 rounded-3xl bg-white px-4 text-xl font-semibold text-biru-tua ring-1 ring-biru/30 transition duration-150 hover:bg-biru-lembut/60 active:scale-[0.97] ${FOCUS_RING}`}
              >
                <ArrowLeft className="h-6 w-6" aria-hidden="true" />
                {t("back")}
              </button>
              <button
                type="button"
                onClick={() => emblaApi?.scrollTo(step + 1)}
                className={`press flex min-h-16 flex-[1.4] items-center justify-center gap-2 rounded-3xl bg-biru-tua px-4 text-xl font-semibold text-white shadow-lg shadow-biru-tua/30 transition duration-150 hover:bg-biru-tua/90 active:scale-[0.97] ${FOCUS_RING}`}
              >
                {t("onboarding_next")}
                <ArrowRight className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
