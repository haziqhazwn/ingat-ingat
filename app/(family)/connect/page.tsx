"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Check, Loader2, QrCode, Send, UserPlus } from "lucide-react";
import { useToast } from "@/components/Toast";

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
  error?: string;
}> {
  try {
    const res = await fetch("/api/family");
    const data = (await res.json()) as FamilySummary | { error: string };
    if (!res.ok || "error" in data) {
      return {
        error: "error" in data ? data.error : "Tidak dapat membaca data.",
      };
    }
    return { summary: data };
  } catch {
    return { error: "Tidak dapat membaca data." };
  }
}

export default function ConnectPage() {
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
        setLoadError(result.error ?? "Tidak dapat membaca data.");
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
        setAddError(data.error ?? "Tidak dapat menambah ahli keluarga.");
        return;
      }

      setNewName("");
      showToast(`${trimmedName} sudah ditambah.`);
      const refreshed = await fetchSummary();
      if (refreshed.summary) {
        setSummary(refreshed.summary);
        setLoadError(null);
      }
    } catch {
      setAddError("Tidak dapat menambah ahli keluarga. Sila cuba lagi.");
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
        setError(data.error ?? "Tidak dapat mendapatkan kod. Sila cuba lagi.");
        return;
      }

      setLinks((prev) => ({ ...prev, [member.id]: data.link! }));
      const qr = await QRCode.toDataURL(data.link, { width: 220, margin: 1 });
      setQrCodes((prev) => ({ ...prev, [member.id]: qr }));
    } catch {
      setError("Tidak dapat mendapatkan kod. Sila cuba lagi.");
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
      setError("Tidak dapat menyalin pautan.");
    }
  }

  const botUsername = summary?.botUsername;

  return (
    <div className="flex flex-col gap-6 py-2 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-teks">Sambung Telegram</h1>
        <Link
          href="/dashboard"
          className="text-sm font-semibold text-utama underline-offset-4 hover:underline"
        >
          &larr; Kembali ke papan pemantau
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
        <p className="text-lg font-bold text-teks">Tambah ahli keluarga</p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="new-member-name"
              className="block text-sm font-semibold text-teks"
            >
              Nama
            </label>
            <input
              id="new-member-name"
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="cth: Mak, Abang Long, Kak Nah"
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
              Peran
            </label>
            <select
              id="new-member-role"
              value={newRole}
              onChange={(event) =>
                setNewRole(event.target.value as MemberRole)
              }
              className="h-12 w-full rounded-2xl border-2 border-biru/30 bg-white px-4 text-base focus:border-utama focus:outline-none"
            >
              <option value="mum">Mak</option>
              <option value="family">Ahli keluarga</option>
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
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-utama text-base font-bold text-white shadow-md transition-colors hover:bg-biru disabled:opacity-60"
        >
          {busyAdding ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          )}
          Tambah ahli
        </button>
      </form>

      {summary === null ? (
        <p className="text-lg text-teks/70">{loadError ?? "Memuatkan..."}</p>
      ) : summary.members.length === 0 ? (
        <div className="rounded-3xl bg-white p-6 text-center ring-1 ring-biru/10">
          <p className="text-lg font-semibold text-teks">
            Belum ada ahli keluarga didaftarkan.
          </p>
          <p className="mt-1 text-sm text-teks/70">
            Tambah Mak atau ahli keluarga menggunakan borang di atas.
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
                    <p className="text-lg font-bold text-teks">
                      {member.name}
                    </p>
                    <p className="text-sm text-teks/70">
                      {isMum ? "Mak" : "Keluarga"}
                    </p>
                  </div>
                  {isConnected ? (
                    <span className="flex items-center gap-1.5 rounded-full bg-hijau-lembut px-4 py-1.5 text-sm font-bold text-hijau">
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Disambung ✓
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-100 px-4 py-1.5 text-sm font-bold text-amber-800">
                      Belum disambung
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
                            alt={`Kod QR untuk ${member.name}`}
                            width={220}
                            height={220}
                            className="rounded-xl bg-white p-2 ring-1 ring-biru/20"
                          />
                          <p className="text-center text-xs break-all text-teks/70">
                            {link}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => copyLink(member)}
                          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-biru-lembut text-sm font-bold text-utama"
                        >
                          <Send className="h-4 w-4" aria-hidden="true" />
                          {copiedId === member.id
                            ? "Pautan sudah disalin!"
                            : "Salin pautan"}
                        </button>

                        <div className="rounded-2xl bg-biru-lembut p-4 text-sm text-teks">
                          <p className="font-bold">Arahan:</p>
                          <ol className="mt-1 list-decimal space-y-1 pl-5">
                            <li>
                              Buka Telegram, cari{" "}
                              <span className="font-bold">
                                @{botUsername ?? "bot"}
                              </span>
                            </li>
                            <li>Tekan Start</li>
                          </ol>
                        </div>

                        {isMum && (
                          <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-300">
                            <p className="font-bold">
                              Untuk sambungkan Mak:
                            </p>
                            <ol className="mt-1 list-decimal space-y-1 pl-5">
                              <li>
                                Ambil telefon Mak dan buka aplikasi Telegram
                              </li>
                              <li>
                                Imbas kod QR di atas menggunakan kamera telefon
                                Mak
                              </li>
                              <li>
                                Tekan Start di Telegram Mak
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
                          className="h-12 w-full rounded-2xl bg-white text-sm font-bold text-utama ring-1 ring-utama/30"
                        >
                          Dapatkan kod baru
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => getCode(member)}
                        disabled={busyId === member.id}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-utama text-base font-bold text-white shadow-md transition-colors hover:bg-biru disabled:opacity-60"
                      >
                        {busyId === member.id ? (
                          <Loader2
                            className="h-5 w-5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <QrCode className="h-5 w-5" aria-hidden="true" />
                        )}
                        Dapatkan Kod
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
