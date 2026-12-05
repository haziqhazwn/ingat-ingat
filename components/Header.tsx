import Link from "next/link";
import { HeartHandshake, Users } from "lucide-react";

export default function Header() {
  return (
    <header className="sticky top-0 z-10 border-b border-biru/20 bg-krim/90 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-4 py-3 sm:max-w-2xl">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-biru to-hijau text-white shadow-sm">
            <HeartHandshake className="h-6 w-6" aria-hidden="true" />
          </span>
          <span className="text-xl font-bold text-teks">Ingat-Ingat</span>
        </div>
        <Link
          href="/dashboard"
          title="Papan pemantau keluarga"
          className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-teks/80 transition-colors hover:bg-biru-lembut hover:text-biru-tua focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2"
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          Keluarga
        </Link>
      </div>
    </header>
  );
}
