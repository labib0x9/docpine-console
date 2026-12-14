import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { ToastProvider } from "@/components/Toast";

// Self-hosted variable fonts so builds don't need network access.
const inter = localFont({
  src: "./fonts/Inter-latin.woff2",
  weight: "400 700",
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: [
    { path: "./fonts/JetBrainsMono-latin.woff2", weight: "400 700", style: "normal" },
    { path: "./fonts/JetBrainsMono-Italic-latin.woff2", weight: "400 700", style: "italic" },
  ],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const outfit = localFont({
  src: "./fonts/Outfit-latin.woff2",
  weight: "500 800",
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Docpine — Lab Runner Console",
  description:
    "Authenticated GitHub repository runner with live Server-Sent Events execution streaming.",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} ${outfit.variable} dark`}
    >
      <body className="bg-zinc-950 text-zinc-100 min-h-screen">
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
