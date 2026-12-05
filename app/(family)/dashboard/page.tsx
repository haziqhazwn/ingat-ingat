"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Bell, Calendar, Check, CheckCircle2, ImageOff, Link2, Loader2, Pencil, Plus, RefreshCw, Receipt, Send, Trash2, User } from "lucide-react";
import BackHomeLink from "@/components/BackHomeLink";
import SkeletonList from "@/components/SkeletonList";
import MakReminders from "@/components/family/MakReminders";
import TelegramConnectDialog, {
  type ConnectTarget,
} from "@/components/family/TelegramConnectDialog";
import { useToast } from "@/components/Toast";
import { MEMBER_ID_STORAGE_KEY, type SessionMember } from "@/lib/member-session";
import { categoryLabel, isItemCategory, ITEM_CATEGORIES } from "@/lib/items";
import { useLanguage } from "@/lib/i18n";
import { useGreeting } from "@/lib/use-greeting";
import { daysUntil, formatMalayDateShort, isOverdue } from "@/lib/utils/dates";
import { getErrorMessage } from "@/lib/utils/errors";
import type { Item, ItemCategory, ItemStatus, Reminder } from "@/lib/supabase/types";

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

type DeleteConfirm = {
  kind: "item" | "photo";
  item: Item;
};

export default function FamilyDashboardPage() {
  const [summary, setSummary] = useState<FamilySummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [me, setMe] = useState<SessionMember | null>(null);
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
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirm | null>(
    null
  );
  const [connectTarget, setConnectTarget] = useState<ConnectTarget | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<"bil" | "peringatan">("bil");
  const [reminderCount, setReminderCount] = useState<number | null>(null);
  const autoOpenCheckedRef = useRef(false);
  const { lang, t } = useLanguage();
  const { showToast } = useToast();
  const greeting = useGreeting(lang === "bm" ? "ms" : "en", me?.name);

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
        void fetch("/api/reminders/family")
          .then(async (res) => {
            if (!res.ok) return null;
            const data = (await res.json()) as { reminders?: Reminder[] };
            return data.reminders ?? null;
          })
          .then((reminders) => {
            if (cancelled) return;
            setReminderCount(
              reminders
                ? reminders.filter((reminder) => reminder.status === "aktif")
                    .length
                : null
            );
          })
          .catch(() => {
            if (!cancelled) setReminderCount(null);
          });
        return fetchFamilySummary().then((result) => {
          if (cancelled) return;
          if (result.summary) {
            setSummary(result.summary);
            if (!autoOpenCheckedRef.current) {
              autoOpenCheckedRef.current = true;
              if (member.telegram_chat_id === null) {
                setConnectTarget(member);
              } else {
                const mum = result.summary.members.find(
                  (entry) =>
                    entry.role.toLowerCase() === "mum" &&
                    entry.telegram_chat_id === null
                );
                if (mum) setConnectTarget(mum);
              }
            }
          } else {
            setLoadError(result.error ?? t("load_error"));
          }
        });
      })
      .catch(() => {
        if (!cancelled) setLoadError(t("load_error"));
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
          showToast(t("telegram_connected_toast"), "success");
        } else {
          showToast(t("telegram_not_connected_toast"), "error");
        }
      }
    } finally {
      setCheckingTelegram(false);
    }
  }

  async function handleConnected() {
    const [member, result] = await Promise.all([
      refreshMySession(),
      fetchFamilySummary(),
    ]);
    if (member) setMe(member);
    if (result.summary) setSummary(result.summary);
  }

  async function reload() {
    setRefreshing(true);
    try {
      const result = await fetchFamilySummary();
      if (result.summary) {
        setSummary(result.summary);
        setLoadError(null);
      } else {
        setLoadError(result.error ?? t("load_error"));
      }
    } finally {
      setRefreshing(false);
    }
  }

  const mumMember = useMemo(() => {
    return (
      summary?.members.find(
        (member) => member.role.toLowerCase() === "mum"
      ) ?? null
    );
  }, [summary]);

  const mumName = mumMember?.name ?? "Mak";

  const stats = useMemo(() => {
    const unpaid = (summary?.items ?? []).filter(
      (item) => item.status !== "sudah_bayar"
    );
    const overdueCount = unpaid.filter(
      (item) =>
        item.status === "lewat" ||
        (item.due_date !== null && isOverdue(item.due_date))
    ).length;
    const outstanding = unpaid.reduce(
      (total, item) => total + (item.amount ?? 0),
      0
    );
    const dated = unpaid
      .filter(
        (item) => item.due_date !== null && daysUntil(item.due_date) >= 0
      )
      .sort((a, b) =>
        (a.due_date ?? "").localeCompare(b.due_date ?? "")
      );
    let nextDueValue: string | null = null;
    if (dated.length > 0 && dated[0].due_date !== null) {
      const days = daysUntil(dated[0].due_date);
      nextDueValue =
        days === 0 ? t("today") : t("days_left", { days });
    }
    return {
      hasUnpaid: unpaid.length > 0,
      unpaidCount: unpaid.length,
      overdueCount,
      outstanding,
      nextDueValue,
    };
  }, [summary, t]);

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
        title: t("overdue"),
        items: unpaid
          .filter(
            (item) => item.due_date !== null && isOverdue(item.due_date)
          )
          .sort(byDueDate),
        headerClass: "text-red-700",
        cardClass: "border-red-300 bg-red-50",
      },
      {
        key: "akan",
        title: t("upcoming_7"),
        items: unpaid
          .filter((item) => {
            if (item.due_date === null) return false;
            const days = daysUntil(item.due_date);
            return days >= 0 && days <= 7;
          })
          .sort(byDueDate),
        headerClass: "text-amber-700",
        cardClass: "border-amber-300 bg-amber-50",
      },
      {
        key: "kemudian",
        title: t("later"),
        items: unpaid
          .filter(
            (item) =>
              item.due_date === null || daysUntil(item.due_date) > 7
          )
          .sort(byDueDate),
        headerClass: "text-teks/70",
        cardClass: "border-biru/30 bg-white",
      },
      {
        key: "sudah",
        title: t("paid_this_month"),
        items: items
          .filter(
            (item) =>
              item.status === "sudah_bayar" &&
              (item.updated_at ?? "") >= monthStart
          )
          .sort(
            (a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? "")
          ),
        headerClass: "text-hijau-tua",
        cardClass: "border-hijau/30 bg-hijau-lembut/60",
      },
    ];

    return sections.filter((section) => section.items.length > 0);
  }, [summary, t]);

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
        showToast(data.error ?? t("item_update_error"), "error");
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
      showToast(t("edit_saved"));
    } catch (error) {
      showToast(
        getErrorMessage(error, t("item_update_error")),
        "error"
      );
    } finally {
      setBusyItemId(null);
    }
  }

  async function deleteItem(item: Item) {
    setBusyItemId(item.id);

    try {
      const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
      if (!res.ok) {
        showToast(t("item_delete_error"), "error");
        return;
      }
      setSummary((prev) =>
        prev
          ? { ...prev, items: prev.items.filter((entry) => entry.id !== item.id) }
          : prev
      );
      showToast(t("item_deleted"));
    } catch (error) {
      showToast(
        getErrorMessage(error, t("item_delete_error")),
        "error"
      );
    } finally {
      setBusyItemId(null);
      setDeleteConfirm(null);
    }
  }

  async function deletePhoto(item: Item) {
    setBusyItemId(item.id);

    try {
      const res = await fetch(`/api/items/${item.id}/photo`, {
        method: "DELETE",
      });
      if (!res.ok) {
        showToast(t("photo_delete_error"), "error");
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
      showToast(t("photo_deleted"));
    } catch (error) {
      showToast(
        getErrorMessage(error, t("photo_delete_error")),
        "error"
      );
    } finally {
      setBusyItemId(null);
      setDeleteConfirm(null);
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
          data.error ?? t("mark_paid_error_item"),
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
        getErrorMessage(error, t("mark_paid_error_item_retry")),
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
        showToast(data.error ?? t("remind_error"), "error");
        return;
      }
      showToast(t("remind_sent_toast", { name: mumName }), "success");
    } catch (error) {
      showToast(
        getErrorMessage(error, t("remind_error_retry")),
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
            {t("family_title")}
          </h1>
          {me && (
            <p
              key={greeting ?? "default"}
              className="section-in text-sm font-semibold text-teks/70"
            >
              {greeting ?? t("greeting", { name: me.name })}
            </p>
          )}
        </div>
        <nav className="flex flex-wrap items-center gap-3 text-sm font-semibold">
          <Link
            href="/add"
            className="flex h-10 items-center gap-2 rounded-xl bg-biru-tua px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-biru/80"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("add_bill")}
          </Link>
          <button
            type="button"
            onClick={logout}
            className="text-teks/70 underline-offset-4 hover:underline"
          >{t("logout")}</button>
        </nav>
      </div>

      {summary !== null && mumMember && (
        <div className="rounded-2xl border-2 border-biru/30 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-biru-lembut text-biru-tua">
                <User className="h-7 w-7" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xl font-bold text-teks">{mumName}</p>
                {mumMember.telegram_chat_id !== null ? (
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-hijau-tua">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {t("telegram_connected")}
                  </p>
                ) : (
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-teks/70">
                    <Link2 className="h-4 w-4" aria-hidden="true" />
                    {t("telegram_not_connected")}
                  </p>
                )}
              </div>
            </div>
            {mumMember.telegram_chat_id === null && (
              <button
                type="button"
                onClick={() => setConnectTarget(mumMember)}
                className="flex h-10 items-center gap-2 rounded-xl bg-hijau-tua px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-hijau-tua/90"
              >
                <Link2 className="h-4 w-4" aria-hidden="true" />
                {t("connect_telegram")}
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="flex items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200">
              <Receipt className="h-6 w-6 shrink-0 text-amber-700" aria-hidden="true" />
              <p className="text-sm font-bold text-amber-900">
                {t("stats_bills_unpaid", { count: stats.unpaidCount })}
              </p>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-biru-lembut px-4 py-3 ring-1 ring-biru/20">
              <Calendar className="h-6 w-6 shrink-0 text-biru-tua" aria-hidden="true" />
              <p className="text-sm font-bold text-biru-tua">
                {reminderCount !== null
                  ? t("stats_reminders_active", { count: reminderCount })
                  : t("loading")}
              </p>
            </div>
          </div>
        </div>
      )}

      <div
        role="tablist"
        aria-label={t("family_title")}
        className="grid grid-cols-2 gap-2 rounded-2xl border-2 border-biru/20 bg-white p-2 shadow-sm"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "bil"}
          onClick={() => setActiveTab("bil")}
          className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors sm:text-base ${
            activeTab === "bil"
              ? "bg-biru-tua text-white shadow-sm"
              : "text-teks/70 hover:bg-biru-lembut"
          }`}
        >
          <Receipt className="h-5 w-5" aria-hidden="true" />
          {t("bills_tab")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "peringatan"}
          onClick={() => setActiveTab("peringatan")}
          className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors sm:text-base ${
            activeTab === "peringatan"
              ? "bg-biru-tua text-white shadow-sm"
              : "text-teks/70 hover:bg-biru-lembut"
          }`}
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {t("reminders_tab")}
        </button>
      </div>

      {summary !== null && (
        <div className="flex flex-wrap items-center gap-2">
          {stats.hasUnpaid ? (
            <>
              {stats.overdueCount > 0 && (
                <span className="rounded-full bg-red-100 px-4 py-2 text-sm font-bold text-red-700">
                  {t("summary_overdue", { count: stats.overdueCount })}
                </span>
              )}
              <span className="rounded-full bg-amber-100 px-4 py-2 text-sm font-bold text-amber-800">
                {t("summary_outstanding", {
                  amount: stats.outstanding.toFixed(2),
                })}
              </span>
              {stats.nextDueValue && (
                <span className="rounded-full bg-white px-4 py-2 text-sm font-bold text-teks ring-1 ring-biru/30">
                  {t("summary_next_due", { value: stats.nextDueValue })}
                </span>
              )}
            </>
          ) : (
            <span className="flex items-center gap-2 rounded-full bg-hijau-lembut px-4 py-2 text-sm font-bold text-hijau-tua ring-1 ring-hijau/30">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              {t("all_paid_group")}
            </span>
          )}
          <button
            type="button"
            onClick={reload}
            disabled={refreshing}
            aria-label={t("refresh")}
            title={t("refresh")}
            className="ml-auto flex h-11 w-11 items-center justify-center rounded-xl border-2 border-biru/30 bg-white text-biru-tua transition-colors hover:bg-biru-lembut disabled:opacity-60"
          >
            <RefreshCw
              className={`h-5 w-5 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      )}

      {me && (
        <div className="rounded-2xl border-2 border-biru/30 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {me.telegram_chat_id !== null ? (
              <>
                <p className="flex items-center gap-2 text-sm font-semibold text-hijau-tua">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  {t("telegram_connected")}
                </p>
                <button
                  type="button"
                  onClick={checkTelegramConnection}
                  disabled={checkingTelegram}
                  className="flex h-10 items-center gap-2 rounded-xl bg-biru-lembut px-4 text-sm font-bold text-biru-tua ring-1 ring-biru/30 transition-colors hover:bg-biru/20 disabled:opacity-60"
                >
                  {checkingTelegram ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  )}
                  {t("check_connection")}
                </button>
              </>
            ) : (
              <>
                <p className="flex items-center gap-2 text-sm font-semibold text-teks">
                  <Link2 className="h-5 w-5 text-teks/50" aria-hidden="true" />
                  {t("telegram_not_connected")}
                </p>
                <button
                  type="button"
                  onClick={() => setConnectTarget(me)}
                  className="flex h-10 items-center gap-2 rounded-xl bg-biru-tua px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-biru/80"
                >
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                  {t("connect_telegram")}
                </button>
              </>
            )}
          </div>

          {mumMember &&
            mumMember.id !== me.id &&
            mumMember.telegram_chat_id === null && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-biru/20 pt-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-teks/80">
                  <Send className="h-4 w-4 text-teks/50" aria-hidden="true" />
                  {t("connect_telegram_mak")}
                </p>
                <button
                  type="button"
                  onClick={() => setConnectTarget(mumMember)}
                  className="flex h-10 items-center gap-2 rounded-xl bg-hijau-tua px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-hijau-tua/90"
                >
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                  {t("connect_telegram")}
                </button>
              </div>
            )}
        </div>
      )}

      {activeTab === "peringatan" ? (
        <div className="content-in">
          <MakReminders onActiveCountChange={setReminderCount} />
        </div>
      ) : summary === null ? (
        loadError ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-lg text-teks/70">{loadError}</p>
            <button
              type="button"
              onClick={reload}
              disabled={refreshing}
              className="flex h-11 items-center gap-2 rounded-xl border-2 border-biru/30 bg-white px-4 text-sm font-bold text-biru-tua transition-colors hover:bg-biru-lembut disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {t("refresh")}
            </button>
          </div>
        ) : (
          <SkeletonList rows={4} compact />
        )
      ) : sections.length === 0 ? (
        summary.items.length === 0 && (
          <div className="content-in rounded-2xl border-2 border-biru/30 bg-white p-6 text-center shadow-sm">
            <p className="text-lg font-semibold text-teks">
              {t("no_bills_to_display")}
            </p>
            <Link
              href="/add"
              className="mt-2 inline-block text-utama underline-offset-4 hover:underline"
            >
              {t("add_bill_first")}
            </Link>
          </div>
        )
      ) : (
        <div className="content-in space-y-8">
          {sections.map((section) => (
            <section key={section.key}>
              <h2
                className={`sticky top-16 z-[5] -mx-4 bg-krim px-4 pb-3 pt-2 text-lg font-bold ${section.headerClass}`}
              >
                {section.title} - {section.items.length}{" "}
                {section.items.length === 1 ? "item" : "items"}
              </h2>
              <ul className="space-y-3">
                {section.items.map((item) => (
                  <li
                    key={item.id}
                    className={`rounded-2xl border-2 p-4 shadow-sm ${section.cardClass}`}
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
                      onDelete={() =>
                        setDeleteConfirm({ kind: "item", item })
                      }
                      onDeletePhoto={() =>
                        setDeleteConfirm({ kind: "photo", item })
                      }
                      onRemind={() => remind(item)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {connectTarget && (
        <TelegramConnectDialog
          member={connectTarget}
          botUsername={summary?.botUsername ?? null}
          onClose={() => setConnectTarget(null)}
          onConnected={handleConnected}
        />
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

      {deleteConfirm && (
        <ConfirmDialog
          title={
            deleteConfirm.kind === "item"
              ? t("delete")
              : t("delete_photo")
          }
          message={
            deleteConfirm.kind === "item"
              ? t("confirm_delete", { title: deleteConfirm.item.title })
              : t("confirm_delete_photo", {
                  title: deleteConfirm.item.title,
                })
          }
          confirmLabel={
            deleteConfirm.kind === "item"
              ? t("delete")
              : t("delete_photo")
          }
          busy={busyItemId === deleteConfirm.item.id}
          onConfirm={() => {
            if (deleteConfirm.kind === "item") {
              void deleteItem(deleteConfirm.item);
            } else {
              void deletePhoto(deleteConfirm.item);
            }
          }}
          onCancel={() => setDeleteConfirm(null)}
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
  const { t } = useLanguage();
  useEscape(!busy, onCancel);
  return (
    <div
      className="paid-overlay fixed inset-0 z-50 flex items-center justify-center bg-teks/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paid-confirm-title"
      onClick={busy ? undefined : onCancel}
    >
      <div
        className="paid-panel w-full max-w-sm space-y-5 rounded-3xl bg-white p-6 shadow-xl ring-1 ring-biru/10"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="paid-confirm-title" className="text-xl font-bold text-teks">
          {t("confirm_payment_title")}
        </h2>
        <p className="text-lg leading-relaxed text-teks/80">
          {t("confirm_payment_text", { title: item.title, mum: mumName })}
        </p>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-hijau-tua text-lg font-bold text-white shadow-md transition duration-150 hover:bg-hijau-tua/90 disabled:opacity-60 active:scale-[0.97]"
          >
            {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
            {t("confirm_payment_yes")}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-12 rounded-2xl border-2 border-biru/30 bg-white text-base font-bold text-teks transition duration-150 hover:bg-krim disabled:opacity-60 active:scale-[0.97]"
          >
            {t("confirm_payment_no")}
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfirmDialog({
  title,
  message,
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useLanguage();
  useEscape(!busy, onCancel);
  return (
    <div
      className="paid-overlay fixed inset-0 z-50 flex items-center justify-center bg-teks/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={busy ? undefined : onCancel}
    >
      <div
        className="paid-panel w-full max-w-sm space-y-5 rounded-3xl bg-white p-6 shadow-xl ring-1 ring-biru/10"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-dialog-title" className="text-xl font-bold text-teks">
          {title}
        </h2>
        <p className="text-lg leading-relaxed text-teks/80">{message}</p>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-red-600 text-lg font-bold text-white shadow-md transition duration-150 hover:bg-red-500 disabled:opacity-60 active:scale-[0.97]"
          >
            {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-12 rounded-2xl border-2 border-biru/30 bg-white text-base font-bold text-teks transition duration-150 hover:bg-krim disabled:opacity-60 active:scale-[0.97]"
          >
            {t("cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}

function useEscape(active: boolean, onEscape: () => void) {
  useEffect(() => {
    if (!active) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onEscape();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onEscape]);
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
  const { t } = useLanguage();
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEscape(true, onClose);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  const body = t("paid_dialog_text", { title: item.title });
  const bodyParts = item.title ? body.split(item.title) : [body];

  return (
    <div
      className="paid-overlay fixed inset-0 z-50 flex items-center justify-center bg-teks/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paid-success-title"
      onClick={onClose}
    >
      <div
        className="paid-panel w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl ring-1 ring-biru/10"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="paid-check mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-hijau-lembut ring-1 ring-hijau/30">
          <Check
            strokeWidth={3}
            className="paid-check-mark h-8 w-8 text-hijau-tua"
            aria-hidden="true"
          />
        </div>
        <h2 id="paid-success-title" className="mt-5 text-2xl font-bold text-teks">
          {t("paid_dialog_title")}
        </h2>
        <p className="mt-2 text-lg leading-relaxed text-teks/80">
          {bodyParts.map((part, index) => (
            <span key={index}>
              {index > 0 && (
                <span className="font-bold text-teks">{item.title}</span>
              )}
              {part}
            </span>
          ))}
        </p>
        {warning ? (
          <div className="mt-5 flex items-start gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-left ring-1 ring-amber-300">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <p className="text-base leading-snug text-amber-900">{warning}</p>
          </div>
        ) : (
          <div className="mt-5 flex items-start gap-3 rounded-2xl bg-hijau-lembut px-4 py-3 text-left ring-1 ring-hijau/30">
            <Send
              className="mt-0.5 h-5 w-5 shrink-0 text-hijau-tua"
              aria-hidden="true"
            />
            <p className="text-base font-semibold leading-snug text-hijau-tua">
              {t("paid_dialog_note")}
            </p>
          </div>
        )}
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="mt-6 h-12 w-full rounded-2xl bg-biru-tua text-lg font-bold text-white shadow-md transition duration-150 hover:bg-biru/80 active:scale-[0.97]"
        >
          {t("close")}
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
  const { lang, t } = useLanguage();
  const isPaid = item.status === "sudah_bayar";

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="truncate text-lg font-bold text-teks">{item.title}</p>
          {item.amount !== null ? (
            <p className="text-xl font-bold text-teks">
              RM{item.amount.toFixed(2)}
            </p>
          ) : (
            <p className="text-base font-semibold text-teks/70">
              {t("no_amount")}
            </p>
          )}
          <p className="text-sm text-teks/80">
            {item.due_date !== null ? (
              <>
                {formatMalayDateShort(item.due_date, lang)}
                {!isPaid && <DueNote dueDate={item.due_date} />}
              </>
            ) : (
              <span className="font-semibold text-amber-800">
                {t("no_due_date")}
              </span>
            )}
          </p>
          <p className="text-xs text-teks/60 sm:text-sm">
            {categoryLabel(item.category as ItemCategory, lang)} •{" "}
            {t("owner_label", { name: ownerName })}
            {item.recurrence !== null && (
              <> • {t("recurrence_label", { value: item.recurrence })}</>
            )}
            {isPaid && item.paid_by !== null && (
              <> • {t("paid_by", { name: item.paid_by })}</>
            )}
          </p>
        </div>
        <StatusBadge item={item} />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!isPaid && (
          <ActionButton onClick={onMarkPaid} tone="hijau" disabled={busy}>
            <Check className="h-4 w-4" aria-hidden="true" />{t("pay_for_mak")}
          </ActionButton>
        )}
        {!isPaid && (
          <ActionButton onClick={onRemind} tone="biru" disabled={busy}>
            <Bell className="h-4 w-4" aria-hidden="true" />{t("remind")}
          </ActionButton>
        )}
        <ActionButton onClick={onStartEdit} tone="putih" disabled={busy}>
          <Pencil className="h-4 w-4" aria-hidden="true" />{t("edit")}
        </ActionButton>
        <button
          type="button"
          onClick={onDelete}
          disabled={busy}
          aria-label={t("delete")}
          title={t("delete")}
          className="ml-auto flex h-12 w-12 items-center justify-center rounded-xl border-2 border-red-300 bg-white text-red-700 transition-colors hover:bg-red-50 focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2 disabled:opacity-60"
        >
          <Trash2 className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {editing && editDraft && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSaveEdit();
          }}
          className="mt-4 space-y-4 rounded-2xl border-2 border-biru/30 bg-white p-4"
        >
          <div className="space-y-1">
            <label
              htmlFor={`edit-${item.id}-title`}
              className="block text-sm font-semibold text-teks"
            >
              {t("title")}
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
                {t("category")}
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
                {ITEM_CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {categoryLabel(value, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`edit-${item.id}-status`}
                className="block text-sm font-semibold text-teks"
              >
                {t("status")}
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
                <option value="belum_bayar">{t("unpaid")}</option>
                <option value="lewat">{t("overdue")}</option>
                <option value="sudah_bayar">{t("paid_section")}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor={`edit-${item.id}-jumlah`}
                className="block text-sm font-semibold text-teks"
              >
                {t("amount_rm")}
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
                {t("due_date")}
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

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="flex h-11 items-center gap-2 rounded-xl bg-hijau-tua px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-hijau-tua/90 disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {t("save")}
            </button>
            <button
              type="button"
              onClick={onCancelEdit}
              disabled={busy}
              className="h-11 rounded-xl border-2 border-biru/30 bg-white px-4 text-sm font-bold text-teks transition-colors hover:bg-krim disabled:opacity-60"
            >{t("cancel")}
            </button>
            {item.source_image_url !== null && (
              <button
                type="button"
                onClick={onDeletePhoto}
                disabled={busy}
                className="ml-auto flex h-11 items-center gap-2 rounded-xl border-2 border-red-300 bg-white px-4 text-sm font-bold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-60"
              >
                <ImageOff className="h-4 w-4" aria-hidden="true" />
                {t("delete_photo")}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}

function DueNote({ dueDate }: { dueDate: string }) {
  const { t } = useLanguage();
  const days = daysUntil(dueDate);
  if (days < 0) {
    return (
      <span className="ml-1 font-bold text-red-700">
        {t("days_overdue_short", { days: -days })}
      </span>
    );
  }
  if (days === 0) {
    return (
      <span className="ml-1 font-bold text-amber-700">{t("today")}</span>
    );
  }
  if (days <= 7) {
    return (
      <span className="ml-1 font-semibold text-amber-800">
        {t("days_left", { days })}
      </span>
    );
  }
  return (
    <span className="ml-1 text-teks/60">{t("days_left", { days })}</span>
  );
}

function StatusBadge({ item }: { item: Item }) {
  const { t } = useLanguage();
  const isPaid = item.status === "sudah_bayar";
  const overdue =
    !isPaid &&
    (item.status === "lewat" ||
      (item.due_date !== null && isOverdue(item.due_date)));

  const entry = isPaid
    ? {
        label: t("paid_badge"),
        class: "bg-white text-hijau-tua ring-1 ring-hijau/30",
      }
    : overdue
      ? { label: t("overdue"), class: "bg-red-100 text-red-700" }
      : { label: t("unpaid"), class: "bg-amber-100 text-amber-800" };

  return (
    <span
      className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${entry.class}`}
    >
      {entry.label}
    </span>
  );
}

function ActionButton({
  onClick,
  tone,
  disabled,
  children,
}: {
  onClick: () => void;
  tone: "biru" | "putih" | "hijau";
  disabled: boolean;
  children: React.ReactNode;
}) {
  const tones = {
    biru: "bg-biru-lembut text-biru-tua ring-1 ring-biru/30 hover:bg-biru/20",
    putih: "border-2 border-biru/30 bg-white text-biru-tua hover:bg-biru-lembut",
    hijau: "bg-hijau-tua text-white shadow-sm hover:bg-hijau-tua/90",
  } as const;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex h-12 items-center gap-1.5 rounded-xl px-4 text-sm font-bold transition duration-150 focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2 disabled:opacity-60 active:scale-[0.97] ${tones[tone]}`}
    >
      {children}
    </button>
  );
}
