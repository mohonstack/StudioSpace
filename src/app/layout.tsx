import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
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
        <header className="sticky top-0 z-40 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur">
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 text-sm">
                ▤
              </span>
              StudioSpace
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              <Link
                href="/studios"
                className="rounded-md px-3 py-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white"
              >
                Studios
              </Link>
              <Link
                href="/bookings"
                className="rounded-md px-3 py-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white"
              >
                My bookings
              </Link>
              <Link
                href="/studios"
                className="ml-2 rounded-md bg-white px-3 py-1.5 font-medium text-zinc-950 hover:bg-zinc-200"
              >
                Book now
              </Link>
            </nav>
          </div>
        </header>
        <main className="flex flex-1 flex-col">{children}</main>
        <footer className="border-t border-zinc-800 py-6 text-center text-sm text-zinc-500">
          © StudioSpace — book the space, make the work.
        </footer>
      </body>
    </html>
  );
}
