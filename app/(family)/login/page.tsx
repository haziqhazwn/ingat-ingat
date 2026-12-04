"use client";

import { useState } from "react";
import { Loader2, LogIn } from "lucide-react";

export default function FamilyLoginPage() {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/family/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !data.ok) {
        setError(data.error ?? "Kod salah. Sila cuba lagi.");
        return;
      }

      window.location.assign("/dashboard");
    } catch {
      setError("Tidak dapat log masuk. Sila cuba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 py-8">
      <div className="space-y-2 text-center">
        <h1 className="text-3xl font-bold text-teks">Ingat-Ingat</h1>
        <p className="text-lg text-teks/70">
          Masukkan kod akses keluarga
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-6 ring-1 ring-biru/10"
      >
        <div className="space-y-2">
          <label
            htmlFor="family-code"
            className="block text-base font-semibold text-teks"
          >
            Kod akses
          </label>
          <input
            id="family-code"
            type="password"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoComplete="current-password"
            className="h-12 w-full rounded-2xl border-2 border-biru/30 bg-white px-4 text-lg focus:border-utama focus:outline-none"
            required
          />
        </div>

        {error && (
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-base text-amber-900 ring-1 ring-amber-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || code.trim() === ""}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-utama text-lg font-bold text-white shadow-md transition-colors hover:bg-biru disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <LogIn className="h-5 w-5" aria-hidden="true" />
          )}
          Masuk
        </button>
      </form>

      <p className="text-sm text-teks/60">
        Kod disediakan oleh ahli keluarga yang menetapkan Ingat-Ingat.
      </p>
    </div>
  );
}
