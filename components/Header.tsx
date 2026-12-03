import { HeartHandshake } from "lucide-react";

export default function Header() {
  return (
    <header className="sticky top-0 z-10 border-b border-biru/20 bg-krim/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-md items-center gap-3 px-4 py-3 sm:max-w-2xl">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-biru to-hijau text-white shadow-sm">
          <HeartHandshake className="h-6 w-6" aria-hidden="true" />
        </span>
        <span className="text-xl font-bold text-teks">Ingat-Ingat</span>
      </div>
    </header>
  );
}
