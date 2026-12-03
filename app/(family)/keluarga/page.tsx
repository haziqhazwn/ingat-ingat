import { BellRing, CheckCircle2, Users } from "lucide-react";

const cards = [
  { icon: BellRing, title: "Peringatan", description: "Apa yang Mak perlu buat hari ini" },
  { icon: CheckCircle2, title: "Siap", description: "Benda yang sudah Mak selesaikan" },
  { icon: Users, title: "Keluarga", description: "Siapa yang boleh tolong Mak" },
];

export default function KeluargaPage() {
  return (
    <div className="flex flex-1 flex-col gap-6 py-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-teks">Papan Pemuka Keluarga</h1>
        <p className="text-teks/70">Pantau Mak dari jauh, tanpa susah hati.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <div
            key={card.title}
            className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-biru/10"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-hijau-lembut text-hijau">
              <card.icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-teks">{card.title}</h2>
              <p className="text-sm text-teks/70">{card.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
