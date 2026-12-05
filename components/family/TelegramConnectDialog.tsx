"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Check, ExternalLink, Loader2, QrCode, Send, X } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

export type ConnectTarget = {
  id: string;
  name: string;
  role: string;
  telegram_chat_id: string | null;
};

const POLL_INTERVAL_MS = 4000;
const CLOSE_AFTER_CONNECTED_MS = 2400;

export default function TelegramConnectDialog({
  member,
  botUsername,
  onClose,
  onConnected,
}: {
  member: ConnectTarget;
  botUsername: string | null;
  onClose: () => void;
  onConnected: (memberId: string) => void;
}) {
  const { t } = useLanguage();
  const [link, setLink] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [connected, setConnected] = useState(false);
  const primaryRef = useRef<HTMLButtonElement | null>(null);

  const isMum = member.role.toLowerCase() === "mum";
  const initiallyConnected = member.telegram_chat_id !== null;
  const botHandle = botUsername ? `@${botUsername}` : "@ingat_ingat_bot";

  const onConnectedRef = useRef(onConnected);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onConnectedRef.current = onConnected;
    onCloseRef.current = onClose;
  }, [onConnected, onClose]);

  useEffect(() => {
    primaryRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (connected || initiallyConnected || link === null) return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const res = await fetch("/api/family");
        if (!res.ok) return;
        const data = (await res.json()) as {
          members?: { id: string; telegram_chat_id: string | null }[];
        };
        const updated = data.members?.find((entry) => entry.id === member.id);
        if (!cancelled && updated && updated.telegram_chat_id !== null) {
          setConnected(true);
          onConnectedRef.current(member.id);
          window.setTimeout(
            () => onCloseRef.current(),
            CLOSE_AFTER_CONNECTED_MS
          );
        }
      } catch {
        // keep polling quietly
      }
    }, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [connected, initiallyConnected, link, member.id]);

  const getCode = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/telegram/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: member.id }),
      });
      const data = (await res.json()) as { link?: string; error?: string };
      if (!res.ok || !data.link) {
        setError(data.error ?? t("get_code_error"));
        return;
      }
      setLink(data.link);
      setQr(await QRCode.toDataURL(data.link, { width: 200, margin: 1 }));
    } catch {
      setError(t("get_code_error"));
    } finally {
      setBusy(false);
    }
  }, [member.id, t]);

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(t("copy_error"));
    }
  }

  return (
    <div
      className="paid-overlay fixed inset-0 z-50 flex items-center justify-center bg-teks/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="telegram-connect-title"
      onClick={onClose}
    >
      <div
        className="paid-panel relative w-full max-w-sm space-y-5 rounded-3xl bg-white p-5 shadow-xl ring-1 ring-biru/10 max-h-[calc(100dvh-2rem)] overflow-y-auto"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-teks/70 transition-colors hover:bg-krim active:scale-[0.97]"
        >
          <X className="h-6 w-6" aria-hidden="true" />
        </button>

        {connected ? (
          <div className="space-y-4 py-4 text-center">
            <div className="paid-check mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-hijau-lembut ring-1 ring-hijau/30">
              <Check
                strokeWidth={3}
                className="paid-check-mark h-8 w-8 text-hijau-tua"
                aria-hidden="true"
              />
            </div>
            <h2
              id="telegram-connect-title"
              className="text-2xl font-bold tracking-tight text-teks"
            >
              {t("connected_badge")}
            </h2>
          </div>
        ) : initiallyConnected ? (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-2xl bg-hijau-lembut p-4 ring-1 ring-hijau/30">
              <Check
                className="mt-0.5 h-6 w-6 shrink-0 text-hijau-tua"
                aria-hidden="true"
              />
              <p className="text-lg font-semibold leading-snug text-hijau-tua">
                {t("telegram_already_connected")}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="h-12 w-full rounded-2xl border-2 border-biru/30 bg-white text-lg font-semibold text-teks transition duration-150 hover:bg-krim active:scale-[0.97]"
            >
              {t("close")}
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-2 pr-8">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-biru-lembut text-biru-tua">
                <Send className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2
                id="telegram-connect-title"
                className="text-xl font-bold tracking-tight text-teks"
              >
                {isMum ? t("connect_telegram_mak") : t("connect_telegram_title")}
              </h2>
              <p className="text-base leading-relaxed text-teks/80">
                {t("connect_telegram_body")}
              </p>
            </div>

            {link && qr ? (
              <div className="space-y-4">
                <div className="flex flex-col items-center gap-3 rounded-2xl bg-krim p-4">
                  <img
                    src={qr}
                    alt={t("connect_telegram_title")}
                    width={200}
                    height={200}
                    className="rounded-xl bg-white p-2 ring-1 ring-biru/20"
                  />
                  <a
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-center text-xs font-semibold break-all text-utama underline underline-offset-2"
                  >
                    <ExternalLink
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    {link}
                  </a>
                </div>

                <button
                  type="button"
                  onClick={copyLink}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-biru-lembut text-sm font-semibold text-utama transition-colors hover:bg-biru/20"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {copied ? t("link_copied") : t("copy_link")}
                </button>

                <div
                  className={`rounded-2xl p-4 text-sm leading-relaxed ${
                    isMum
                      ? "bg-amber-50 text-amber-900 ring-1 ring-amber-300"
                      : "bg-biru-lembut text-teks"
                  }`}
                >
                  <p className="font-semibold">
                    {isMum ? t("connect_mak_title") : t("instructions_title")}
                  </p>
                  <p className="mt-1">
                    {isMum
                      ? t("connect_mak_instruction")
                      : t("connect_instruction", { bot: botHandle })}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={getCode}
                  disabled={busy}
                  className="h-11 w-full rounded-2xl bg-white text-sm font-semibold text-utama ring-1 ring-utama/30 transition-colors hover:bg-biru-lembut disabled:opacity-60"
                >
                  {t("get_new_code")}
                </button>
              </div>
            ) : (
              <button
                ref={primaryRef}
                type="button"
                onClick={getCode}
                disabled={busy}
                className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-biru-tua text-lg font-semibold text-white shadow-md transition duration-150 hover:bg-biru/80 active:scale-[0.97] disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                ) : (
                  <QrCode className="h-6 w-6" aria-hidden="true" />
                )}
                {t("get_code")}
              </button>
            )}

            {error && (
              <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-300">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={onClose}
              className="h-12 w-full rounded-2xl border-2 border-biru/30 bg-white text-lg font-semibold text-teks transition duration-150 hover:bg-krim active:scale-[0.97]"
            >
              {t("close")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
