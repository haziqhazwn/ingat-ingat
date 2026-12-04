import LanguageToggle from "@/components/LanguageToggle";

export default function MumLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md flex-1 px-4 py-6 text-lg leading-relaxed sm:text-xl">
      {children}
      <LanguageToggle />
    </div>
  );
}
