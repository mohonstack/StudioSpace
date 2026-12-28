import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import ThemeToaster from "@/components/ThemeToaster";
import "./globals.css";

export const metadata: Metadata = {
  title: "StudioSpace — Book creative studios",
  description:
    "Browse and book recording, photo, film, podcast and rehearsal studios by the hour.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
      data-theme="dark"
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try { var savedTheme = localStorage.getItem("studiospace-theme"); if (savedTheme === "light" || savedTheme === "dark") document.documentElement.dataset.theme = savedTheme; } catch (_) {}',
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-zinc-950 text-zinc-100 font-sans">
        <SiteHeader />
        <main className="flex flex-1 flex-col">{children}</main>
        <footer className="border-t border-zinc-800 py-6 text-center text-sm text-zinc-500">
          © StudioSpace — book the space, make the work.
        </footer>
        {/* Sonner toasts: auth errors/successes, sign-out, etc. */}
        <ThemeToaster />
      </body>
    </html>
  );
}
