"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Check, Loader2, QrCode, Send, UserPlus } from "lucide-react";
import { useToast } from "@/components/Toast";
import { useLanguage } from "@/lib/i18n";

type FamilyMemberSummary = {
  id: string;
  name: string;
  role: string;
  telegram_chat_id: string | null;
  link_code: string;
};

type FamilySummary = {
  members: FamilyMemberSummary[];
  items: unknown[];
  botUsername: string | null;
};

type MemberRole = "mum" | "family";

async function fetchSummary(): Promise<{
  summary?: FamilySummary;
  failed?: boolean;
  error?: string;
}> {
  try {
    const res = await fetch("/api/family");
    const data = (await res.json()) as FamilySummary | { error: string };
    if (!res.ok || "error" in data) {
      return {
        failed: true,
        error: "error" in data ? data.error : undefined,
      };
    }
    return { summary: data };
  } catch {
    return { failed: true };
  }
}

export default function ConnectPage() {
  const { t } = useLanguage();
  const [summary, setSummary] = useState<FamilySummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [qrCodes, setQrCodes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<MemberRole>("mum");
  const [busyAdding, setBusyAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    fetchSummary().then((result) => {
      if (result.summary) {
        setSummary(result.summary);
      } else {
        setLoadError(result.error ?? t("load_error"));
      }
    });
  }, []);

  async function handleAddMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = newName.trim();
    if (trimmedName === "") return;

    setBusyAdding(true);
    setAddError(null);

    try {
      const res = await fetch("/api/family/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName, role: newRole }),
      });
      const data = (await res.json()) as { member?: unknown; error?: string };

      if (!res.ok || !data.member) {
        setAddError(data.error ?? t("add_member_error"));
        return;
      }

      setNewName("");
      showToast(t("member_added", { name: trimmedName }));
      const refreshed = await fetchSummary();
      if (refreshed.summary) {
        setSummary(refreshed.summary);
        setLoadError(null);
      }
    } catch {
      setAddError(t("add_member_error_retry"));
    } finally {
      setBusyAdding(false);
    }
  }

  async function getCode(member: FamilyMemberSummary) {
    setBusyId(member.id);
    setError(null);

    try {
      const res = await fetch("/api/telegram/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: member.id }),
      });
      const data = (await res.json()) as {
        link?: string;
        error?: string;
      };

      if (!res.ok || !data.link) {
        setError(data.error ?? t("get_code_error"));
        return;
      }

      setLinks((prev) => ({ ...prev, [member.id]: data.link! }));
      const qr = await QRCode.toDataURL(data.link, { width: 220, margin: 1 });
      setQrCodes((prev) => ({ ...prev, [member.id]: qr }));
    } catch {
      setError(t("get_code_error"));
    } finally {
      setBusyId(null);
    }
  }

  async function copyLink(member: FamilyMemberSummary) {
    const link = links[member.id];
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(member.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setError(t("copy_error"));
    }
  }

  const botUsername = summary?.botUsername;

  return (
    <div className="flex flex-col gap-6 py-2 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-teks">{t("connect_telegram")}</h1>
        <Link
          href="/dashboard"
          className="text-sm font-semibold text-utama underline-offset-4 hover:underline"
        >
          &larr; {t("back_to_dashboard")}
        </Link>
      </div>

      {error && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-300">
          {error}
        </p>
      )}

      <form
        onSubmit={handleAddMember}
        className="space-y-4 rounded-3xl bg-white p-5 ring-1 ring-biru/10"
      >
        <p className="text-lg font-semibold text-teks">{t("add_family_member")}</p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="new-member-name"
              className="block text-sm font-semibold text-teks"
            >
              {t("name")}
            </label>
            <input
              id="new-member-name"
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder={t("member_placeholder")}
              className="h-12 w-full rounded-2xl border-2 border-biru/30 px-4 text-base focus:border-utama focus:outline-none"
              required
              maxLength={100}
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="new-member-role"
              className="block text-sm font-semibold text-teks"
            >
              {t("role")}
            </label>
            <select
              id="new-member-role"
              value={newRole}
              onChange={(event) =>
                setNewRole(event.target.value as MemberRole)
              }
              className="h-12 w-full rounded-2xl border-2 border-biru/30 bg-white px-4 text-base focus:border-utama focus:outline-none"
            >
              <option value="mum">{t("role_mak")}</option>
              <option value="family">{t("role_family")}</option>
            </select>
          </div>
        </div>

        {addError && (
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-300">
            {addError}
          </p>
        )}

        <button
          type="submit"
          disabled={busyAdding || newName.trim() === ""}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-utama text-base font-semibold text-white shadow-md transition-colors hover:bg-biru disabled:opacity-60"
        >
          {busyAdding ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          )}
          {t("add_member")}
        </button>
      </form>

      {summary === null ? (
        <p className="text-lg text-teks/80">{loadError ?? t("loading")}</p>
      ) : summary.members.length === 0 ? (
        <div className="rounded-3xl bg-white p-6 text-center ring-1 ring-biru/10">
          <p className="text-lg font-semibold text-teks">
            {t("no_members")}
          </p>
          <p className="mt-1 text-sm text-teks/80">
            {t("no_members_hint")}
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {summary.members.map((member) => {
            const isConnected = member.telegram_chat_id !== null;
            const link = links[member.id];
            const qr = qrCodes[member.id];
            const isMum = member.role.toLowerCase() === "mum";

            return (
              <li
                key={member.id}
                className="space-y-4 rounded-3xl bg-white p-5 ring-1 ring-biru/10"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold text-teks">
                      {member.name}
                    </p>
                    <p className="text-sm text-teks/80">
                      {isMum ? t("role_mak_label") : t("role_family_label")}
                    </p>
                  </div>
                  {isConnected ? (
                    <span className="flex items-center gap-1.5 rounded-full bg-hijau-lembut px-4 py-1.5 text-sm font-semibold text-hijau-tua">
                      <Check className="h-4 w-4" aria-hidden="true" />
                      {t("connected_badge")}
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-100 px-4 py-1.5 text-sm font-semibold text-amber-800">
                      {t("not_connected_badge")}
                    </span>
                  )}
                </div>

                {!isConnected && (
                  <div className="space-y-4">
                    {link && qr ? (
                      <div className="space-y-4">
                        <div className="flex flex-col items-center gap-3 rounded-2xl bg-krim p-4">
                          <img
                            src={qr}
                            alt={`QR code: ${member.name}`}
                            width={220}
                            height={220}
                            className="rounded-xl bg-white p-2 ring-1 ring-biru/20"
                          />
                          <p className="text-center text-xs break-all text-teks/80">
                            {link}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => copyLink(member)}
                          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-biru-lembut text-sm font-semibold text-utama"
                        >
                          <Send className="h-4 w-4" aria-hidden="true" />
                          {copiedId === member.id
                            ? t("link_copied")
                            : t("copy_link")}
                        </button>

                        <div className="rounded-2xl bg-biru-lembut p-4 text-sm text-teks">
                          <p className="font-semibold">{t("instructions_title")}</p>
                          <ol className="mt-1 list-decimal space-y-1 pl-5">
                            <li>
                              {t("instructions_open_telegram", { bot: `@${botUsername ?? "bot"}` })}{" "}
                              <span className="font-bold">
                                @{botUsername ?? "bot"}
                              </span>
                            </li>
                            <li>{t("instructions_press_start")}</li>
                          </ol>
                        </div>

                        {isMum && (
                          <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-300">
                            <p className="font-semibold">
                              {t("connect_mak_title")}
                            </p>
                            <ol className="mt-1 list-decimal space-y-1 pl-5">
                              <li>
                                {t("connect_mak_step1")}
                              </li>
                              <li>
                                Imbas kod QR di atas menggunakan kamera telefon
                                Mak
                              </li>
                              <li>
                                {t("connect_mak_step3")}
                              </li>
                              <li>
                                Selepas itu, Mak akan terima peringatan bil
                                secara automatik
                              </li>
                            </ol>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => getCode(member)}
                          className="h-12 w-full rounded-2xl bg-white text-sm font-semibold text-utama ring-1 ring-utama/30"
                        >
                          {t("get_new_code")}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => getCode(member)}
                        disabled={busyId === member.id}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-utama text-base font-semibold text-white shadow-md transition-colors hover:bg-biru disabled:opacity-60"
                      >
                        {busyId === member.id ? (
                          <Loader2
                            className="h-5 w-5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <QrCode className="h-5 w-5" aria-hidden="true" />
                        )}
                        {t("get_code")}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
