"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bell, Check, CheckCircle2, ImageOff, Link2, Loader2, Pencil, RefreshCw, Trash2 } from "lucide-react";
import BackHomeLink from "@/components/BackHomeLink";
import SkeletonList from "@/components/SkeletonList";
import { useToast } from "@/components/Toast";
import { MEMBER_ID_STORAGE_KEY, type SessionMember } from "@/lib/member-session";
import { CATEGORY_LABELS, isItemCategory } from "@/lib/items";
import { daysUntil, formatMalayDate, isOverdue } from "@/lib/utils/dates";
import { getErrorMessage } from "@/lib/utils/errors";
import type { Item, ItemCategory, ItemStatus } from "@/lib/supabase/types";

type FamilyMemberSummary = {
  id: string;
  name: string;
  role: string;
  telegram_chat_id: string | null;
  link_code: string;
};

type FamilySummary = {
  members: FamilyMemberSummary[];
  items: Item[];
  botUsername: string | null;
};

async function fetchFamilySummary(): Promise<{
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

type ItemSection = {
  key: string;
  title: string;
  items: Item[];
  headerClass: string;
  cardClass: string;
};

type EditDraft = {
  title: string;
  category: ItemCategory;
  jumlah: string;
  tarikh_akhir: string;
  status: ItemStatus;
};

export default function FamilyDashboardPage() {
  const [summary, setSummary] = useState<FamilySummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [me, setMe] = useState<SessionMember | null>(null);
  const [showTelegramLink, setShowTelegramLink] = useState(false);
  const [showReconnectLink, setShowReconnectLink] = useState(false);
  const [checkingTelegram, setCheckingTelegram] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [paidConfirmItem, setPaidConfirmItem] = useState<Item | null>(null);
  const [paidBusy, setPaidBusy] = useState(false);
  const [paidResult, setPaidResult] = useState<{
    item: Item;
    warning: string | null;
  } | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    const memberId = window.localStorage.getItem(MEMBER_ID_STORAGE_KEY);
    if (!memberId) {
      window.location.assign("/login");
      return;
    }

    let cancelled = false;
    fetch(`/api/family/auth/session?id=${encodeURIComponent(memberId)}`)
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { member?: SessionMember };
        return data.member ?? null;
      })
      .then((member) => {
        if (cancelled) return;
        if (!member) {
          window.localStorage.removeItem(MEMBER_ID_STORAGE_KEY);
          window.location.assign("/login");
          return;
        }
        setMe(member);
        return fetchFamilySummary().then((result) => {
          if (cancelled) return;
          if (result.summary) {
            setSummary(result.summary);
          } else {
            setLoadError(result.error ?? "Tidak dapat membaca data.");
          }
        });
      })
      .catch(() => {
        if (!cancelled) setLoadError("Tidak dapat membaca data.");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function refreshMySession() {
    const memberId = window.localStorage.getItem(MEMBER_ID_STORAGE_KEY);
    if (!memberId) return null;
    try {
      const res = await fetch(
        `/api/family/auth/session?id=${encodeURIComponent(memberId)}`
      );
      if (!res.ok) return null;
      const data = (await res.json()) as { member?: SessionMember };
      return data.member ?? null;
    } catch {
      return null;
    }
  }

  async function checkTelegramConnection() {
    setCheckingTelegram(true);
    try {
      const member = await refreshMySession();
      if (member) {
        setMe(member);
        if (member.telegram_chat_id !== null) {
          setShowTelegramLink(false);
          setShowReconnectLink(false);
          showToast("Telegram sudah disambungkan ✓", "success");
        } else {
          showToast("Telegram belum disambungkan.", "error");
        }
      }
    } finally {
      setCheckingTelegram(false);
    }
  }

  const mumName = useMemo(() => {
    const mum = summary?.members.find(
      (member) => member.role.toLowerCase() === "mum"
    );
    return mum?.name ?? "Mak";
  }, [summary]);

  const sections = useMemo<ItemSection[]>(() => {
    const items = summary?.items ?? [];
    if (items.length === 0) return [];
    const byDueDate = (a: Item, b: Item) =>
      (a.due_date ?? "9999-12-31").localeCompare(b.due_date ?? "9999-12-31");

    const unpaid = items.filter((item) => item.status !== "sudah_bayar");
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
      .toISOString()
      .slice(0, 10);

    const sections: ItemSection[] = [
      {
        key: "lewat",
        title: "Lewat",
        items: unpaid
          .filter(
            (item) => item.due_date !== null && isOverdue(item.due_date)
          )
          .sort(byDueDate),
        headerClass: "text-red-700",
        cardClass: "bg-red-50 ring-red-200",
      },
      {
        key: "akan",
        title: "Akan datang (7 hari)",
        items: unpaid
          .filter((item) => {
            if (item.due_date === null) return false;
            const days = daysUntil(item.due_date);
            return days >= 0 && days <= 7;
          })
          .sort(byDueDate),
        headerClass: "text-amber-700",
        cardClass: "bg-amber-50 ring-amber-200",
      },
      {
        key: "kemudian",
        title: "Kemudian",
        items: unpaid
          .filter(
            (item) =>
              item.due_date === null || daysUntil(item.due_date) > 7
          )
          .sort(byDueDate),
        headerClass: "text-teks/60",
        cardClass: "bg-white ring-biru/10",
      },
      {
        key: "sudah",
        title: "Sudah bayar (bulan ini)",
        items: items
          .filter(
            (item) =>
              item.status === "sudah_bayar" &&
              (item.updated_at ?? "") >= monthStart
          )
          .sort(
            (a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? "")
          ),
        headerClass: "text-hijau",
        cardClass: "bg-hijau-lembut/60 ring-hijau/20",
      },
    ];

    return sections.filter((section) => section.items.length > 0);
  }, [summary]);

  function startEditing(item: Item) {
    setEditDraft({
      title: item.title,
      category: isItemCategory(item.category) ? item.category : "lain-lain",
      jumlah: item.amount !== null ? String(item.amount) : "",
      tarikh_akhir: item.due_date ?? "",
      status: item.status as ItemStatus,
    });
    setEditingId(item.id);
  }

  function cancelEditing() {
    setEditingId(null);
    setEditDraft(null);
  }

  async function saveEdit(item: Item) {
    if (!editDraft) return;
    setBusyItemId(item.id);

    try {
      const parsedJumlah =
        editDraft.jumlah.trim() === "" ? null : Number(editDraft.jumlah);
      const res = await fetch(`/api/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editDraft.title,
          category: editDraft.category,
          amount: parsedJumlah,
          due_date: editDraft.tarikh_akhir || null,
          status: editDraft.status,
        }),
      });
      const data = (await res.json()) as { item?: Item; error?: string };

      if (!res.ok || !data.item) {
        showToast(data.error ?? "Tidak dapat mengemas kini item.", "error");
        return;
      }

      setSummary((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((entry) =>
                entry.id === item.id ? data.item! : entry
              ),
            }
          : prev
      );
      cancelEditing();
      showToast("Perubahan sudah disimpan.");
    } catch (error) {
      showToast(
        getErrorMessage(error, "Tidak dapat mengemas kini item. Sila cuba lagi."),
        "error"
      );
    } finally {
      setBusyItemId(null);
    }
  }

  async function deleteItem(item: Item) {
    if (!window.confirm(`Padam "${item.title}"?`)) return;
    setBusyItemId(item.id);

    try {
      const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
      if (!res.ok) {
        showToast("Tidak dapat memadam item. Sila cuba lagi.", "error");
        return;
      }
      setSummary((prev) =>
        prev
          ? { ...prev, items: prev.items.filter((entry) => entry.id !== item.id) }
          : prev
      );
      showToast("Item sudah dipadam.");
    } catch (error) {
      showToast(
        getErrorMessage(error, "Tidak dapat memadam item. Sila cuba lagi."),
        "error"
      );
    } finally {
      setBusyItemId(null);
    }
  }

  async function deletePhoto(item: Item) {
    if (!window.confirm(`Padam gambar untuk "${item.title}"?`)) return;
    setBusyItemId(item.id);

    try {
      const res = await fetch(`/api/items/${item.id}/photo`, {
        method: "DELETE",
      });
      if (!res.ok) {
        showToast("Tidak dapat memadam gambar. Sila cuba lagi.", "error");
        return;
      }
      setSummary((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((entry) =>
                entry.id === item.id
                  ? { ...entry, source_image_url: null }
                  : entry
              ),
            }
          : prev
      );
      showToast("Gambar sudah dipadam.");
    } catch (error) {
      showToast(
        getErrorMessage(error, "Tidak dapat memadam gambar. Sila cuba lagi."),
        "error"
      );
    } finally {
      setBusyItemId(null);
    }
  }

  async function confirmMarkPaid() {
    const item = paidConfirmItem;
    if (!item || !me || paidBusy) return;
    setPaidBusy(true);

    try {
      const res = await fetch("/api/family/mark-paid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item_id: item.id, member_id: me.id }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        item?: Item;
        warning?: string | null;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.item) {
        setPaidConfirmItem(null);
        showToast(
          data.error ?? "Tidak dapat menanda item sebagai sudah bayar.",
          "error"
        );
        return;
      }

      const updated = data.item;
      setSummary((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((entry) =>
                entry.id === item.id ? updated : entry
              ),
            }
          : prev
      );

      setPaidConfirmItem(null);
      setPaidResult({ item: updated, warning: data.warning ?? null });
    } catch (error) {
      setPaidConfirmItem(null);
      showToast(
        getErrorMessage(
          error,
          "Tidak dapat menanda item sebagai sudah bayar. Sila cuba lagi."
        ),
        "error"
      );
    } finally {
      setPaidBusy(false);
    }
  }

  async function remind(item: Item) {
    if (!me) return;
    setBusyItemId(item.id);

    try {
      const res = await fetch("/api/family/remind", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item_id: item.id, member_id: me.id }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !data.ok) {
        showToast(data.error ?? "Tidak dapat hantar peringatan.", "error");
        return;
      }
      showToast(
        `Peringatan dihantar ke Telegram anda dan ${mumName}.`,
        "success"
      );
    } catch (error) {
      showToast(
        getErrorMessage(error, "Tidak dapat hantar peringatan. Sila cuba lagi."),
        "error"
      );
    } finally {
      setBusyItemId(null);
    }
  }

  async function logout() {
    window.localStorage.removeItem(MEMBER_ID_STORAGE_KEY);
    try {
      await fetch("/api/family/auth/login", { method: "DELETE" });
    } catch {
      // ignore network errors on logout
    }
    window.location.assign("/login");
  }

  return (
    <div className="flex flex-col gap-6 py-2 pb-8">
      <BackHomeLink />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-teks">
            Papan Pemantau Ingat-Ingat
          </h1>
          {me && (
            <p className="text-sm font-semibold text-teks/70">
              Salam, {me.name}
            </p>
          )}
        </div>
        <nav className="flex flex-wrap items-center gap-3 text-sm font-semibold">
          <Link href="/add" className="text-utama underline-offset-4 hover:underline">
            + Tambah bil
          </Link>
          <Link
            href="/connect"
            className="text-utama underline-offset-4 hover:underline"
          >
            Sambung Telegram
          </Link>
          <button
            type="button"
            onClick={logout}
            className="text-teks/70 underline-offset-4 hover:underline"
          >
            Log keluar
          </button>
        </nav>
      </div>

      {me && (
        <div className="rounded-3xl bg-white p-5 ring-1 ring-biru/10">
          {me.telegram_chat_id !== null ? (
            <div className="space-y-2">
              <p className="flex items-center gap-2 text-base font-semibold text-hijau">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                Telegram disambungkan ✓
              </p>
              {showReconnectLink ? (
                <div className="space-y-3 pt-1">
                  <a
                    href={`https://t.me/${summary?.botUsername ?? ""}?start=${me.link_code}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-11 items-center justify-center gap-2 rounded-xl bg-biru-lembut px-4 text-sm font-bold text-utama transition-colors hover:bg-biru/20"
                  >
                    <Link2 className="h-4 w-4" aria-hidden="true" />
                    Buka Telegram
                  </a>
                  <p className="text-sm text-teks/70">
                    Tekan link ini untuk buka Telegram dan sambung semula.
                  </p>
                  <button
                    type="button"
                    onClick={checkTelegramConnection}
                    disabled={checkingTelegram}
                    className="flex h-10 items-center gap-2 rounded-xl bg-biru-lembut px-4 text-sm font-bold text-utama disabled:opacity-60"
                  >
                    {checkingTelegram ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    )}
                    Semak sambungan
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowReconnectLink(true)}
                  className="text-sm font-semibold text-teks/60 underline-offset-4 hover:text-utama hover:underline"
                >
                  Sambung semula
                </button>
              )}
            </div>
          ) : showTelegramLink ? (
            <div className="space-y-3">
              <a
                href={`https://t.me/${summary?.botUsername ?? ""}?start=${me.link_code}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-utama text-base font-bold text-white shadow-md transition-colors hover:bg-biru"
              >
                <Link2 className="h-5 w-5" aria-hidden="true" />
                Buka Telegram
              </a>
              <p className="text-base text-teks/70">
                Tekan link ini untuk buka Telegram, kemudian tekan Start.
              </p>
              <button
                type="button"
                onClick={checkTelegramConnection}
                disabled={checkingTelegram}
                className="flex h-11 items-center gap-2 rounded-xl bg-biru-lembut px-4 text-sm font-bold text-utama disabled:opacity-60"
              >
                {checkingTelegram ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                )}
                Semak sambungan
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-base font-semibold text-teks">
                Telegram anda belum disambungkan.
              </p>
              <button
                type="button"
                onClick={() => setShowTelegramLink(true)}
                className="flex h-11 items-center gap-2 rounded-xl bg-utama px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-biru"
              >
                <Link2 className="h-4 w-4" aria-hidden="true" />
                Sambung Telegram
              </button>
            </div>
          )}
        </div>
      )}

      {summary === null ? (
        loadError ? (
          <p className="text-lg text-teks/70">{loadError}</p>
        ) : (
          <SkeletonList rows={4} compact />
        )
      ) : sections.length === 0 ? (
        <div className="rounded-3xl bg-white p-6 text-center ring-1 ring-biru/10">
          <p className="text-lg font-semibold text-teks">
            Tiada bil untuk dipaparkan.
          </p>
          <Link
            href="/add"
            className="mt-2 inline-block text-utama underline-offset-4 hover:underline"
          >
            Tambah bil pertama
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {sections.map((section) => (
            <section key={section.key} className="space-y-3">
              <h2 className={`text-lg font-bold ${section.headerClass}`}>
                {section.title} ({section.items.length})
              </h2>
              <ul className="space-y-3">
                {section.items.map((item) => (
                  <li
                    key={item.id}
                    className={`rounded-2xl p-4 ring-1 ${section.cardClass}`}
                  >
                    <ItemCard
                      item={item}
                      ownerName={mumName}
                      busy={busyItemId === item.id}
                      editing={editingId === item.id && editDraft !== null}
                      editDraft={editDraft}
                      onEditDraftChange={setEditDraft}
                      onMarkPaid={() => setPaidConfirmItem(item)}
                      onStartEdit={() => startEditing(item)}
                      onCancelEdit={cancelEditing}
                      onSaveEdit={() => saveEdit(item)}
                      onDelete={() => deleteItem(item)}
                      onDeletePhoto={() => deletePhoto(item)}
                      onRemind={() => remind(item)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {paidConfirmItem && (
        <PaidConfirmDialog
          item={paidConfirmItem}
          mumName={mumName}
          busy={paidBusy}
          onConfirm={confirmMarkPaid}
          onCancel={() => setPaidConfirmItem(null)}
        />
      )}

      {paidResult && (
        <PaidSuccessDialog
          item={paidResult.item}
          warning={paidResult.warning}
          onClose={() => setPaidResult(null)}
        />
      )}
    </div>
  );
}

function PaidConfirmDialog({
  item,
  mumName,
  busy,
  onConfirm,
  onCancel,
}: {
  item: Item;
  mumName: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-teks/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paid-confirm-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-6 shadow-xl ring-1 ring-biru/10"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="paid-confirm-title" className="text-xl font-bold text-teks">
          Sahkan Pembayaran
        </h2>
        <p className="text-lg leading-relaxed text-teks/80">
          Adakah anda sudah bayar{" "}
          <span className="font-bold text-teks">{item.title}</span> untuk{" "}
          {mumName}?
        </p>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-hijau text-lg font-bold text-white shadow-md transition-colors hover:bg-hijau/90 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
            Ya, sudah bayar
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-12 rounded-2xl bg-hijau-lembut text-base font-bold text-teks transition-colors hover:bg-hijau/80 disabled:opacity-60"
          >
            Belum lagi
          </button>
        </div>
      </div>
    </div>
  );
}

function PaidSuccessDialog({
  item,
  warning,
  onClose,
}: {
  item: Item;
  warning: string | null;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-teks/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paid-success-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-6 text-center shadow-xl ring-1 ring-biru/10"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-hijau-lembut">
          <CheckCircle2 className="h-10 w-10 text-hijau" aria-hidden="true" />
        </span>
        <h2 id="paid-success-title" className="text-xl font-bold text-teks">
          Alhamdulillah, sudah bayar! ❤️
        </h2>
        <p className="text-lg leading-relaxed text-teks/80">
          Anda sudah bayar{" "}
          <span className="font-bold text-teks">{item.title}</span> untuk Mak.
        </p>
        {warning ? (
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-left text-base text-amber-900 ring-1 ring-amber-300">
            {warning}
          </p>
        ) : (
          <p className="text-base text-teks/60">
            Mak dan adik-beradik telah dimaklumkan melalui Telegram.
          </p>
        )}
        <button
          type="button"
          onClick={onClose}
          className="h-12 w-full rounded-2xl bg-utama text-lg font-bold text-white shadow-md transition-colors hover:bg-biru"
        >
          Tutup
        </button>
      </div>
    </div>
  );
}

function ItemCard({
  item,
  ownerName,
  busy,
  editing,
  editDraft,
  onEditDraftChange,
  onMarkPaid,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
  onDeletePhoto,
  onRemind,
}: {
  item: Item;
  ownerName: string;
  busy: boolean;
  editing: boolean;
  editDraft: EditDraft | null;
  onEditDraftChange: (draft: EditDraft) => void;
  onMarkPaid: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onDelete: () => void;
  onDeletePhoto: () => void;
  onRemind: () => void;
}) {
  const isPaid = item.status === "sudah_bayar";

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="truncate text-lg font-bold text-teks">{item.title}</p>
          <p className="text-sm text-teks/70">
            {CATEGORY_LABELS[item.category as ItemCategory] ?? item.category} •
            Milik: {ownerName}
          </p>
          <p className="text-base font-semibold text-teks">
            {item.amount !== null ? `RM${item.amount.toFixed(2)}` : "Tiada jumlah"}
            {item.due_date !== null && (
              <span className="font-normal text-teks/70">
                {" "}
                • {formatMalayDate(item.due_date)}
                {!isPaid && item.due_date !== null && (
                  <DueNote dueDate={item.due_date} />
                )}
              </span>
            )}
          </p>
          {isPaid && item.recurrence !== null && (
            <p className="text-sm text-teks/60">Kitaran: {item.recurrence}</p>
          )}
          {isPaid && item.paid_by !== null && (
            <p className="text-sm text-teks/60">Dibayar oleh: {item.paid_by}</p>
          )}
        </div>
        <StatusBadge status={item.status} />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {!isPaid && (
          <ActionButton onClick={onMarkPaid} tone="hijau">
            <Check className="h-4 w-4" aria-hidden="true" />
            Sudah Bayar
          </ActionButton>
        )}
        <ActionButton onClick={onStartEdit} tone="biru">
          <Pencil className="h-4 w-4" aria-hidden="true" />
          Edit
        </ActionButton>
        {!isPaid && (
          <ActionButton onClick={onRemind} tone="utama">
            <Bell className="h-4 w-4" aria-hidden="true" />
            Ingatkan
          </ActionButton>
        )}
        {item.source_image_url !== null && (
          <ActionButton onClick={onDeletePhoto} tone="merah">
            <ImageOff className="h-4 w-4" aria-hidden="true" />
            Padam gambar
          </ActionButton>
        )}
        <ActionButton onClick={onDelete} tone="merah">
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Padam
        </ActionButton>
      </div>

      {editing && editDraft && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSaveEdit();
          }}
          className="mt-4 space-y-4 rounded-2xl bg-white p-4 ring-1 ring-biru/10"
        >
          <div className="space-y-1">
            <label
              htmlFor={`edit-${item.id}-title`}
              className="block text-sm font-semibold text-teks"
            >
              Tajuk
            </label>
            <input
              id={`edit-${item.id}-title`}
              type="text"
              value={editDraft.title}
              onChange={(event) =>
                onEditDraftChange({ ...editDraft, title: event.target.value })
              }
              className="h-11 w-full rounded-xl border-2 border-biru/30 px-3 text-base focus:border-utama focus:outline-none"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor={`edit-${item.id}-category`}
                className="block text-sm font-semibold text-teks"
              >
                Kategori
              </label>
              <select
                id={`edit-${item.id}-category`}
                value={editDraft.category}
                onChange={(event) =>
                  onEditDraftChange({
                    ...editDraft,
                    category: event.target.value as ItemCategory,
                  })
                }
                className="h-11 w-full rounded-xl border-2 border-biru/30 bg-white px-3 text-base focus:border-utama focus:outline-none"
              >
                {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`edit-${item.id}-status`}
                className="block text-sm font-semibold text-teks"
              >
                Status
              </label>
              <select
                id={`edit-${item.id}-status`}
                value={editDraft.status}
                onChange={(event) =>
                  onEditDraftChange({
                    ...editDraft,
                    status: event.target.value as ItemStatus,
                  })
                }
                className="h-11 w-full rounded-xl border-2 border-biru/30 bg-white px-3 text-base focus:border-utama focus:outline-none"
              >
                <option value="belum_bayar">Belum bayar</option>
                <option value="lewat">Lewat</option>
                <option value="sudah_bayar">Sudah bayar</option>
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`edit-${item.id}-jumlah`}
                className="block text-sm font-semibold text-teks"
              >
                Jumlah (RM)
              </label>
              <input
                id={`edit-${item.id}-jumlah`}
                type="number"
                step="0.01"
                value={editDraft.jumlah}
                onChange={(event) =>
                  onEditDraftChange({
                    ...editDraft,
                    jumlah: event.target.value,
                  })
                }
                className="h-11 w-full rounded-xl border-2 border-biru/30 px-3 text-base focus:border-utama focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`edit-${item.id}-tarikh`}
                className="block text-sm font-semibold text-teks"
              >
                Tarikh akhir
              </label>
              <input
                id={`edit-${item.id}-tarikh`}
                type="date"
                value={editDraft.tarikh_akhir}
                onChange={(event) =>
                  onEditDraftChange({
                    ...editDraft,
                    tarikh_akhir: event.target.value,
                  })
                }
                className="h-11 w-full rounded-xl border-2 border-biru/30 px-3 text-base focus:border-utama focus:outline-none"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="flex h-11 items-center gap-2 rounded-xl bg-hijau px-4 text-sm font-bold text-white shadow-sm disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Simpan
            </button>
            <button
              type="button"
              onClick={onCancelEdit}
              disabled={busy}
              className="h-11 rounded-xl bg-hijau-lembut px-4 text-sm font-bold text-teks"
            >
              Batal
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function DueNote({ dueDate }: { dueDate: string }) {
  const days = daysUntil(dueDate);
  if (days < 0) {
    return (
      <span className="ml-1 font-bold text-red-700">
        (lewat {-days} hari)
      </span>
    );
  }
  if (days === 0) {
    return (
      <span className="ml-1 font-bold text-amber-700">(hari ini)</span>
    );
  }
  return (
    <span className="ml-1 text-teks/60">({days} hari lagi)</span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const config = {
    belum_bayar: { label: "Belum bayar", class: "bg-amber-100 text-amber-800" },
    lewat: { label: "Lewat", class: "bg-red-100 text-red-800" },
    sudah_bayar: { label: "Sudah bayar", class: "bg-hijau-lembut text-hijau" },
  } as const;
  const entry = config[status as keyof typeof config] ?? {
    label: status,
    class: "bg-teks/10 text-teks",
  };

  return (
    <span
      className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${entry.class}`}
    >
      {entry.label}
    </span>
  );
}

function ActionButton({
  onClick,
  tone,
  children,
}: {
  onClick: () => void;
  tone: "biru" | "utama" | "merah" | "hijau";
  children: React.ReactNode;
}) {
  const tones = {
    biru: "bg-biru-lembut text-utama hover:bg-biru/20",
    utama: "bg-utama text-white shadow-sm hover:bg-biru",
    merah: "bg-red-50 text-red-700 hover:bg-red-100",
    hijau: "bg-hijau text-white shadow-sm hover:bg-hijau/90",
  } as const;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-12 items-center gap-1.5 rounded-xl px-4 text-sm font-bold transition-colors ${tones[tone]}`}
    >
      {children}
    </button>
  );
}
