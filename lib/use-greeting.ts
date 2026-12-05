"use client";

import { useCallback, useSyncExternalStore } from "react";
import { getGreetingBase, type GreetingLanguage } from "@/lib/utils/greeting";

const GREETING_REFRESH_MS = 60_000;

function subscribe(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, GREETING_REFRESH_MS);
  return () => window.clearInterval(timer);
}

export function useGreeting(
  language: GreetingLanguage,
  name: string = "Mak"
): string | null {
  const getSnapshot = useCallback(
    () => `${getGreetingBase(language)}, ${name}`,
    [language, name]
  );

  return useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => null
  );
}
