"use client";

import { useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";

const DISMISS_KEY = "ingat:pwa-install-dismissed";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export default function InstallPrompt() {
  const [canInstall, setCanInstall] = useState(false);
  const [busy, setBusy] = useState(false);
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem(DISMISS_KEY) === "1") return;
    if (window.matchMedia("(display-mode: standalone)").matches) return;

    function handlePrompt(event: Event) {
      event.preventDefault();
      deferredPromptRef.current = event as BeforeInstallPromptEvent;
      setCanInstall(true);
    }

    function handleInstalled() {
      setCanInstall(false);
      localStorage.setItem(DISMISS_KEY, "1");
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
      const choice = await deferred.userChoice;
      if (choice.outcome === "accepted") {
        setCanInstall(false);
        localStorage.setItem(DISMISS_KEY, "1");
      }
    } finally {
      deferredPromptRef.current = null;
      setBusy(false);
    }
  }

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, "1");
    setCanInstall(false);
  }

  if (!canInstall) return null;

  return (
    <div className="flex items-center gap-3 rounded-3xl bg-biru-lembut p-4">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-utama text-white shadow-sm">
        <Download className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="min-w-0 flex-1 text-base font-semibold leading-snug text-teks">
        Pasang Ingat-Ingat di telefon untuk senang akses
      </p>
      <button
        type="button"
        onClick={install}
        disabled={busy}
        className="h-12 shrink-0 rounded-2xl bg-utama px-5 text-lg font-bold text-white shadow-md transition-colors hover:bg-biru disabled:opacity-60"
      >
        Pasang
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Tutup"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-teks/50 transition-colors hover:bg-biru/20"
      >
        <X className="h-6 w-6" aria-hidden="true" />
      </button>
    </div>
  );
}
