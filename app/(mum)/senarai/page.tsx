"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ms } from "date-fns/locale";
import { createClient } from "@/lib/supabase/client";
import type { Item } from "@/lib/supabase/types";

type ListItem = Pick<Item, "id" | "title" | "amount" | "due_date" | "status">;

export default function SenaraiPage() {
  const [items, setItems] = useState<ListItem[] | null>(null);

  useEffect(() => {
    async function loadItems() {
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from("items")
          .select("id, title, amount, due_date, status")
          .neq("status", "sudah_bayar")
          .order("due_date", { ascending: true, nullsFirst: false })
          .limit(20);
        setItems(data ?? []);
      } catch {
        setItems([]);
      }
    }
    loadItems();
  }, []);

  return (
    <div className="flex flex-1 flex-col gap-8 py-2 pb-8">
      <h1 className="text-3xl font-bold text-teks">Senarai Bil</h1>

      {items === null ? (
        <p className="text-2xl text-teks/70">Memuatkan...</p>
      ) : items.length === 0 ? (
        <div className="rounded-3xl bg-hijau-lembut p-6 text-center">
          <p className="text-2xl font-bold text-teks">
            Alhamdulillah, tiada bil tertunggak.
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {items.map((item) => (
            <li
              key={item.id}
              className="space-y-1 rounded-3xl bg-white p-6 ring-1 ring-biru/10"
            >
              <p className="text-2xl font-bold text-teks">{item.title}</p>
              <div className="flex flex-wrap gap-x-3 text-xl text-teks/80">
                {item.amount !== null && (
                  <span>RM{item.amount.toFixed(2)}</span>
                )}
                {item.due_date && (
                  <span>
                    {format(parseISO(item.due_date), "d MMMM yyyy", {
                      locale: ms,
                    })}
                  </span>
                )}
                {item.status === "lewat" && (
                  <span className="font-bold text-amber-700">LEWAT</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto pb-4 text-center">
        <Link
          href="/"
          className="inline-flex min-h-16 w-full items-center justify-center rounded-2xl bg-hijau px-6 text-2xl font-bold text-white shadow-md"
        >
          Kembali
        </Link>
      </div>
    </div>
  );
}
