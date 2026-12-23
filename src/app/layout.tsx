import type { Metadata, Viewport } from "next";
import { Mukta, Rozha_One } from "next/font/google";
import { Suspense } from "react";
import { NavWait } from "@/components/ui/nav-wait";
import { env } from "@/lib/env";
import "./globals.css";

const rozha = Rozha_One({ weight: "400", subsets: ["latin", "devanagari"], variable: "--font-rozha", display: "swap" });
const mukta = Mukta({ weight: ["400", "700", "800"], subsets: ["latin"], variable: "--font-mukta", display: "swap" });
const description = "Fifty builders from every corner of India. One pickleball club in Gurgaon. Forty-eight hours to serve something real.";

export const metadata: Metadata = {
  metadataBase: new URL(env.SITE_URL), title: { default: "Hacker House Gurgaon × Two88", template: "%s | Hacker House Gurgaon" }, description,
  openGraph: { siteName: "Hacker House Gurgaon", locale: "en_IN", type: "website", description }, twitter: { card: "summary_large_image" }, icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = { themeColor: "#11143F", width: "device-width", initialScale: 1 };
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-IN" className={`${rozha.variable} ${mukta.variable}`}><body>{env.APP_ENV === "preview" ? <aside aria-label="About this preview" className="bg-marigold px-4 py-1.5 text-center text-[16px] leading-snug font-bold text-ink">Preview with sample people and numbers. Please do not enter real details.</aside> : null}{children}<Suspense fallback={null}><NavWait /></Suspense></body></html>;
}
