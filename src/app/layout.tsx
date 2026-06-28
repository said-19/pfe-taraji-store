import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Geist, Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import Providers from "../components/providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/** Titres catalogue / collections — impact visuel type maillot / club. */
const bebasNeue = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bebas-neue",
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Taraji Store — Boutique officielle de l’EST",
  description:
    "Boutique en ligne Taraji Store — maillots, accessoires et passion pour l’Espérance Sportive de Tunis.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} ${bebasNeue.variable} ${plusJakarta.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="flex min-h-full min-w-0 flex-col overflow-x-hidden bg-black text-zinc-100 antialiased selection:bg-[#d4af37]/30 selection:text-zinc-900"
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
