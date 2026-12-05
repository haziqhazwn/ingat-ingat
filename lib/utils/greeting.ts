export type GreetingLanguage = "ms" | "en";

const GREETING_BASES: Record<GreetingLanguage, [string, string, string, string]> = {
  ms: [
    "Selamat pagi",
    "Selamat tengah hari",
    "Selamat petang",
    "Selamat malam",
  ],
  en: ["Good morning", "Good afternoon", "Good evening", "Good night"],
};

function greetingBase(
  language: GreetingLanguage,
  hour: number
): string {
  // 05:00-11:59 -> pagi, 12:00-14:59 -> tengah hari,
  // 15:00-18:59 -> petang, 19:00-04:59 -> malam
  if (hour >= 5 && hour < 12) return GREETING_BASES[language][0];
  if (hour >= 12 && hour < 15) return GREETING_BASES[language][1];
  if (hour >= 15 && hour < 19) return GREETING_BASES[language][2];
  return GREETING_BASES[language][3];
}

export function getGreetingBase(
  language: GreetingLanguage = "ms",
  now: Date = new Date()
): string {
  return greetingBase(language, now.getHours());
}

export function getGreeting(
  language: GreetingLanguage = "ms",
  now: Date = new Date()
): string {
  return `${getGreetingBase(language, now)}, Mak`;
}
