"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Info } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export default function InstallPrompt() {
  const { t } = useLanguage();
  const [showButton, setShowButton] = useState(false);
  const [showIosHint, setShowIosHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (isStandalone()) return;

    let cancelled = false;

    if (isIOS()) {
      Promise.resolve().then(() => {
        if (!cancelled) setShowIosHint(true);
      });
      return () => {
        cancelled = true;
      };
    }

    function handlePrompt(event: Event) {
      event.preventDefault();
      deferredPromptRef.current = event as BeforeInstallPromptEvent;
      setShowButton(true);
    }

    function handleInstalled() {
      setShowButton(false);
      setShowIosHint(false);
    }

    window.addEventListener("beforeinstallprompt", handlePrompt);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handlePrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  async function install() {
    const deferred = deferredPromptRef.current;
    if (!deferred || busy) return;

    setBusy(true);
    try {
      await deferred.prompt();
      await deferred.userChoice;
    } finally {
      deferredPromptRef.current = null;
      setBusy(false);
      setShowButton(false);
    }
  }

  if (showButton) {
    return (
      <button
        type="button"
        onClick={install}
        disabled={busy}
        className="flex min-h-16 w-full items-center justify-center gap-3 rounded-3xl bg-biru-lembut px-6 text-lg font-semibold text-teks ring-1 ring-biru/20 transition duration-150 hover:bg-biru/20 active:scale-[0.97] focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2 disabled:opacity-60"
      >
        <Download className="h-6 w-6 text-biru-tua" aria-hidden="true" />
        {t("download_app")}
      </button>
    );
  }

  if (showIosHint) {
    return (
      <p className="flex items-start gap-3 rounded-2xl bg-biru-lembut px-5 py-4 text-base text-teks">
        <Info
          className="mt-0.5 h-5 w-5 shrink-0 text-biru-tua"
          aria-hidden="true"
        />
        <span>{t("ios_install_hint")}</span>
      </p>
    );
  }

  return null;
}
