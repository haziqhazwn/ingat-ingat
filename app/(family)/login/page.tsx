"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Eye, EyeOff, Loader2, LogIn, UserPlus } from "lucide-react";
import BackHomeLink from "@/components/BackHomeLink";
import { MEMBER_ID_STORAGE_KEY, type SessionMember } from "@/lib/member-session";
import { useLanguage } from "@/lib/i18n";
import { getErrorMessage } from "@/lib/utils/errors";

type Mode = "login" | "register";

type FieldName = "name" | "password" | "confirm";

type AuthResponse = { member?: SessionMember; error?: string };

const MIN_PASSWORD_LENGTH = 4;

const INPUT_BASE =
  "h-11 w-full rounded-xl border-2 px-3 text-base focus:outline-none";
const INPUT_OK = "border-biru/30 focus:border-utama";
const INPUT_ERROR = "border-red-300 focus:border-red-400";

export default function FamilyLoginPage() {
  const { t } = useLanguage();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<FieldName | null>(null);
  const [switchToLogin, setSwitchToLogin] = useState(false);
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
    setFieldError(null);
    setSwitchToLogin(false);
    setPassword("");
    setConfirm("");
    setShowPassword(false);
  }

  function clearError() {
    if (error !== null) setError(null);
    if (fieldError !== null) setFieldError(null);
    if (switchToLogin) setSwitchToLogin(false);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (mode === "register") {
      if (password.length < MIN_PASSWORD_LENGTH) {
        setError(t("password_too_short"));
        setFieldError("password");
        return;
      }
      if (password !== confirm) {
        setError(t("password_mismatch"));
        setFieldError("confirm");
        return;
      }
    }

    setBusy(true);
    setError(null);
    setFieldError(null);
    setSwitchToLogin(false);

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
        setError(data.error ?? t("login_error"));
        if (res.status === 409) {
          setFieldError("name");
          setSwitchToLogin(true);
        }
        return;
      }

      window.localStorage.setItem(MEMBER_ID_STORAGE_KEY, data.member.id);
      window.location.assign("/dashboard");
    } catch (err) {
      setError(getErrorMessage(err, t("login_error")));
    } finally {
      setBusy(false);
    }
  }

  if (checking) {
    return (
      <div className="flex flex-1 flex-col py-8">
        <BackHomeLink />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-biru-tua" aria-hidden="true" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col py-8">
      <BackHomeLink />
      <div className="flex flex-1 flex-col items-center justify-start gap-8 pt-6 sm:justify-center sm:pt-0">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-bold text-teks">Ingat-Ingat</h1>
          <p className="text-lg text-teks/70">
          {mode === "login"
            ? t("login_heading")
            : t("register_heading")}
          </p>
        </div>

      <div className="flex w-full max-w-sm rounded-2xl bg-biru-lembut p-1 text-base font-bold">
        <button
          type="button"
          onClick={() => switchMode("login")}
          aria-pressed={mode === "login"}
          className={`h-11 flex-1 rounded-xl transition-colors focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2 ${
            mode === "login" ? "bg-white text-teks shadow-sm" : "text-teks/70"
          }`}
          >
          {t("login_tab")}
        </button>
        <button
          type="button"
          onClick={() => switchMode("register")}
          aria-pressed={mode === "register"}
          className={`h-11 flex-1 rounded-xl transition-colors focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2 ${
            mode === "register" ? "bg-white text-teks shadow-sm" : "text-teks/70"
          }`}
          >
          {t("register_child")}
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-2xl border-2 border-biru/30 bg-white p-6 shadow-sm"
      >
        <div className="space-y-1">
          <label htmlFor="member-name" className="block text-sm font-semibold text-teks">
            {t("name")}
          </label>
          <input
            id="member-name"
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearError();
            }}
            autoComplete={mode === "login" ? "username" : "name"}
            aria-invalid={fieldError === "name"}
            className={`${INPUT_BASE} ${
              fieldError === "name" ? INPUT_ERROR : INPUT_OK
            }`}
            required
          />
          {mode === "register" && (
            <p className="text-sm text-teks/60">{t("register_name_hint")}</p>
          )}
        </div>

        {mode === "register" && (
          <div className="space-y-1">
            <label htmlFor="member-phone" className="block text-sm font-semibold text-teks">
              {t("phone")}{" "}
              <span className="font-normal text-teks/60">{t("optional")}</span>
            </label>
            <input
              id="member-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              autoComplete="tel"
              className={`${INPUT_BASE} ${INPUT_OK}`}
            />
          </div>
        )}

        <div className="space-y-1">
          <label htmlFor="member-password" className="block text-sm font-semibold text-teks">
            {t("password")}
          </label>
          <div className="relative">
            <input
              id="member-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                clearError();
              }}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              aria-invalid={fieldError === "password"}
              className={`${INPUT_BASE} pr-11 ${
                fieldError === "password" ? INPUT_ERROR : INPUT_OK
              }`}
              required
              minLength={MIN_PASSWORD_LENGTH}
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? t("hide_password") : t("show_password")}
              aria-pressed={showPassword}
              aria-controls="member-password"
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-xl text-teks/50 transition-colors hover:text-teks focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2"
            >
              {showPassword ? (
                <EyeOff className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Eye className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
          {mode === "register" && (
            <p className="text-sm text-teks/60">{t("password_hint")}</p>
          )}
        </div>

        {mode === "register" && (
          <div className="space-y-1">
            <label htmlFor="member-confirm" className="block text-sm font-semibold text-teks">
              {t("confirm_password")}
            </label>
            <div className="relative">
              <input
                id="member-confirm"
                type={showPassword ? "text" : "password"}
                value={confirm}
                onChange={(event) => {
                  setConfirm(event.target.value);
                  clearError();
                }}
                autoComplete="new-password"
                aria-invalid={fieldError === "confirm"}
                className={`${INPUT_BASE} pr-11 ${
                  fieldError === "confirm" ? INPUT_ERROR : INPUT_OK
                }`}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? t("hide_password") : t("show_password")}
                aria-pressed={showPassword}
                aria-controls="member-confirm"
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-xl text-teks/50 transition-colors hover:text-teks focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2"
              >
                {showPassword ? (
                  <EyeOff className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Eye className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="space-y-2 rounded-2xl border-2 border-red-300 bg-red-50 px-4 py-3"
          >
            <p className="flex items-start gap-2 text-base font-semibold text-red-700">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              {error}
            </p>
            {switchToLogin && (
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="rounded-xl border-2 border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-700 transition-colors hover:bg-red-100 focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2"
              >
                {t("login_tab")}
              </button>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={
            busy ||
            name.trim() === "" ||
            password === "" ||
            (mode === "register" && confirm === "")
          }
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-biru-tua text-lg font-bold text-white shadow-md transition-colors hover:bg-biru-tua/90 focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : mode === "login" ? (
            <LogIn className="h-5 w-5" aria-hidden="true" />
          ) : (
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          )}
          {mode === "login" ? t("enter") : t("register")}
        </button>
      </form>

      <p className="text-sm text-teks/60">
        {t("login_page_note")}
      </p>
      </div>
    </div>
  );
}
