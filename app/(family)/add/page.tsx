"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Loader2 } from "lucide-react";
import { CATEGORY_LABELS, ITEM_CATEGORIES } from "@/lib/items";
import { getErrorMessage } from "@/lib/utils/errors";
import type { ItemCategory } from "@/lib/supabase/types";

const SAVE_ERROR_MESSAGE = "Tidak dapat menyimpan. Sila cuba lagi.";

export default function FamilyAddPage() {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ItemCategory>("bil_utiliti");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [recurrence, setRecurrence] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const parsedAmount = amount.trim() === "" ? null : Number(amount);
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          amount: parsedAmount,
          due_date: dueDate || null,
          recurrence: recurrence.trim() || null,
        }),
      });
      const data = (await res.json()) as { item?: unknown; error?: string };

      if (!res.ok || !data.item) {
        setError(data.error ?? SAVE_ERROR_MESSAGE);
        return;
      }

      setSaved(true);
      setTimeout(() => window.location.assign("/dashboard"), 1200);
    } catch (error) {
      setError(getErrorMessage(error, SAVE_ERROR_MESSAGE));
    } finally {
      setBusy(false);
    }
  }

  if (saved) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-16 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-hijau text-white shadow-lg">
          <Check className="h-10 w-10" aria-hidden="true" />
        </div>
        <p className="text-2xl font-bold text-teks">Berjaya disimpan!</p>
        <p className="text-base text-teks/70">
          Menuju ke papan pemantau...
        </p>
        <a
          href="/dashboard"
          className="mt-2 flex h-12 w-full max-w-xs items-center justify-center rounded-2xl bg-utama text-base font-bold text-white shadow-md transition-colors hover:bg-biru"
        >
          Pergi ke papan pemantau
        </a>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 py-2 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-teks">Tambah Bil</h1>
        <Link
          href="/dashboard"
          className="text-sm font-semibold text-utama underline-offset-4 hover:underline"
        >
          &larr; Kembali ke papan pemantau
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-3xl bg-white p-6 ring-1 ring-biru/10"
      >
        <div className="space-y-1">
          <label
            htmlFor="add-title"
            className="block text-sm font-semibold text-teks"
          >
            Tajuk
          </label>
          <input
            id="add-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="cth: Bil TNB Disember"
            className="h-12 w-full rounded-2xl border-2 border-biru/30 px-4 text-base focus:border-utama focus:outline-none"
            required
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="add-category"
            className="block text-sm font-semibold text-teks"
          >
            Kategori
          </label>
          <select
            id="add-category"
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as ItemCategory)
            }
            className="h-12 w-full rounded-2xl border-2 border-biru/30 bg-white px-4 text-base focus:border-utama focus:outline-none"
          >
            {ITEM_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {CATEGORY_LABELS[value]}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="add-amount"
              className="block text-sm font-semibold text-teks"
            >
              Jumlah (RM)
            </label>
            <input
              id="add-amount"
              type="number"
              step="0.01"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="cth: 200"
              className="h-12 w-full rounded-2xl border-2 border-biru/30 px-4 text-base focus:border-utama focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="add-due"
              className="block text-sm font-semibold text-teks"
            >
              Tarikh akhir
            </label>
            <input
              id="add-due"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className="h-12 w-full rounded-2xl border-2 border-biru/30 px-4 text-base focus:border-utama focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="add-recurrence"
            className="block text-sm font-semibold text-teks"
          >
            Kitaran (pilihan)
          </label>
          <input
            id="add-recurrence"
            type="text"
            value={recurrence}
            onChange={(event) => setRecurrence(event.target.value)}
            placeholder="cth: setiap_bulan_pada_hari_5"
            className="h-12 w-full rounded-2xl border-2 border-biru/30 px-4 text-base focus:border-utama focus:outline-none"
          />
          <p className="text-xs text-teks/60">
            Kosongkan untuk bil sekali sahaja.
          </p>
        </div>

        {error && (
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || title.trim() === ""}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-hijau text-base font-bold text-white shadow-md transition-colors hover:bg-hijau/90 disabled:opacity-60"
        >
          {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
          Simpan
        </button>
      </form>
    </div>
  );
}
