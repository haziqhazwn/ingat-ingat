import { HeartHandshake } from "lucide-react";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-16 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-biru to-hijau text-white shadow-lg">
        <HeartHandshake className="h-10 w-10" aria-hidden="true" />
      </div>
      <div className="space-y-3">
        <h1 className="text-4xl font-bold tracking-tight text-teks sm:text-5xl">
          Ingat-Ingat
        </h1>
        <p className="text-xl font-medium text-teks/70 sm:text-2xl">
          Ingat-ingat lupa? Selesai.
        </p>
      </div>
    </div>
  );
}
