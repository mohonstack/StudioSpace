import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "StudioSpace — Book creative studios",
  description:
    "Browse and book recording, photo, film, podcast and rehearsal studios by the hour.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-950 text-zinc-100 font-sans">
        <SiteHeader />
        <main className="flex flex-1 flex-col">{children}</main>
        <footer className="border-t border-zinc-800 py-6 text-center text-sm text-zinc-500">
          © StudioSpace — book the space, make the work.
        </footer>
        {/* Sonner toasts: auth errors/successes, sign-out, etc. */}
        <Toaster theme="dark" position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
