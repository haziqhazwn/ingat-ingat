export const NETWORK_ERROR_MESSAGE = "Tiada internet. Sila cuba lagi.";

export function isNetworkError(error: unknown): boolean {
  if (typeof window !== "undefined" && !window.navigator.onLine) {
    return true;
  }
  return error instanceof TypeError;
}

export function getErrorMessage(error: unknown, fallback: string): string {
  return isNetworkError(error) ? NETWORK_ERROR_MESSAGE : fallback;
}
