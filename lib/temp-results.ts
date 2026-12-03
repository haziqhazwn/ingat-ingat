import type { AnalyzedLetter } from "@/lib/ai/analyze-letter";

export type TempResult = {
  photo: string;
  result: AnalyzedLetter;
};

const KEY_PREFIX = "ingat:result:";
const listeners = new Set<() => void>();

export function subscribeTempResults(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners(): void {
  listeners.forEach((listener) => listener());
}

export function getTempResultServerSnapshot(): undefined {
  return undefined;
}

export function getTempResultSnapshot(
  id: string | null
): string | null | undefined {
  if (typeof window === "undefined") return undefined;
  if (!id) return null;
  return sessionStorage.getItem(KEY_PREFIX + id);
}

export function parseTempResult(
  raw: string | null | undefined
): TempResult | null {
  if (typeof raw !== "string") return null;
  try {
    return JSON.parse(raw) as TempResult;
  } catch {
    return null;
  }
}

export function saveTempResult(photo: string, result: AnalyzedLetter): string {
  const id = crypto.randomUUID();
  sessionStorage.setItem(KEY_PREFIX + id, JSON.stringify({ photo, result }));
  notifyListeners();
  return id;
}

export function updateTempResult(
  id: string | null,
  result: AnalyzedLetter
): void {
  if (!id || typeof window === "undefined") return;
  const current = parseTempResult(sessionStorage.getItem(KEY_PREFIX + id));
  if (!current) return;
  sessionStorage.setItem(
    KEY_PREFIX + id,
    JSON.stringify({ photo: current.photo, result })
  );
  notifyListeners();
}
