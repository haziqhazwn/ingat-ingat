"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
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
const SLIDE_COUNT = 5;
const DRAG_ACTIVATION_PX = 10;
const DRAG_RUBBER_BAND = 0.25;
const RELEASE_DISTANCE_RATIO = 0.2;
const RELEASE_VELOCITY_PX_PER_MS = 0.5;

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

function currentOffsetPx(track: HTMLElement): number {
  const style = getComputedStyle(track);
  if (style.transform && style.transform !== "none") {
    try {
      return new DOMMatrixReadOnly(style.transform).m41;
    } catch {
      return 0;
    }
  }
  return 0;
}

type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  base: number;
  active: boolean;
  samples: { x: number; t: number }[];
};

const FOCUS_RING =
  "focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2";

export default function Onboarding() {
  const { t, setLang } = useLanguage();
  const [dismissed, setDismissed] = useState(false);
  const [step, setStep] = useState(0);
  const stepRef = useRef(0);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<DragState | null>(null);
  const doneSnapshot = useSyncExternalStore(
    subscribeNoop,
    getSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    if (doneSnapshot === undefined || doneSnapshot === "1") return;
    const track = trackRef.current;
    if (!track) return;

    const apply = () => {
      track.style.transition = "none";
      track.style.transform = `translateX(${-stepRef.current * track.clientWidth}px)`;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(track);
    return () => observer.disconnect();
  }, [doneSnapshot]);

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

  function snapTo(target: number) {
    const track = trackRef.current;
    if (!track) return;
    const width = track.clientWidth;
    const delta = Math.abs(-target * width - currentOffsetPx(track));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches;
    const duration = reduced
      ? 0
      : Math.min(320, Math.max(160, 90 + delta * 0.35));
    track.style.transition = `transform ${duration}ms var(--ease-out)`;
    track.style.transform = `translateX(${-target * width}px)`;
    stepRef.current = target;
    if (target !== step) setStep(target);
  }

  function chooseLanguage(lang: Language) {
    setLang(lang);
    snapTo(1);
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (drag.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const track = trackRef.current;
    if (!track) return;
    track.style.transition = "none";
    drag.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      base: currentOffsetPx(track),
      active: false,
      samples: [{ x: e.clientX, t: performance.now() }],
    };
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.active) {
      if (Math.abs(dx) < DRAG_ACTIVATION_PX && Math.abs(dy) < DRAG_ACTIVATION_PX) {
        return;
      }
      if (Math.abs(dy) >= Math.abs(dx)) return;
      d.active = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const track = trackRef.current;
    if (!track) return;
    const rest = -stepRef.current * track.clientWidth;
    let offset = d.base + dx;
    const forwardBlocked =
      stepRef.current === 0 || stepRef.current === SLIDE_COUNT - 1;
    const backBlocked = stepRef.current === 0;
    if (offset < rest && forwardBlocked) {
      offset = rest + (offset - rest) * DRAG_RUBBER_BAND;
    }
    if (offset > rest && backBlocked) {
      offset = rest + (offset - rest) * DRAG_RUBBER_BAND;
    }
    track.style.transform = `translateX(${offset}px)`;
    d.samples.push({ x: e.clientX, t: performance.now() });
    if (d.samples.length > 12) d.samples.shift();
  }

  function endDrag(e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    drag.current = null;
    if (!d.active) {
      snapTo(stepRef.current);
      return;
    }
    if (cancelled) {
      snapTo(stepRef.current);
      return;
    }
    const track = trackRef.current;
    if (!track) return;
    const width = track.clientWidth;
    const stepNow = stepRef.current;
    const rest = -stepNow * width;
    const offset = currentOffsetPx(track);
    const now = performance.now();
    const s0 = d.samples[0];
    const vx = s0 ? (e.clientX - s0.x) / Math.max(1, now - s0.t) : 0;
    const canForward = stepNow > 0 && stepNow < SLIDE_COUNT - 1;
    const canBack = stepNow > 0;
    const forwardDistance = rest - offset;
    const backDistance = offset - rest;
    let target = stepNow;
    if (
      canForward &&
      (forwardDistance > width * RELEASE_DISTANCE_RATIO ||
        vx < -RELEASE_VELOCITY_PX_PER_MS)
    ) {
      target = stepNow + 1;
    } else if (
      canBack &&
      (backDistance > width * RELEASE_DISTANCE_RATIO ||
        vx > RELEASE_VELOCITY_PX_PER_MS)
    ) {
      target = stepNow - 1;
    }
    snapTo(target);
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    endDrag(e, false);
  }

  function onPointerCancel(e: React.PointerEvent<HTMLDivElement>) {
    endDrag(e, true);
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
        className="flex flex-1 select-none flex-col overflow-hidden"
        style={{ touchAction: "pan-y" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={(e) => endDrag(e, true)}
      >
        <div ref={trackRef} className="flex h-full w-full">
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
                <div className="flex flex-col items-center gap-6 text-center">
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
        <div className="flex items-center gap-2.5">
          {Array.from({ length: SLIDE_COUNT }, (_, index) => (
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
            <button
              type="button"
              onClick={() => snapTo(step + 1)}
              className={`flex min-h-20 w-full items-center justify-center gap-3 rounded-3xl bg-biru-tua px-6 text-2xl font-semibold text-white shadow-lg shadow-biru-tua/30 transition duration-150 hover:bg-biru-tua/90 active:scale-[0.97] ${FOCUS_RING}`}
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
