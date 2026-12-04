"use client";

import { useEffect, useState } from "react";
import { Loader2, LogIn, UserPlus } from "lucide-react";
import BackHomeLink from "@/components/BackHomeLink";
import { MEMBER_ID_STORAGE_KEY, type SessionMember } from "@/lib/member-session";
import { getErrorMessage } from "@/lib/utils/errors";

type Mode = "login" | "register";

type AuthResponse = { member?: SessionMember; error?: string };

export default function FamilyLoginPage() {
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const memberId = window.localStorage.getItem(MEMBER_ID_STORAGE_KEY);

    const checkSession = memberId
      ? fetch(`/api/family/auth/session?id=${encodeURIComponent(memberId)}`)
          .then(async (res) => {
            if (!res.ok) return null;
            const data = (await res.json()) as AuthResponse;
            return data.member ?? null;
          })
          .catch(() => null)
      : Promise.resolve(null);

    checkSession.then((member) => {
      if (cancelled) return;
      if (member) {
        window.location.assign("/dashboard");
      } else {
        if (memberId) {
          window.localStorage.removeItem(MEMBER_ID_STORAGE_KEY);
        }
        setChecking(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setPassword("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const res = await fetch(
        mode === "login" ? "/api/family/auth/login" : "/api/family/auth/register",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            mode === "login"
              ? { name, password }
              : { name, phone, password }
          ),
        }
      );
      const data = (await res.json()) as AuthResponse;

      if (!res.ok || !data.member) {
        setError(data.error ?? "Tidak dapat log masuk. Sila cuba lagi.");
        return;
      }

      window.localStorage.setItem(MEMBER_ID_STORAGE_KEY, data.member.id);
      window.location.assign("/dashboard");
    } catch (err) {
      setError(
        getErrorMessage(err, "Tidak dapat log masuk. Sila cuba lagi.")
      );
    } finally {
      setBusy(false);
    }
  }

  if (checking) {
    return (
      <div className="flex flex-1 flex-col py-8">
        <BackHomeLink />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-utama" aria-hidden="true" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col py-8">
      <BackHomeLink />
      <div className="flex flex-1 flex-col items-center justify-center gap-8">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-bold text-teks">Ingat-Ingat</h1>
          <p className="text-lg text-teks/70">
            {mode === "login"
              ? "Log masuk untuk keluarga"
              : "Daftar akaun untuk anak"}
          </p>
        </div>

      <div className="flex w-full max-w-sm rounded-2xl bg-biru-lembut p-1 text-base font-bold">
        <button
          type="button"
          onClick={() => switchMode("login")}
          className={`h-11 flex-1 rounded-xl transition-colors ${
            mode === "login" ? "bg-white text-teks shadow-sm" : "text-teks/60"
          }`}
        >
          Log Masuk
        </button>
        <button
          type="button"
          onClick={() => switchMode("register")}
          className={`h-11 flex-1 rounded-xl transition-colors ${
            mode === "register" ? "bg-white text-teks shadow-sm" : "text-teks/60"
          }`}
        >
          Daftar
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-6 ring-1 ring-biru/10"
      >
        <div className="space-y-2">
          <label htmlFor="member-name" className="block text-base font-semibold text-teks">
            Nama
          </label>
          <input
            id="member-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            className="h-12 w-full rounded-2xl border-2 border-biru/30 bg-white px-4 text-lg focus:border-utama focus:outline-none"
            required
          />
        </div>

        {mode === "register" && (
          <div className="space-y-2">
            <label htmlFor="member-phone" className="block text-base font-semibold text-teks">
              No Telefon{" "}
              <span className="font-normal text-teks/60">(pilihan)</span>
            </label>
            <input
              id="member-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              autoComplete="tel"
              className="h-12 w-full rounded-2xl border-2 border-biru/30 bg-white px-4 text-lg focus:border-utama focus:outline-none"
            />
          </div>
        )}

        <div className="space-y-2">
          <label htmlFor="member-password" className="block text-base font-semibold text-teks">
            Kata Laluan
          </label>
          <input
            id="member-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            className="h-12 w-full rounded-2xl border-2 border-biru/30 bg-white px-4 text-lg focus:border-utama focus:outline-none"
            required
            minLength={4}
          />
        </div>

        {error && (
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-base text-amber-900 ring-1 ring-amber-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || name.trim() === "" || password === ""}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-utama text-lg font-bold text-white shadow-md transition-colors hover:bg-biru disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : mode === "login" ? (
            <LogIn className="h-5 w-5" aria-hidden="true" />
          ) : (
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          )}
          {mode === "login" ? "Masuk" : "Daftar"}
        </button>
      </form>

      <p className="text-sm text-teks/60">
        Halaman ini untuk anak-anak sahaja. Mak tidak perlu log masuk.
      </p>
      </div>
    </div>
  );
}
