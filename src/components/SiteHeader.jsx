"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { authClient } from "@/lib/auth-client"
import ThemeToggle from "@/components/ThemeToggle"

/**
 * Site header with live session state.
 *
 * - on every mount, when a BetterAuth session exists, mints the HTTPOnly
 *   JWT cookie (POST /api/token) — this is what keeps API access alive
 *   after a page refresh even if the 12h JWT expired while idle
 * - sign-out clears BOTH cookies: BetterAuth's session (authClient.signOut)
 *   and the JWT (DELETE /api/token), so API access ends immediately
 * - the avatar/name shown here come from the session (database), never from
 *   anything the user typed into this component
 */
export default function SiteHeader() {
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const minted = useRef(false)

  // Keep the JWT fresh whenever a session exists (covers the Google
  // callback return, login → navigation, and long-idle refreshes).
  useEffect(() => {
    if (isPending || !session?.user || minted.current) return
    minted.current = true
    fetch("/api/token", { method: "POST", credentials: "include" }).catch(() => {})
  }, [isPending, session])

  async function signOut() {
    setMenuOpen(false)
    await authClient.signOut().catch(() => {})
    await fetch("/api/token", { method: "DELETE", credentials: "include" }).catch(() => {})
    minted.current = false
    toast.success("Signed out — see you soon!")
    router.push("/")
    router.refresh()
  }

  const user = session?.user

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 text-sm">
            ▤
          </span>
          StudioSpace
        </Link>

        <nav className="hidden items-center gap-1 text-sm sm:flex">
          <ThemeToggle />
          <Link
            href="/studios"
            className="rounded-md px-3 py-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            Studios
          </Link>

          {isPending ? (
            <span className="px-3 py-1.5 text-zinc-600">…</span>
          ) : user ? (
            <>
              <Link
                href="/add-studio"
                className="hidden rounded-md px-3 py-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white sm:inline-block"
              >
                Add studio
              </Link>
              <Link
                href="/my-listings"
                className="hidden rounded-md px-3 py-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white md:inline-block"
              >
                My listings
              </Link>
              <Link
                href="/my-bookings"
                className="rounded-md px-3 py-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white"
              >
                My bookings
              </Link>
              <Link
                href="/wishlist"
                className="hidden rounded-md px-3 py-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white lg:inline-block"
              >
                Wishlist
              </Link>

              <div className="relative ml-1">
                <button
                  type="button"
                  onClick={() => setMenuOpen((open) => !open)}
                  className="flex items-center gap-2 rounded-md border border-zinc-800 py-1 pl-1 pr-2.5 hover:border-zinc-600"
                  aria-expanded={menuOpen}
                >
                  {user.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.image}
                      alt=""
                      className="h-6 w-6 rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-600 text-[11px] font-semibold text-white">
                      {(user.name || user.email || "?").charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden max-w-[10rem] truncate text-zinc-200 sm:block">
                    {user.name || user.email}
                  </span>
                </button>

                {menuOpen && (
                  <div className="absolute right-0 top-full mt-1 w-44 rounded-lg border border-zinc-800 bg-zinc-900 py-1 shadow-xl">
                    <div className="truncate border-b border-zinc-800 px-3 py-2 text-xs text-zinc-500">
                      {user.email}
                    </div>
                    <Link
                      href="/add-studio"
                      onClick={() => setMenuOpen(false)}
                      className="block px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                    >
                      Add studio
                    </Link>
                    <Link
                      href="/my-listings"
                      onClick={() => setMenuOpen(false)}
                      className="block px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                    >
                      My listings
                    </Link>
                    <Link
                      href="/my-bookings"
                      onClick={() => setMenuOpen(false)}
                      className="block px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                    >
                      My bookings
                    </Link>
                    <Link
                      href="/wishlist"
                      onClick={() => setMenuOpen(false)}
                      className="block px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                    >
                      Saved studios
                    </Link>
                    <button
                      type="button"
                      onClick={signOut}
                      className="block w-full px-3 py-2 text-left text-sm text-red-400 hover:bg-zinc-800"
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-md px-3 py-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="ml-2 rounded-md bg-white px-3 py-1.5 font-medium text-zinc-950 hover:bg-zinc-200"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
        <div className="flex items-center gap-1 sm:hidden">
          <ThemeToggle />
          <button
            type="button"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 text-lg text-zinc-200"
          >
            <span aria-hidden="true">{mobileMenuOpen ? "×" : "☰"}</span>
          </button>
        </div>
      </div>
      {mobileMenuOpen && (
        <nav aria-label="Mobile navigation" className="absolute inset-x-0 top-full border-b border-zinc-800 bg-zinc-950 p-3 shadow-xl sm:hidden">
          <div className="mx-auto grid max-w-6xl gap-1 text-sm">
            <Link href="/" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-zinc-200 hover:bg-zinc-800">Home</Link>
            <Link href="/studios" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-zinc-200 hover:bg-zinc-800">Explore studios</Link>
            {isPending ? <span className="px-3 py-2.5 text-zinc-500">Checking your session…</span> : user ? <>
              <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-zinc-200 hover:bg-zinc-800">Dashboard</Link>
              <Link href="/add-studio" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-zinc-200 hover:bg-zinc-800">Add new studio</Link>
              <Link href="/my-listings" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-zinc-200 hover:bg-zinc-800">My listings</Link>
              <Link href="/my-bookings" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-zinc-200 hover:bg-zinc-800">My bookings</Link>
              <Link href="/wishlist" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-zinc-200 hover:bg-zinc-800">Saved studios</Link>
              <button type="button" onClick={() => { setMobileMenuOpen(false); void signOut() }} className="rounded-lg px-3 py-2.5 text-left text-red-400 hover:bg-zinc-800">Sign out</button>
            </> : <div className="grid grid-cols-2 gap-2 p-1">
              <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="rounded-lg border border-zinc-700 px-3 py-2.5 text-center text-zinc-200">Log in</Link>
              <Link href="/register" onClick={() => setMobileMenuOpen(false)} className="rounded-lg bg-white px-3 py-2.5 text-center font-medium text-zinc-950">Register</Link>
            </div>}
          </div>
        </nav>
      )}
    </header>
  )
}
