export default function InfoCard({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div className="rounded-3xl bg-white p-6 ring-1 ring-biru/10">
      <p className="text-lg font-semibold text-biru">{label}</p>
      <p className="mt-1 text-2xl font-bold text-teks">{value ?? "Tiada"}</p>
    </div>
  );
}
