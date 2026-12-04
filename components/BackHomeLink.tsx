import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function BackHomeLink() {
  return (
    <Link
      href="/"
      aria-label="Kembali ke halaman utama"
      className="flex h-11 w-fit items-center gap-2 rounded-xl px-3 text-base font-bold text-teks/70 transition-colors hover:bg-biru-lembut hover:text-utama"
    >
      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
      Kembali
    </Link>
  );
}
