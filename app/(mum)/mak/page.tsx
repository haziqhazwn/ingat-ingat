import { Bell, CheckCheck } from "lucide-react";
import Button from "@/components/Button";

export default function MakPage() {
  return (
    <div className="flex flex-1 flex-col gap-8 py-4">
      <div className="space-y-2 text-center">
        <h1 className="text-3xl font-bold text-teks">Selamat datang, Mak</h1>
        <p className="text-xl text-teks/70">Apa yang Mak nak buat hari ini?</p>
      </div>
      <div className="flex flex-col gap-4">
        <Button size="xl" variant="primary">
          <Bell className="h-8 w-8" aria-hidden="true" />
          Ingatkan saya
        </Button>
        <Button size="xl" variant="soft">
          <CheckCheck className="h-8 w-8" aria-hidden="true" />
          Siap, sudah buat
        </Button>
      </div>
    </div>
  );
}
