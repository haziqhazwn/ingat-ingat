import LanguageToggle from "@/components/LanguageToggle";

export default function FamilyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-2xl flex-1 px-4 py-6">
      {children}
      <LanguageToggle />
    </div>
  );
}
