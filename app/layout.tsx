import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Header from "@/components/Header";
import PwaRegister from "@/components/PwaRegister";
import ToastProvider from "@/components/Toast";
import { LanguageProvider } from "@/lib/i18n";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  colorScheme: "light",
  themeColor: "#fbf7ef",
};

export const metadata: Metadata = {
  title: "Ingat-Ingat",
  description: "Ingat-ingat lupa? Selesai.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Ingat-Ingat",
    statusBarStyle: "default",
  },
  icons: {
    apple: "/icon-192.png",
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ms"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-krim font-sans text-teks">
        <LanguageProvider>
          <ToastProvider>
            <Header />
            <main className="flex flex-1 flex-col">{children}</main>
          </ToastProvider>
        </LanguageProvider>
        <PwaRegister />
      </body>
    </html>
  );
}
