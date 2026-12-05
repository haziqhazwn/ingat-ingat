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
          className="flex min-h-12 items-center gap-2 rounded-2xl bg-biru-tua px-4 text-base font-bold text-white shadow-md shadow-biru-tua/30 transition duration-150 hover:bg-biru-tua/90 active:scale-[0.97] focus-visible:ring-3 focus-visible:ring-utama/50 focus-visible:ring-offset-2"
        >
          <Users className="h-5 w-5" aria-hidden="true" />
          Keluarga
        </Link>
      </div>
    </header>
  );
}
